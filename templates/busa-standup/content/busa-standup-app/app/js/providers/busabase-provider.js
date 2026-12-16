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
  REMINDER_ACTIONS,
  buildConfigSummary,
  buildSnapshot,
  normalizeBlocker,
  normalizeMember,
  normalizeReminder,
  statusForAction,
} from "../standup-model.js?v=0.1.3";

const allowedReads = new Set(appConfig.permissions.readProcedures);
const allowedSetup = new Set(appConfig.permissions.setupProcedures);
const allowedWrites = new Set(appConfig.permissions.writeProcedures);
const BROWSED_KEYS = ["members", "blockers", "reminders"];
const ROW_NORMALIZERS = { members: normalizeMember, blockers: normalizeBlocker, reminders: normalizeReminder };

const normalizeFields = (fields) =>
  Object.fromEntries(Object.entries(fields || {}).map(([slug, value]) => [slug.replaceAll("-", "_"), value]));
const toBusabaseFields = (fields) =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key.replaceAll("_", "-"), value]));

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

async function readSettingsRow() {
  const rows = await readPageRows("settings");
  const row = rows.find((candidate) => candidate.record_id === "team");
  if (row || !initialCursors.get("settings")) return row || {};
  // In a Settings Base longer than one page the team row may be older than page 1.
  const record = await findRecord("settings", "record-id", "team");
  return record ? toRow(record) : {};
}

export const busabaseProvider = {
  kind: "busabase",

  async getState() {
    await ensureResources();
    initialCursors.clear();
    const recordCountsPromise = Promise.all(BROWSED_KEYS.map((key) => countRecords(key)));
    const [members, days, checkins, blockers, reminders, settings] = await Promise.all([
      readPageRows("members"),
      readPageRows("days"),
      readPageRows("checkins"),
      readPageRows("blockers"),
      readPageRows("reminders"),
      readSettingsRow(),
    ]);
    const snapshot = buildSnapshot({ members, days, checkins, blockers, reminders, settings });
    const config_summary = buildConfigSummary({ settings, members });
    const recordCounts = await recordCountsPromise;
    return {
      app: "busa-standup",
      demo: false,
      data_provider: "busabase",
      pagination: Object.fromEntries(BROWSED_KEYS.map((key) => [key, initialCursors.get(key) || null])),
      totals: Object.fromEntries(BROWSED_KEYS.map((key, index) => [key, recordCounts[index]])),
      onboarding: { completed: Boolean(settings.record_id), config_version: "1" },
      lock: null,
      config_summary,
      agent_tasks: { updated_at: "", tasks: [] },
      execution_report: null,
      snapshot,
    };
  },

  // Human verdict on an approval-gated nudge (approve/request_changes/revise/
  // block), written directly onto the reminder record. Ported from the
  // retired local-file provider (lib/data-provider)'s saveDecision(): revise
  // is a note/draft save that never changes status; the other three verdicts
  // map to a status transition via statusForAction(). The editable draft
  // textarea's current value is sent with every action (matching the
  // original UI's submitDecision()), so it is persisted alongside whichever
  // decision fields change.
  async saveDecision(id, { action, note, draft } = {}) {
    if (!REMINDER_ACTIONS.has(action)) throw new Error(`Unknown action for reminders: ${action}`);
    await ensureResources();
    const existing = await findRecord("reminders", "reminder-id", id);
    if (!existing) throw new Error("not_found");
    const current = normalizeFields(existing.headCommit?.payload || existing.headCommit?.fields || existing.fields);
    const now = new Date().toISOString();
    const fields = {
      ...current,
      reminder_id: id,
      status: statusForAction(action, current.status || "needs_review"),
      decision_action: action,
      decision_note: String(note || ""),
      decided_at: now,
      ...(typeof draft === "string" ? { draft } : {}),
    };
    const result = await upsert("reminders", "reminder-id", id, fields, `Decision on reminder ${id}: ${action}`);
    return { ok: true, pending: isAirAppWriteQueued(result), change_request_id: isAirAppWriteQueued(result) ? result?.id || "" : "" };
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
