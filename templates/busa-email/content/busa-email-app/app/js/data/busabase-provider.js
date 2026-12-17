import { appConfig } from "../config.js";
import { canInspectSecrets, environmentValue } from "./connection.js";

import { createEmailClient } from "../busabase-client.js";
import { rowsFromContactsBatch } from "./email-contacts.js";
import {
  batchFromEmailRecords,
  emailRecordFieldsToReviewItem,
  emailRecordId,
  reviewItemToEmailRecordFields,
} from "./email-records.js";

import { applyDetailUpdate, applyItemsDecision, decisionsFromBatch, normalizeBatch, utcNow } from "./provider-utils.js";

const CONFIG_RECORD_ID = "busa-email-config";
const LOCK_RECORD_ID = "busa-email-lock";
const SCAN_STATE_RECORD_ID = "busa-email-scan-state";
const DEFAULT_LOCK_MESSAGE = "/busa-email is processing this batch.";

function asObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value;
}

function parsePayload(value) {
  if (typeof value === "string") {
    try {
      return asObject(JSON.parse(value));
    } catch {
      return {};
    }
  }
  return asObject(value);
}

function secretRef(endpoint) {
  const data = asObject(endpoint);
  return String(data.vault_ref || data.password_vault_ref || data.secret_ref || data.password_env || "").trim();
}

function configSecretRefs(config) {
  const refs = [];
  for (const mailbox of config.mailboxes || []) {
    for (const endpoint of [mailbox.imap, mailbox.smtp]) {
      const ref = secretRef(endpoint);
      if (ref) refs.push(ref);
    }
  }
  return [...new Set(refs)];
}

export function createBusabaseProvider() {
  let clientPromise = null;
  const client = async () => (clientPromise ||= Promise.resolve(createEmailClient()));
  // Setup (find or create the Folder, Bases and Drive, then confirm them) runs once
  // per page session. Every read and write starts with `init()`, and one screen
  // makes several of them, so without this each screen repeated the whole setup
  // check about four times — ~30 requests, each a full round trip to Busabase.
  // Concurrent callers share the one in flight; a setup that did not finish is
  // not kept, so the next call tries again. `forgetSetup()` drops a finished one.
  let setupPromise = null;

  async function readSettingsRows() {
    return (await client()).listSettingsFields();
  }

  async function readConfigMeta() {
    const rows = await readSettingsRows();
    const row = rows.find((item) => item.record_id === CONFIG_RECORD_ID || item.kind === "config");
    const config = parsePayload(row?.payload);
    if (!Array.isArray(config.mailboxes)) config.mailboxes = [];
    if (!Array.isArray(config.identities)) config.identities = [];
    const refs = configSecretRefs(config);
    // The page never sees Vault values. Only the trusted skill process can verify
    // injected secrets.
    const missing = canInspectSecrets() ? refs.filter((name) => !environmentValue(name)) : [];
    return {
      config,
      source: row ? "busabase:base/busa-email-settings-v3" : "",
      reader: "busabase",
      provider: "busabase",
      is_example: false,
      has_private_config: Boolean(row),
      vault_refs: refs,
      missing_vault_refs: missing,
      recommended_config: "busabase:base/busa-email-settings-v3",
      recommended_env: `busabase:vault/${appConfig.vaultNamespace}`,
      example_config: "config.example.json",
    };
  }

  async function configMeta() {
    return readConfigMeta();
  }

  async function readBatchPage({ cursor = "", batchId = "" } = {}) {
    const busabase = await client();
    let activeBatchId = String(batchId || "").trim();
    if (!activeBatchId) {
      const latest = await busabase.readRecordPage({
        limit: 1,
        filters: [{ fieldSlug: "kind", fieldType: "text", operator: "equals", value: "review_item" }],
        sort: { fieldSlug: "updated-at", fieldType: "date", direction: "desc" },
      });
      activeBatchId = String(latest.rows[0]?.batch_id || "").trim();
    }
    if (!activeBatchId) {
      return { batch: batchFromEmailRecords([]), batchId: "", nextCursor: null, total: 0 };
    }
    const filters = [
      { fieldSlug: "kind", fieldType: "text", operator: "equals", value: "review_item" },
      { fieldSlug: "batch-id", fieldType: "text", operator: "equals", value: activeBatchId },
    ];
    const [page, total] = await Promise.all([
      busabase.readRecordPage({
        ...(cursor ? { cursor } : {}),
        filters,
        sort: { fieldSlug: "updated-at", fieldType: "date", direction: "desc" },
      }),
      busabase.countRecordFields(filters),
    ]);
    return {
      batch: batchFromEmailRecords(page.rows, activeBatchId),
      batchId: activeBatchId,
      nextCursor: page.nextCursor,
      total,
    };
  }

  async function readReviewItems(itemIds) {
    const busabase = await client();
    const rows = await Promise.all(
      itemIds.map(async (id) => {
        // Rows the app wrote are keyed `email-item-<id>`. Rows that arrived any other
        // way (the template's starter rows, an agent writing `record-id` directly) carry
        // no `item-id`, so the item's id IS its `record-id` and must be looked up as-is.
        const own = emailRecordId({ id });
        const ownFields = await busabase.findRecordFields(own);
        if (ownFields) return { fields: ownFields, id, key: own };
        const asIs = await busabase.findRecordFields(String(id));
        return { fields: asIs || {}, id, key: asIs ? String(id) : own };
      }),
    );
    return {
      batchId: String(rows[0]?.fields.batch_id || ""),
      items: rows.map(({ fields }) => emailRecordFieldsToReviewItem(fields)),
      // The row each item was just found in, so the write that follows does not
      // look every row up again (see reviewRowKey).
      keys: new Map(rows.map(({ id, key }) => [String(id), key])),
    };
  }

  // The key of the row an item already lives in. The app keys its own rows
  // `email-item-<id>`; a row it did not write (a starter row, an agent's direct write)
  // is keyed by the item's id itself. New items always get the app's own format.
  async function reviewRowKey(busabase, item) {
    const own = emailRecordId(item);
    if (await busabase.findRecordFields(own)) return own;
    if (await busabase.findRecordFields(String(item.id))) return String(item.id);
    return own;
  }

  async function writeReviewRows(batch, itemIds, knownKeys = null) {
    const busabase = await client();
    const wanted = itemIds ? new Set(itemIds.map(String)) : null;
    const writes = [];
    for (const item of batch.items || []) {
      if (wanted && !wanted.has(String(item.id))) continue;
      writes.push(
        busabase.upsertRecord(
          knownKeys?.get(String(item.id)) || (await reviewRowKey(busabase, item)),
          reviewItemToEmailRecordFields(item, batch.batch_id || ""),
          `Review item ${item.subject || item.id}`,
        ),
      );
    }
    return Promise.all(writes);
  }

  // With `itemIds`, only the people on those emails are written — still counted over the
  // whole batch. A run that answered one email must not rewrite every contact in the batch.
  async function writeContactRows(batch, itemIds) {
    const busabase = await client();
    let rows = rowsFromContactsBatch(batch);
    if (itemIds) {
      const wanted = new Set(itemIds.map(String));
      const items = (batch.items || []).filter((item) => wanted.has(String(item.id)));
      const touched = new Set(rowsFromContactsBatch({ ...batch, items }).map((row) => row.record_id));
      rows = rows.filter((row) => touched.has(row.record_id));
    }
    return Promise.all(
      rows.map((row) =>
        busabase.upsertContactRecord(row.record_id, row, `Email contact ${row.email}`),
      ),
    );
  }

  async function settingsRecord(recordId) {
    try {
      return await (await client()).getSettingsFields(recordId);
    } catch {
      return {};
    }
  }

  async function writeSettings(recordId, fields, message) {
    return (await client()).upsertSettingsRecord(recordId, fields, message);
  }

  const provider = {
    kind: "busabase",

    async loadDotenv() {
      return [];
    },

    async loadConfigWithMeta() {
      await this.init();
      return configMeta();
    },

    async loadConfig() {
      return (await this.loadConfigWithMeta()).config;
    },

    onboardingStatus(config, meta = {}) {
      const mailboxes = config.mailboxes || [];
      const missingRefs = [];
      for (const mailbox of mailboxes) {
        if (!secretRef(mailbox.imap)) missingRefs.push(`${mailbox.mailbox_id || "mailbox"}:imap`);
        if (!secretRef(mailbox.smtp)) missingRefs.push(`${mailbox.mailbox_id || "mailbox"}:smtp`);
      }
      const missingVaultRefs = Array.isArray(meta.missing_vault_refs) ? meta.missing_vault_refs.map(String) : [];
      const hasConfig = Boolean(meta.has_private_config && mailboxes.length);
      const missing = [...missingRefs, ...missingVaultRefs];
      return {
        configured: hasConfig && missing.length === 0,
        has_config: hasConfig,
        state: !hasConfig ? "needs_config" : missing.length ? "missing_secrets" : "ready",
        message: !hasConfig
          ? "Busa Email resources are ready. Add an account configuration record to Email Settings."
          : missing.length
            ? "Account configuration is present, but one or more Busabase Vault references are not ready."
            : "Busa Email is ready.",
        missing_env: missing,
        reader: "busabase",
        data_provider: "busabase",
        recommended_config: meta.recommended_config,
        recommended_env: meta.recommended_env,
        example_config: meta.example_config,
      };
    },

    async getBatch() {
      await this.init();
      return (await readBatchPage()).batch;
    },

    async getBatchPage(options = {}) {
      await this.init();
      return readBatchPage(options);
    },

    // `itemIds` limits the write to those review rows and the contacts on them.
    async saveBatch(batch, { itemIds } = {}) {
      await this.init();
      const next = normalizeBatch({ ...batch, updated_at: utcNow() });
      await writeReviewRows(next, itemIds);
      await writeContactRows(next, itemIds);
      return next;
    },

    async getDecisions() {
      return decisionsFromBatch(await this.getBatch());
    },

    async writeDecisions(batch) {
      return decisionsFromBatch(batch);
    },

    async writeScanState(value) {
      await this.init();
      await writeSettings(
        SCAN_STATE_RECORD_ID,
        { kind: "scan_state", name: "Scan State", payload: value, updated_at: utcNow() },
        "Update Busa Email scan state",
      );
    },

    async updateItems(input) {
      await this.rejectIfLocked();
      const selected = await readReviewItems((input.ids || []).map(String));
      const batch = { batch_id: selected.batchId, items: selected.items };
      const changed = applyItemsDecision(batch, input);
      const next = normalizeBatch({ ...batch, updated_at: utcNow() });
      const writes = await writeReviewRows(next, changed, selected.keys);
      return {
        changed,
        decisions: changed.length,
        change_requests: writes.map((write) => write.change_request_id).filter(Boolean),
      };
    },

    async updateDetail(input) {
      await this.rejectIfLocked();
      const selected = await readReviewItems([String(input.id || "")]);
      const batch = { batch_id: selected.batchId, items: selected.items };
      const item = applyDetailUpdate(batch, input);
      const next = normalizeBatch({ ...batch, updated_at: utcNow() });
      const [write] = await writeReviewRows(next, [item.id], selected.keys);
      return { id: item.id, decisions: 1, change_requests: [write?.change_request_id].filter(Boolean) };
    },

    async getLock() {
      await this.init();
      const row = await settingsRecord(LOCK_RECORD_ID);
      return row.locked
        ? {
            locked: true,
            provider: "busabase",
            message: row.message || DEFAULT_LOCK_MESSAGE,
            owner: row.owner || "busa-email-agent",
            started_at: row.started_at,
          }
        : { locked: false, provider: "busabase" };
    },

    async rejectIfLocked() {
      const lock = await this.getLock();
      if (lock.locked) throw new Error(String(lock.message || DEFAULT_LOCK_MESSAGE));
    },

    async writeLock(message) {
      await this.init();
      await writeSettings(
        LOCK_RECORD_ID,
        {
          kind: "lock",
          name: "Agent Lock",
          locked: true,
          owner: "busa-email-agent",
          message,
          started_at: utcNow(),
          updated_at: utcNow(),
        },
        "Set Busa Email agent lock",
      );
    },

    async clearLock() {
      await this.init();
      await writeSettings(
        LOCK_RECORD_ID,
        { kind: "lock", name: "Agent Lock", locked: false, updated_at: utcNow() },
        "Clear Busa Email agent lock",
      );
    },

    async writeExecutionReport(batch, report, stamp = "") {
      await this.init();
      const reportStamp =
        stamp ||
        new Date()
          .toISOString()
          .replace(/[-:T.Z]/g, "")
          .slice(0, 14);
      const recordId = `execution-report-${batch.batch_id}-${reportStamp}`;
      const write = await (await client()).upsertRecord(
        recordId,
        {
          kind: "execution_report",
          subject: `Execution report ${batch.batch_id}`,
          batch_id: batch.batch_id,
          report,
          created_at: utcNow(),
        },
        `Execution report ${batch.batch_id}`,
      );
      return { provider: "busabase", record_id: recordId, change_request_id: write.change_request_id };
    },

    async clearBatchAttachments(batchId) {
      await (await client()).writeDriveFile(
        `attachments/${batchId}/cleared.json`,
        JSON.stringify({ cleared_at: utcNow() }),
        "application/json",
      );
    },

    async persistAttachments(batchId, itemId, htmlBody, attachments) {
      await this.init();
      const busabase = await client();
      const cidUrls = new Map();
      const saved = [];
      for (const [index, attachment] of attachments.entries()) {
        const filename = String(attachment.filename || `attachment-${index + 1}.bin`).replaceAll("/", "-");
        const contentType = String(attachment.contentType || attachment.content_type || "application/octet-stream");
        const content = attachment.content;
        const base64 = Buffer.isBuffer(content)
          ? content.toString("base64")
          : Buffer.from(String(content || "")).toString("base64");
        const pathname = `attachments/${batchId}/${itemId}/${filename}`;
        const write = await busabase.writeDriveFile(
          pathname,
          JSON.stringify({ encoding: "base64", data: base64, content_type: contentType }),
          "application/json",
        );
        const url = `/api/provider-file/${encodeURIComponent(pathname)}`;
        const contentId = String(attachment.contentId || attachment.content_id || "").replace(/^<|>$/g, "");
        if (contentId) cidUrls.set(contentId, url);
        saved.push({
          filename,
          content_type: contentType,
          size: attachment.size || Buffer.byteLength(base64, "base64"),
          content_id: contentId,
          url,
          busabase_ref: write,
          preview: contentType.startsWith("image/") || contentType === "application/pdf",
        });
      }
      let html = htmlBody || "";
      for (const [contentId, url] of cidUrls)
        html = html.replaceAll(`cid:${contentId}`, url).replaceAll(`CID:${contentId}`, url);
      return { html, attachments: saved };
    },

    async getFile(pathname) {
      const file = await (await client()).readDriveFile(pathname).catch(() => null);
      if (!file || file.encoding !== "utf8") return null;
      const payload = parsePayload(file.content);
      return payload.encoding === "base64"
        ? { data: payload.data, meta: { encoding: "base64", content_type: payload.content_type } }
        : { data: file.content, meta: { encoding: "utf8", content_type: file.mimeType } };
    },

    async putFile(pathname, data, meta = {}) {
      const write = await (await client()).writeDriveFile(
        pathname,
        typeof data === "string" ? data : JSON.stringify(data),
        String(meta.content_type || "application/json"),
      );
      return { provider: "busabase", path: pathname, ...write };
    },

    async getSecret(name) {
      return (await client()).getSecret(name);
    },

    init() {
      if (!setupPromise) {
        const attempt = provider.runSetup();
        setupPromise = attempt;
        const forgetIfUnfinished = (status) => {
          if (!status?.ok && setupPromise === attempt) setupPromise = null;
        };
        attempt.then(forgetIfUnfinished, () => forgetIfUnfinished(null));
      }
      return setupPromise;
    },

    forgetSetup() {
      setupPromise = null;
    },

    async runSetup() {
      const busabase = await client();
      try {
        const resources = await busabase.provisionResources();
        // Confirm what provisioning just resolved, rather than resolving it again.
        const connection = await busabase.verifyConnection(resources);
        return {
          ok: true,
          provider: "busabase",
          mode: "airapp",
          hosting: "cloud",
          base_url: busabase.meta.baseUrl || "same-origin",
          base_id: busabase.meta.baseId,
          contacts_base_id: busabase.meta.contactsBaseId,
          settings_base_id: busabase.meta.settingsBaseId,
          drive_id: busabase.meta.driveId,
          drive_slug: busabase.meta.driveSlug,
          folder_slug: busabase.meta.folderSlug,
          secrets_namespace: busabase.meta.secretsNamespace,
          space_id: busabase.meta.spaceId,
          connection,
          initialized: Boolean(resources.folder),
          message: "Busa Email is connected to Busabase Cloud.",
          action: "",
        };
      } catch (error) {
        return {
          ok: false,
          provider: "busabase",
          mode: "airapp",
          hosting: "cloud",
          base_url: busabase.meta.baseUrl || "same-origin",
          space_id: busabase.meta.spaceId,
          message: "Busa Email could not initialize its declared Busabase resources.",
          action: "Open this AirApp in the target Space and initialize its resources.",
          error: error instanceof Error ? error.message : String(error),
          connection: {},
        };
      }
    },

    async checkSchema() {
      const busabase = await client();
      const resources = await busabase.inspectResources();
      return { ok: Boolean(resources.folder && !resources.missing.length && resources.drive), resources };
    },

    async ensureSchema(options = {}) {
      const busabase = await client();
      const resources = options.apply ? await busabase.provisionResources() : await busabase.inspectResources();
      return {
        ok: Boolean(resources.folder && !resources.missing.length && resources.drive),
        resources,
        applied: Boolean(options.apply),
      };
    },

    async verifyConnection() {
      return (await client()).verifyConnection();
    },

    async providerStatus() {
      return this.init();
    },
  };

  return provider;
}
