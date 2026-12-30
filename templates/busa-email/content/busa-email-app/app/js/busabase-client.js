import {
  createBusabaseClient,
  getRecordByField,
  inspectProvisionedResources,
  provisionDeclaredResources,
  toAirAppWriteOutcome,
} from "../vendor/busabase-sdk.js";
import { appConfig } from "./config.js";
import { busabaseBaseUrl, environmentValue } from "./data/connection.js";

// Folder + Bases are the shape every App-in-Skill declares, so their
// discovery/ownership/repair logic lives in busabase-sdk/airapp now. Busa
// Email is the only app in this fleet that also provisions a Drive alongside
// its Bases, which the shared declaration has no concept of -- so the Drive
// stays hand-rolled here, layered on top of the SDK's Folder resolution.
const resourceConfig = {
  appId: appConfig.appId,
  appName: appConfig.appName,
  schemaVersion: appConfig.schemaVersion,
  folder: appConfig.folder,
  bases: appConfig.bases,
};

const ownership = (resourceKey) => ({
  appId: appConfig.appId,
  resourceKey,
  schemaVersion: appConfig.schemaVersion,
});

const owns = (node, resourceKey) =>
  node?.metadata?.appId === appConfig.appId && node?.metadata?.resourceKey === resourceKey;

// Busabase stores a `json` field as its text; an object sent as-is is rejected
// ("must be text"), so structured values (execution report, scan state, config)
// are serialized here. Readers already parse the string back.
const toBusabaseFields = (fields) =>
  Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [
      key.replaceAll("_", "-"),
      value !== null && typeof value === "object" ? JSON.stringify(value) : value,
    ]),
  );

const fromBusabaseFields = (fields = {}) =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key.replaceAll("-", "_"), value]));

function recordFields(record) {
  return fromBusabaseFields(record?.headCommit?.payload || record?.headCommit?.fields || record?.fields || {});
}

// A person's decision from the AirApp and an agent's batch write both leave
// `autoMerge` unset, so Busabase decides from the caller's own permission: with
// write access the change lands now; without it the same change becomes a
// ChangeRequest. `crId` is the id of a queued one, empty when the write landed,
// and callers report which happened.
function crId(result) {
  const outcome = toAirAppWriteOutcome(result);
  return outcome.status === "queued" ? String(outcome.changeRequestId || result?.id || "") : "";
}

export function createEmailClient() {
  // No Space header from the page: the viewer's session (hosted) or the local
  // gateway's confirmed Space (standalone) already names it.
  const baseUrl = busabaseBaseUrl();
  const sdk = createBusabaseClient({
    ...(baseUrl ? { baseUrl } : {}),
    ...(appConfig.spaceId ? { spaceId: appConfig.spaceId } : {}),
  });

  const base = (key) => {
    const resource = appConfig.bases.find((candidate) => candidate.key === key);
    if (!resource?.baseId) throw new Error(`SETUP_REQUIRED: ${resource?.name || key}`);
    return resource;
  };

  // busabase-sdk/airapp resolves Folder+Bases without mutating its config, so
  // this app's own appConfig.folder/bases (read directly by base() above, and
  // reused as the config's own cache of the discovered Folder id) are synced
  // back explicitly -- the same contract the hand-rolled version kept.
  function syncResolvedConfig(resources) {
    if (resources.folder?.nodeId) appConfig.folder.nodeId = resources.folder.nodeId;
    if (resources.folder?.slug) appConfig.folder.resolvedSlug = resources.folder.slug;
    for (const resolved of resources.bases) {
      const declaration = appConfig.bases.find((candidate) => candidate.key === resolved.key);
      if (declaration) {
        declaration.nodeId = resolved.nodeId;
        declaration.baseId = resolved.baseId;
      }
    }
  }

  // The SDK reads this app's Folder to find its Bases, and that answer already
  // lists the Drive. Remember it, so opening the app does not ask for the same
  // Folder a second time.
  let folderDetail = null;
  const provisioningClient = {
    bases: sdk.bases,
    nodes: {
      list: (input) => sdk.nodes.list(input),
      createChangeRequest: (input) => sdk.nodes.createChangeRequest(input),
      updateMetadata: (input) => sdk.nodes.updateMetadata(input),
      get: async (input) => {
        const detail = await sdk.nodes.get(input);
        if (input.type === "folder") folderDetail = detail;
        return detail;
      },
    },
  };

  async function locateDrive(folderNodeId) {
    const known = folderDetail?.node?.id === folderNodeId ? driveIn(folderDetail) : null;
    // Only a Drive that was found is taken from that answer. "Not there" is
    // always asked again, because the caller creates one on hearing it.
    return known || driveIn(await sdk.nodes.get({ nodeId: folderNodeId, type: "folder" }));
  }

  function driveIn(detail) {
    const children = detail.children || [];
    let drive = appConfig.drive.nodeId ? children.find((item) => item.id === appConfig.drive.nodeId) : null;
    // The ownership stamp before the slug: a Template Center install renames a
    // Drive whose slug is already taken in the Space (`busa-email-files-2`), but
    // stamps it with the package's own key. The slug is only the fallback for a
    // Drive this app created itself before it stamped them.
    drive ||= children.find((item) => item.type === "drive" && owns(item, appConfig.drive.resourceKey));
    drive ||= children.find((item) => item.type === "drive" && item.slug === appConfig.drive.slug);
    if (drive && !owns(drive, appConfig.drive.resourceKey)) {
      throw new Error("SETUP_CONFLICT: Busa Email Drive ownership mismatch");
    }
    if (drive) {
      appConfig.drive.nodeId = drive.id;
      appConfig.drive.resolvedSlug = drive.slug;
    }
    return drive;
  }

  async function inspectResources() {
    const resources = await inspectProvisionedResources(provisioningClient, resourceConfig);
    syncResolvedConfig(resources);
    const drive = resources.folder ? await locateDrive(resources.folder.nodeId) : null;
    return { folder: resources.folder, bases: resources.bases, drive, missing: resources.missing };
  }

  async function provisionResources() {
    const resources = await provisionDeclaredResources(provisioningClient, resourceConfig);
    syncResolvedConfig(resources);
    let drive = await locateDrive(resources.folder.nodeId);
    if (!drive) {
      const created = await sdk.fileTrees.create({
        type: "drive",
        parentNodeId: resources.folder.nodeId,
        slug: appConfig.drive.slug,
        name: appConfig.drive.name,
        description: appConfig.drive.description,
        visibility: "workspace",
        version: "1.0.0",
        files: [],
        autoMerge: true,
        mergeMode: "replace",
      });
      const createdAny = created;
      if (createdAny?.status && createdAny.status !== "merged") throw new Error(`SETUP_PENDING: ${createdAny.id}`);
      if (createdAny?.node?.id) {
        await sdk.nodes.updateMetadata({
          nodeId: createdAny.node.id,
          metadata: ownership(appConfig.drive.resourceKey),
        });
      }
      drive = await locateDrive(resources.folder.nodeId);
    }
    if (!resources.folder || resources.missing.length || !drive) {
      throw new Error("SCHEMA_INCOMPLETE: Busa Email resources were not materialized");
    }
    return { folder: resources.folder, bases: resources.bases, drive, missing: resources.missing };
  }

  // `resolved` is what provisionResources just returned; without it the
  // resources are inspected again first.
  async function verifyConnection(resolved = null) {
    const current = resolved || (await inspectResources());
    const byKey = new Map(current.bases.map((item) => [item.key, item]));
    await Promise.all(current.bases.map((item) => sdk.bases.get({ baseId: item.baseId })));
    return {
      folder_exists: Boolean(current.folder),
      base_exists: byKey.has("reviews"),
      contacts_base_exists: byKey.has("contacts"),
      settings_base_exists: byKey.has("settings"),
      drive_exists: Boolean(current.drive),
    };
  }

  async function getRecord(key, recordId) {
    return getRecordByField(sdk, { baseId: base(key).baseId, fieldSlug: "record-id", valueText: recordId });
  }

  async function readPage(key, options = {}) {
    const declaration = base(key);
    const result = await sdk.records.list({
      baseId: declaration.baseId,
      limit: options.limit || declaration.readLimit,
      ...(options.cursor ? { cursor: options.cursor } : {}),
      ...(options.filters ? { filters: options.filters } : {}),
      ...(options.sort ? { sort: options.sort } : {}),
    });
    const records = Array.isArray(result) ? result : result.records || [];
    return {
      rows: records.map(recordFields),
      nextCursor: Array.isArray(result) ? null : result.nextCursor || null,
    };
  }

  async function countRecords(key, filters) {
    const declaration = base(key);
    try {
      const result = await sdk.records.count({
        baseId: declaration.baseId,
        ...(filters ? { filters } : {}),
      });
      return result.total;
    } catch {
      return null;
    }
  }

  async function upsert(key, recordId, fields, message) {
    const declaration = base(key);
    const existing = await getRecord(key, recordId).catch(() => null);
    const normalized = toBusabaseFields({
      ...fields,
      record_id: recordId,
      ...(key === "reviews" ? { subject: fields.subject || fields.name || recordId } : {}),
      ...(key === "contacts" ? { email: fields.email || `${recordId}@invalid.local` } : {}),
      ...(key === "settings" ? { name: fields.name || recordId } : {}),
    });
    if (!existing) {
      const result = await sdk.bases.createChangeRequest({
        baseId: declaration.baseId,
        fields: normalized,
        message,
        submittedBy: appConfig.appId,
        idempotencyKey: `${appConfig.appId}:${recordId}:${String(fields.updated_at || "create")}`,
      });
      return { result, change_request_id: crId(result) };
    }
    const result = await sdk.records.changeRequest({
      recordId: existing.id,
      operation: "update",
      fields: normalized,
      message,
      author: appConfig.appId,
      baseCommitId: existing.headCommitId,
    });
    return { result, change_request_id: crId(result) };
  }

  async function readDriveFile(pathname) {
    if (!appConfig.drive.nodeId) throw new Error("SETUP_REQUIRED: Email Files");
    return sdk.fileTrees.readFile({ nodeId: appConfig.drive.nodeId, type: "drive", filePath: pathname });
  }

  async function writeDriveFile(pathname, content, mimeType = "text/plain") {
    if (!appConfig.drive.nodeId) throw new Error("SETUP_REQUIRED: Email Files");
    const existing = await readDriveFile(pathname).catch(() => null);
    const result = await sdk.fileTrees.createChangeRequest({
      nodeId: appConfig.drive.nodeId,
      type: "drive",
      message: `Busa Email file ${pathname}`,
      submittedBy: appConfig.appId,
      operations: [
        {
          kind: existing ? "update" : "create",
          path: pathname,
          content,
          mimeType,
          ...(existing?.contentHash ? { baseContentHash: existing.contentHash } : {}),
        },
      ],
    });
    return { result, change_request_id: crId(result) || String(result?.id || "") };
  }

  return {
    sdk,
    meta: {
      baseUrl: baseUrl || environmentValue("BUSABASE_BASE_URL"),
      spaceId: appConfig.spaceId || environmentValue("BUSABASE_SPACE_ID"),
      // What the app actually resolved, once it has — a Template Center install
      // lives under a generated Folder slug, and its Drive may carry a suffix.
      get folderSlug() {
        return appConfig.folder.resolvedSlug || appConfig.folder.slug;
      },
      get driveSlug() {
        return appConfig.drive.resolvedSlug || appConfig.drive.slug;
      },
      secretsNamespace: appConfig.vaultNamespace,
      get baseId() {
        return appConfig.bases.find((item) => item.key === "reviews")?.baseId || "";
      },
      get contactsBaseId() {
        return appConfig.bases.find((item) => item.key === "contacts")?.baseId || "";
      },
      get settingsBaseId() {
        return appConfig.bases.find((item) => item.key === "settings")?.baseId || "";
      },
      get driveId() {
        return appConfig.drive.nodeId;
      },
    },
    provisionResources,
    inspectResources,
    verifyConnection,
    getRecordFields: async (recordId) => recordFields(await getRecord("reviews", recordId)),
    // null when no row has this `record-id` (getRecordFields answers `{}` for that).
    findRecordFields: async (recordId) => {
      const record = await getRecord("reviews", recordId);
      return record ? recordFields(record) : null;
    },
    readRecordPage: (options) => readPage("reviews", options),
    countRecordFields: (filters) => countRecords("reviews", filters),
    listRecordFields: async () => (await readPage("reviews")).rows,
    listContactFields: async () => (await readPage("contacts")).rows,
    listSettingsFields: async () => (await readPage("settings")).rows,
    getSettingsFields: async (recordId) => recordFields(await getRecord("settings", recordId)),
    upsertRecord: (recordId, fields, message) => upsert("reviews", recordId, fields, message),
    upsertContactRecord: (recordId, fields, message) => upsert("contacts", recordId, fields, message),
    upsertSettingsRecord: (recordId, fields, message) => upsert("settings", recordId, fields, message),
    readDriveFile,
    writeDriveFile,
    getSecret: async (name) => environmentValue(name),
  };
}
