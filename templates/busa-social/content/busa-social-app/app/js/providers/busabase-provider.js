import {
  airAppRecordFields,
  inspectProvisionedResources,
  provisionDeclaredResources,
  createAirAppRecords,
  isAirAppWriteQueued,
} from "../../vendor/busabase-airapp.js";
import { createRuntimeClient } from "../busabase-client.js";
import { appConfig } from "../config.js?v=0.1.3";
import {
  assertDraftApprovable,
  assertDraftPublishable,
  assertReplySendable,
  assertReviewStatus,
  buildSnapshot,
  normalizeAccount,
  normalizeCalendarEntry,
  normalizeDraft,
  normalizeEngagement,
  normalizePost,
  normalizeShort,
} from "../social-model.js?v=0.1.3";

const allowedReads = new Set(appConfig.permissions.readProcedures);
const allowedSetup = new Set(appConfig.permissions.setupProcedures);
const allowedWrites = new Set(appConfig.permissions.writeProcedures);
const BROWSED_KEYS = ["accounts", "posts", "calendar", "drafts", "shorts", "engagement"];
const ROW_NORMALIZERS = {
  accounts: normalizeAccount,
  posts: normalizePost,
  calendar: normalizeCalendarEntry,
  drafts: normalizeDraft,
  shorts: normalizeShort,
  engagement: normalizeEngagement,
};

const normalizeFields = (fields) =>
  Object.fromEntries(Object.entries(fields || {}).map(([slug, value]) => [slug.replaceAll("-", "_"), value]));
const toBusabaseFields = (fields) =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key.replaceAll("_", "-"), value]));

function parsePayload(value) {
  if (!value) return {};
  try {
    const parsed = JSON.parse(String(value));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

let runtimeClient;
let runtimeBases = new Map();
let pendingSetupError = "";

async function ensureResources() {
  runtimeClient = runtimeClient || createRuntimeClient();
  if (!allowedReads.has("nodes.list") || !allowedReads.has("nodes.get")) {
    throw new Error("PROCEDURE_DENIED: nodes.list/nodes.get");
  }
  let resources = await inspectProvisionedResources(runtimeClient, appConfig);
  if (resources.folder && resources.missing.length === 0 && resources.repairs.length) {
    if (!allowedReads.has("bases.get") || !allowedSetup.has("nodes.updateMetadata")) {
      throw new Error("PROCEDURE_DENIED: bases.get/nodes.updateMetadata");
    }
    resources = await provisionDeclaredResources(runtimeClient, appConfig);
  }
  if (!resources.folder || resources.missing.length) {
    if (pendingSetupError) throw new Error(pendingSetupError);
    const names = resources.missing.map((base) => base.name).join(", ");
    throw new Error(`SETUP_REQUIRED: ${names || appConfig.folder.name}`);
  }
  pendingSetupError = "";
  runtimeBases = new Map(resources.bases.map((base) => [base.key, base]));
  return resources;
}

function base(key) {
  const declared = runtimeBases.get(key);
  if (!declared) throw new Error(`SETUP_REQUIRED: ${key}`);
  return declared;
}

const initialCursors = new Map();

// Record reads and writes go through the SDK's helpers, bound to this app's client.
// A person's write leaves `autoMerge` unset, so Busabase decides from their own
// permission: it lands now with write access and becomes a ChangeRequest without
// it. The response says which happened; `isAirAppWriteQueued` reads it.
const sdkRecords = () => createAirAppRecords(runtimeClient, { appId: appConfig.appId });

const toRow = (record) => ({
  ...normalizeFields(airAppRecordFields(record)),
  __recordId: record.id,
  __headCommitId: record.headCommitId || record.headCommit?.id,
});

// What the UI renders for a page of a browsed Base, however the page was read.
const toViewRows = (key, rows) => (ROW_NORMALIZERS[key] ? rows.map(ROW_NORMALIZERS[key]) : rows);

async function readPage(key, cursor) {
  if (!allowedReads.has("records.list")) throw new Error("PROCEDURE_DENIED: records.list");
  const declared = base(key);
  const page = await sdkRecords().readPage({
    baseId: declared.baseId,
    limit: declared.readLimit,
    cursor,
  });
  return { rows: page.records.map(toRow), nextCursor: page.nextCursor };
}

async function readPageRows(key) {
  const page = await readPage(key);
  initialCursors.set(key, page.nextCursor);
  return page.rows;
}

async function countRecords(key, filters) {
  if (!allowedReads.has("records.count")) return null;
  try {
    const { total } = await runtimeClient.records.count({
      baseId: base(key).baseId,
      ...(filters ? { filters } : {}),
    });
    return total;
  } catch {
    return null;
  }
}

async function findRecord(key, idFieldSlug, idValue) {
  if (!allowedReads.has("records.get")) throw new Error("PROCEDURE_DENIED: records.get");
  const declared = base(key);
  return sdkRecords().findRecord({ baseId: declared.baseId, fieldSlug: idFieldSlug, valueText: idValue });
}

// The record a write acts on, read by its business id: a loaded page is only the
// newest rows of its Base, so it cannot say whether the record exists or what it
// currently holds.
async function readTarget(key, idFieldSlug, idValue, label) {
  const record = await findRecord(key, idFieldSlug, idValue);
  if (!record) throw new Error(`${label} not found: ${idValue}`);
  return normalizeFields(airAppRecordFields(record));
}

async function upsert(key, idFieldSlug, idValue, fields, message) {
  if (!allowedWrites.has("bases.createChangeRequest") || !allowedWrites.has("records.changeRequest")) {
    throw new Error("PROCEDURE_DENIED: records.changeRequest");
  }
  const declared = base(key);
  const { response } = await sdkRecords().upsert({
    baseId: declared.baseId,
    fieldSlug: idFieldSlug,
    valueText: idValue,
    fields: toBusabaseFields(fields),
    message,
  });
  return response;
}

async function readSettingsRows() {
  const rows = await readPageRows("settings");
  const settings = new Map(rows.map((row) => [row.record_id || row.kind, row]));
  // In a Settings Base longer than one page, the two rows the desk shows may be older than page 1.
  if (initialCursors.get("settings")) {
    const missing = ["busa-social-crisis", "busa-social-share-of-voice"].filter((id) => !settings.has(id));
    const records = await Promise.all(missing.map((id) => findRecord("settings", "record-id", id)));
    records.forEach((record, index) => {
      if (record) settings.set(missing[index], toRow(record));
    });
  }
  return settings;
}

async function readAll() {
  const [accounts, posts, syncLog, calendar, drafts, shorts, engagement, settings] = await Promise.all([
    readPageRows("accounts"),
    readPageRows("posts"),
    readPageRows("sync-log"),
    readPageRows("calendar"),
    readPageRows("drafts"),
    readPageRows("shorts"),
    readPageRows("engagement"),
    readSettingsRows(),
  ]);
  const crisisRow = settings.get("busa-social-crisis");
  const sovRow = settings.get("busa-social-share-of-voice");
  const snapshot = buildSnapshot({
    accounts,
    posts,
    sync_log: syncLog,
    calendar,
    drafts,
    shorts,
    engagement,
    crisis: crisisRow ? parsePayload(crisisRow.payload) : null,
    share_of_voice: sovRow ? parsePayload(sovRow.payload) : null,
  });
  return { snapshot, settings };
}

export const busabaseProvider = {
  kind: "busabase",

  async getState() {
    await ensureResources();
    initialCursors.clear();
    const recordCountsPromise = Promise.all(BROWSED_KEYS.map((key) => countRecords(key)));
    const { snapshot, settings } = await readAll();
    const recordCounts = await recordCountsPromise;
    return {
      app: "busa-social",
      demo: false,
      data_provider: "busabase",
      pagination: Object.fromEntries(BROWSED_KEYS.map((key) => [key, initialCursors.get(key) || null])),
      totals: Object.fromEntries(BROWSED_KEYS.map((key, index) => [key, recordCounts[index]])),
      onboarding: {
        completed: snapshot.accounts.length > 0,
        config_version: "1",
      },
      lock: null,
      config_summary: {
        config_path: "busabase:base/busa-social-accounts",
        is_example: false,
        accounts: snapshot.accounts.map((account) => ({
          account_id: account.account_id,
          platform: account.platform,
          handle: account.handle,
          display_name: account.display_name,
          collection: account.collection,
          secret_envs: [],
          secrets_ready: true,
        })),
      },
      snapshot,
      __settings: settings,
    };
  },

  // review_draft / review_short / review_engagement: write status + review
  // note directly onto the item record. A gate BLOCK forbids approving a
  // draft (ported from the retired publishing-ops.ts).
  async reviewDraft(draftId, { status, review_note = "" } = {}) {
    assertReviewStatus(status);
    await ensureResources();
    const current = await readTarget("drafts", "draft-id", draftId, "draft");
    if (status === "approved") assertDraftApprovable(normalizeDraft(current));
    const now = new Date().toISOString();
    const result = await upsert(
      "drafts",
      "draft-id",
      draftId,
      { ...current, draft_id: draftId, status, review_note: review_note || current.review_note || "", updated_at: now },
      `Review draft ${draftId}: ${status}`,
    );
    return {
      ...(await this.getState()),
      pending: isAirAppWriteQueued(result),
      change_request_id: isAirAppWriteQueued(result) ? result?.id || "" : "",
    };
  },

  async reviewShort(shortId, { status, review_note = "" } = {}) {
    assertReviewStatus(status);
    await ensureResources();
    const now = new Date().toISOString();
    const existing = await findRecord("shorts", "short-id", shortId);
    if (!existing) throw new Error(`short not found: ${shortId}`);
    const current = normalizeFields(
      existing.headCommit?.payload || existing.headCommit?.fields || existing.fields || {},
    );
    const result = await upsert(
      "shorts",
      "short-id",
      shortId,
      { ...current, short_id: shortId, status, review_note: review_note || current.review_note || "", updated_at: now },
      `Review short ${shortId}: ${status}`,
    );
    return {
      ...(await this.getState()),
      pending: isAirAppWriteQueued(result),
      change_request_id: isAirAppWriteQueued(result) ? result?.id || "" : "",
    };
  },

  async reviewEngagement(itemId, { status, review_note = "" } = {}) {
    assertReviewStatus(status);
    await ensureResources();
    const existing = await findRecord("engagement", "item-id", itemId);
    if (!existing) throw new Error(`engagement item not found: ${itemId}`);
    const current = normalizeFields(
      existing.headCommit?.payload || existing.headCommit?.fields || existing.fields || {},
    );
    const result = await upsert(
      "engagement",
      "item-id",
      itemId,
      { ...current, item_id: itemId, status, review_note: review_note || current.review_note || "" },
      `Review engagement ${itemId}: ${status}`,
    );
    return {
      ...(await this.getState()),
      pending: isAirAppWriteQueued(result),
      change_request_id: isAirAppWriteQueued(result) ? result?.id || "" : "",
    };
  },

  // publish_post: requires prior human approval and a non-BLOCK gate. Writes
  // status="done" + scheduled_for as the recorded intent — the real platform
  // action happens out of band after approval, never from the app itself.
  async publishPost(draftId, { channel = "", scheduled_for = "" } = {}) {
    await ensureResources();
    const current = await readTarget("drafts", "draft-id", draftId, "draft");
    assertDraftPublishable(normalizeDraft(current));
    const now = new Date().toISOString();
    const results = [];
    results.push(
      await upsert(
        "drafts",
        "draft-id",
        draftId,
        {
          ...current,
          draft_id: draftId,
          status: "done",
          scheduled_for: scheduled_for || current.scheduled_for || now,
          review_note: channel ? `Publish intent recorded for ${channel}.` : current.review_note || "",
          updated_at: now,
        },
        `Publish draft ${draftId}`,
      ),
    );
    // Reflect on the calendar entry that links to this draft, wherever it is in the Base.
    const linked = await findRecord("calendar", "draft-id", draftId);
    const currentEntry = linked ? normalizeFields(airAppRecordFields(linked)) : null;
    if (currentEntry?.entry_id && currentEntry.draft_id === draftId) {
      results.push(
        await upsert(
          "calendar",
          "entry-id",
          currentEntry.entry_id,
          {
            ...currentEntry,
            status: "scheduled",
            scheduled_for: scheduled_for || currentEntry.scheduled_for || "",
          },
          `Schedule calendar entry ${currentEntry.entry_id} for draft ${draftId}`,
        ),
      );
    }
    const queued = results.find(isAirAppWriteQueued);
    return { ...(await this.getState()), pending: Boolean(queued), change_request_id: queued?.id || "" };
  },

  // send_reply: requires prior human approval. Writes status="done" as the
  // recorded intent — the real reply send happens out of band after approval.
  async sendReply(itemId, { channel = "" } = {}) {
    await ensureResources();
    const current = await readTarget("engagement", "item-id", itemId, "engagement item");
    assertReplySendable(normalizeEngagement(current));
    const result = await upsert(
      "engagement",
      "item-id",
      itemId,
      {
        ...current,
        item_id: itemId,
        status: "done",
        review_note: channel ? `Reply intent recorded for ${channel}.` : "Reply sent.",
      },
      `Send reply ${itemId}`,
    );
    return {
      ...(await this.getState()),
      pending: isAirAppWriteQueued(result),
      change_request_id: isAirAppWriteQueued(result) ? result?.id || "" : "",
    };
  },

  async crisisToggle({ status, publishing_paused, step_id, done } = {}) {
    await ensureResources();
    // Read by id: starting from defaults because the row is not on page 1 would overwrite the playbook.
    const row = await findRecord("settings", "record-id", "busa-social-crisis");
    const stored = buildSnapshot({ crisis: row ? parsePayload(toRow(row).payload) : null }).crisis;
    const crisis = { ...stored, steps: (stored.steps || []).map((step) => ({ ...step })) };
    if (status) crisis.status = status;
    if (typeof publishing_paused === "boolean") crisis.publishing_paused = publishing_paused;
    if (step_id) {
      crisis.steps = crisis.steps.map((step) =>
        step.step_id === step_id ? { ...step, done: typeof done === "boolean" ? done : !step.done } : step,
      );
    }
    crisis.updated_at = new Date().toISOString();
    const result = await upsert(
      "settings",
      "record-id",
      "busa-social-crisis",
      {
        record_id: "busa-social-crisis",
        kind: "crisis",
        name: "Crisis playbook",
        payload: JSON.stringify(crisis),
        updated_at: crisis.updated_at,
      },
      "Update crisis playbook",
    );
    return {
      ...(await this.getState()),
      pending: isAirAppWriteQueued(result),
      change_request_id: isAirAppWriteQueued(result) ? result?.id || "" : "",
    };
  },

  // Generic dispatcher matching the retired PublishingOperation union — kept
  // so app.js's applyOperation() call site stays a single, uniform call.
  async applyOperation(op = {}) {
    switch (op.operation) {
      case "review_draft":
        return this.reviewDraft(op.draft_id, { status: op.status, review_note: op.review_note });
      case "review_short":
        return this.reviewShort(op.short_id, { status: op.status, review_note: op.review_note });
      case "review_engagement":
        return this.reviewEngagement(op.item_id, { status: op.status, review_note: op.review_note });
      case "publish_post":
        return this.publishPost(op.draft_id, { channel: op.channel, scheduled_for: op.scheduled_for });
      case "send_reply":
        return this.sendReply(op.item_id, { channel: op.channel });
      case "crisis_toggle":
        return this.crisisToggle({
          status: op.status,
          publishing_paused: op.publishing_paused,
          step_id: op.step_id,
          done: op.done,
        });
      default:
        throw new Error(`Unknown operation: ${op.operation}`);
    }
  },

  async fetchPage(key, cursor) {
    await ensureResources();
    const page = await readPage(key, cursor);
    return { ...page, rows: toViewRows(key, page.rows) };
  },

  // Page `page` of a Base in one request, in fetchPage's order and row shape.
  // With `query`, a page of the records that match it anywhere in the Base.
  async listPage(key, { page = 1, pageSize, query = "" } = {}) {
    if (!allowedReads.has("records.listPage")) throw new Error("PROCEDURE_DENIED: records.listPage");
    if (!runtimeBases.has(key)) await ensureResources();
    const declared = base(key);
    const { records, ...result } = await runtimeClient.records.listPage({
      baseId: declared.baseId,
      page,
      pageSize: pageSize || declared.readLimit,
      ...(query ? { find: { query } } : {}),
    });
    return { ...result, rows: toViewRows(key, records.map(toRow)) };
  },

  async provisionResources() {
    if (!allowedSetup.has("nodes.createChangeRequest") || !allowedSetup.has("nodes.updateMetadata")) {
      throw new Error("PROCEDURE_DENIED: nodes.createChangeRequest/nodes.updateMetadata");
    }
    const client = runtimeClient || createRuntimeClient();
    try {
      return await provisionDeclaredResources(client, appConfig);
    } catch (error) {
      if (String(error?.message || error).startsWith("SETUP_PENDING:")) {
        pendingSetupError = String(error.message);
      }
      throw error;
    }
  },
};
