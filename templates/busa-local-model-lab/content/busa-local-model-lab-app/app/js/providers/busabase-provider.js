import {
  inspectProvisionedResources,
  provisionDeclaredResources,
  createAirAppRecords,
  isAirAppWriteQueued,
} from "../../vendor/busabase-airapp.js";
import { createRuntimeClient } from "../busabase-client.js";
import { appConfig } from "../config.js?v=0.1.3";
import {
  applyEvaluationVerdict,
  applyExampleVerdict,
  baseEvaluationFields,
  baseExampleFields,
  buildSnapshot,
  parseJson,
} from "../lab-model.js?v=0.1.3";

const allowedReads = new Set(appConfig.permissions.readProcedures);
const allowedSetup = new Set(appConfig.permissions.setupProcedures);
const allowedWrites = new Set(appConfig.permissions.writeProcedures);
const normalizeFields = (fields) =>
  Object.fromEntries(Object.entries(fields || {}).map(([slug, value]) => [slug.replaceAll("-", "_"), value]));
const toBusabaseFields = (fields) =>
  Object.fromEntries(Object.entries(fields || {}).map(([key, value]) => [key.replaceAll("_", "-"), value]));

let runtimeClient;
let runtimeBases = new Map();
let pendingSetupError = "";
let loadedRows = new Map();
let pageState = new Map();

const snapshotKeys = {
  "training-examples": "examples",
  "training-runs": "runs",
  evaluations: "evaluations",
  "model-registry": "models",
  settings: "settings",
};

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
    throw new Error(
      `SETUP_REQUIRED: ${resources.missing.map((item) => item.name).join(", ") || appConfig.folder.name}`,
    );
  }
  pendingSetupError = "";
  runtimeBases = new Map(resources.bases.map((base) => [base.key, base]));
  return resources;
}

function base(key) {
  const value = runtimeBases.get(key);
  if (!value) throw new Error(`SETUP_REQUIRED: ${key}`);
  return value;
}

// Record reads and writes go through the SDK's helpers, bound to this app's client.
// A person's write leaves `autoMerge` unset, so Busabase decides from their own
// permission: it lands now with write access and becomes a ChangeRequest without
// it. The response says which happened; `isAirAppWriteQueued` reads it.
const sdkRecords = () => createAirAppRecords(runtimeClient, { appId: appConfig.appId });

async function readPage(key, cursor) {
  if (!allowedReads.has("records.list")) throw new Error("PROCEDURE_DENIED: records.list");
  const declared = base(key);
  const page = await sdkRecords().readPage({
    baseId: declared.baseId,
    limit: Math.min(declared.readLimit || 50, 50),
    cursor,
  });
  const rows = page.records.map((record) => ({
    ...normalizeFields(record.fields),
    __recordId: record.id,
    __headCommitId: record.headCommitId || record.headCommit?.id,
  }));
  return { rows, nextCursor: page.nextCursor };
}

async function countRecords(key, filters = []) {
  if (!allowedReads.has("records.count")) return null;
  try {
    const { total } = await runtimeClient.records.count({
      baseId: base(key).baseId,
      ...(filters.length ? { filters } : {}),
    });
    return total;
  } catch {
    return null;
  }
}

const equals = (fieldSlug, value) => ({ fieldSlug, fieldType: "text", operator: "equals", value });

// The sidebar and overview figures are exact counts, never a tally of the first
// loaded page: one records.count per figure ("text equals" stays a cheap SQL
// COUNT). A figure the server cannot answer falls back to the loaded rows only
// when that Base is fully loaded; otherwise it stays null and renders as "—".
const COUNT_QUERIES = {
  needs_review: [["training-examples", [equals("status", "needs_review")]]],
  approved: [["training-examples", [equals("status", "approved")]]],
  train: [["training-examples", [equals("status", "approved"), equals("split", "train")]]],
  valid: [["training-examples", [equals("status", "approved"), equals("split", "valid")]]],
  test: [["training-examples", [equals("status", "approved"), equals("split", "test")]]],
  active_runs: [
    ["training-runs", [equals("status", "ready")]],
    ["training-runs", [equals("status", "in_progress")]],
  ],
  completed_runs: [["training-runs", [equals("status", "done")]]],
  candidate_models: [["model-registry", [equals("status", "candidate")]]],
};

let exactCounts = {};

async function readExactCounts() {
  const entries = await Promise.all(
    Object.entries(COUNT_QUERIES).map(async ([name, queries]) => {
      const totals = await Promise.all(queries.map(([key, filters]) => countRecords(key, filters)));
      return [name, totals.some((total) => total === null) ? null : totals.reduce((sum, total) => sum + total, 0)];
    }),
  );
  return Object.fromEntries(entries);
}

// A record opened by URL (`?peek=` or `/<id>`) that is not on a loaded page.
const ID_FIELDS = {
  "training-examples": "example-id",
  "training-runs": "run-id",
  "model-registry": "model-id",
};

// An evaluation run is two rows, its baseline and its adapter, so one that is not on a
// loaded page is asked for by run id. An older Busabase that rejects `valueFilters` gets
// the same question as a contains-style `filters`; one that ignores it answers with other
// runs' rows too, which are dropped here.
async function findComparison(runId) {
  if (!allowedReads.has("records.list")) return null;
  const scan = async (query, cursor, rows = [], seen = new Set()) => {
    const page = await sdkRecords().readPage({ baseId: base("evaluations").baseId, limit: 50, cursor, ...query });
    for (const record of page.records) {
      const row = {
        ...normalizeFields(record.fields),
        __recordId: record.id,
        __headCommitId: record.headCommitId || record.headCommit?.id,
      };
      if (String(row.run_id ?? "").trim() === runId) rows.push(row);
    }
    const next = page.nextCursor;
    if (!next) return rows;
    if (seen.has(next)) throw new Error("Busabase returned the same page cursor twice");
    return scan(query, next, rows, seen.add(next));
  };
  let rows;
  try {
    rows = await scan({ valueFilters: [{ fieldSlug: "run-id", operator: "eq", value: runId }] });
  } catch (error) {
    if (error?.status !== 400 && error?.code !== "BAD_REQUEST") throw error;
    rows = await scan({ filters: [equals("run-id", runId)] });
  }
  return buildSnapshot({ evaluations: rows }).comparisons[0] || null;
}

async function updateRecord(key, item, fields, message) {
  if (!allowedWrites.has("records.changeRequest")) throw new Error("PROCEDURE_DENIED: records.changeRequest");
  if (!item.__recordId || !item.__headCommitId) throw new Error(`STALE_ITEM: ${key}`);
  return runtimeClient.records.changeRequest({
    recordId: item.__recordId,
    operation: "update",
    fields: toBusabaseFields(fields),
    message,
    author: appConfig.appId,
    baseCommitId: item.__headCommitId,
  });
}

function settingsPayload(rows, kind) {
  return parseJson(rows.find((row) => row.kind === kind)?.payload, {});
}

function currentSnapshot() {
  const settingsRows = loadedRows.get("settings") || [];
  const snapshot = buildSnapshot({
    examples: loadedRows.get("training-examples") || [],
    runs: loadedRows.get("training-runs") || [],
    evaluations: loadedRows.get("evaluations") || [],
    models: loadedRows.get("model-registry") || [],
    settings: settingsPayload(settingsRows, "lab-config"),
  });
  const fullyLoaded = (key) => !pageState.get(key)?.nextCursor;
  const baseOf = (name) => COUNT_QUERIES[name][0][0];
  for (const name of Object.keys(COUNT_QUERIES)) {
    const exact = exactCounts[name];
    if (exact !== null && exact !== undefined) snapshot.counts[name] = exact;
    else if (!fullyLoaded(baseOf(name))) snapshot.counts[name] = null;
  }
  const exampleTotal = pageState.get("training-examples")?.total;
  if (exampleTotal !== null && exampleTotal !== undefined) snapshot.counts.examples = exampleTotal;
  return snapshot;
}

function currentPaging() {
  return Object.fromEntries(
    [...pageState].map(([key, page]) => [
      key,
      {
        loaded: (loadedRows.get(key) || []).length,
        total: page.total,
        hasMore: Boolean(page.nextCursor),
      },
    ]),
  );
}

export const busabaseProvider = {
  kind: "busabase",

  async getState() {
    const resources = await ensureResources();
    const keys = Object.keys(snapshotKeys);
    const [pages, counts] = await Promise.all([
      Promise.all(
        keys.map(async (key) => {
          const [page, total] = await Promise.all([readPage(key), countRecords(key)]);
          return { key, page, total };
        }),
      ),
      readExactCounts(),
    ]);
    exactCounts = counts;
    loadedRows = new Map(pages.map(({ key, page }) => [key, page.rows]));
    pageState = new Map(pages.map(({ key, page, total }) => [key, { nextCursor: page.nextCursor, total }]));
    const settingsRows = loadedRows.get("settings") || [];
    return {
      app: appConfig.appId,
      demo: false,
      data_provider: "busabase",
      onboarding: { completed: Boolean(settingsRows.find((row) => row.kind === "lab-config")), config_version: "1" },
      resources: {
        folder_name: resources.folder?.name || appConfig.folder.name,
        base_ids: Object.fromEntries(resources.bases.map((item) => [item.key, item.baseId])),
      },
      snapshot: currentSnapshot(),
      paging: currentPaging(),
    };
  },

  // Returns the normalized record, or null when it does not exist or cannot be read.
  async findRecord(key, id) {
    if (key === "evaluations" && id) {
      await ensureResources();
      return findComparison(id).catch(() => null);
    }
    const fieldSlug = ID_FIELDS[key];
    if (!fieldSlug || !id || !allowedReads.has("records.get")) return null;
    await ensureResources();
    try {
      const record = await runtimeClient.records.get({ baseId: base(key).baseId, fieldSlug, valueText: id });
      const row = {
        ...normalizeFields(record.headCommit?.payload || record.headCommit?.fields || record.fields),
        __recordId: record.id,
        __headCommitId: record.headCommitId || record.headCommit?.id,
      };
      return buildSnapshot({ [snapshotKeys[key]]: [row] })[snapshotKeys[key]][0] || null;
    } catch {
      return null;
    }
  },

  async loadMore(key) {
    if (!Object.hasOwn(snapshotKeys, key)) throw new Error(`UNKNOWN_BASE: ${key}`);
    await ensureResources();
    const current = pageState.get(key);
    if (!current?.nextCursor) return { snapshot: currentSnapshot(), paging: currentPaging() };
    const page = await readPage(key, current.nextCursor);
    loadedRows.set(key, [...(loadedRows.get(key) || []), ...page.rows]);
    pageState.set(key, { ...current, nextCursor: page.nextCursor });
    return { snapshot: currentSnapshot(), paging: currentPaging() };
  },

  async reviewExample(example, verdict, note = "") {
    const next = applyExampleVerdict(example, verdict, note);
    const result = await updateRecord(
      "training-examples",
      example,
      baseExampleFields(next),
      `${verdict} training example ${example.example_id}`,
    );
    return {
      ...next,
      pending: isAirAppWriteQueued(result),
      change_request_id: isAirAppWriteQueued(result) ? result?.id || "" : "",
    };
  },

  async decideEvaluation(evaluation, verdict, note = "") {
    const next = applyEvaluationVerdict(evaluation, verdict, note);
    const result = await updateRecord(
      "evaluations",
      evaluation,
      baseEvaluationFields(next),
      `${verdict} evaluation ${evaluation.evaluation_id}`,
    );
    return {
      ...next,
      pending: isAirAppWriteQueued(result),
      change_request_id: isAirAppWriteQueued(result) ? result?.id || "" : "",
    };
  },

  async provisionResources() {
    if (!allowedSetup.has("nodes.createChangeRequest") || !allowedSetup.has("nodes.updateMetadata")) {
      throw new Error("PROCEDURE_DENIED: nodes.createChangeRequest/nodes.updateMetadata");
    }
    try {
      return await provisionDeclaredResources(runtimeClient || createRuntimeClient(), appConfig);
    } catch (error) {
      if (String(error?.message || error).startsWith("SETUP_PENDING:")) pendingSetupError = String(error.message);
      throw error;
    }
  },
};
