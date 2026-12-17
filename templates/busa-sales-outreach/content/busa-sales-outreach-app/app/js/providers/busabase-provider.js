import {
  inspectProvisionedResources,
  provisionDeclaredResources,
  createAirAppRecords,
  isAirAppWriteQueued,
} from "../../vendor/busabase-airapp.js";
import { createRuntimeClient } from "../busabase-client.js";
import { appConfig } from "../config.js?v=0.5.0";

const allowedReads = new Set(appConfig.permissions.readProcedures);
const allowedSetup = new Set(appConfig.permissions.setupProcedures);
const allowedWrites = new Set(appConfig.permissions.writeProcedures);
// Transport pagination belongs to the provider, never to a Base declaration.
// Nothing here follows a cursor on its own: a list is read one page per action
// (opening it, or clicking 加载更多), contacts are read for the companies on
// that page, and totals come from records.count and records.groupBy. So the
// number of requests does not grow with the tables. The API caps a page at 100.
const BUSABASE_RECORD_PAGE_SIZE = 100;

// Best match first, so the first page of a long list is the page worth reviewing.
const COMPANY_SORT = { fieldSlug: "match-score", fieldType: "number", direction: "desc" };
// The stored status behind each list. The server has to do this filtering: a
// status whose rows all sit past the first page would otherwise look empty.
const VIEW_STATUS = { all: null, "to-send": "draft", sent: "sent" };

// One OR of company keys per contacts request, kept well inside an 8 KB URL.
const KEYS_PER_REQUEST = 25;
const KEY_QUERY_BUDGET = 5000;

const normalizeFields = (fields) =>
  Object.fromEntries(Object.entries(fields || {}).map(([slug, value]) => [slug.replaceAll("-", "_"), value]));

const normalizeRecords = (records, baseKey) =>
  (records || []).map((record) => ({
    ...record,
    baseKey,
    fields: normalizeFields(record.headCommit?.payload || record.headCommit?.fields || record.fields),
  }));

const is = (fieldSlug, value) => ({ fieldSlug, operator: "eq", value });

// An older server answers a query parameter it does not know in one of two ways:
// it rejects the request, or it drops the parameter and answers unfiltered.
const isRejectedQuery = (error) => error?.status === 400 || error?.code === "BAD_REQUEST";

let runtimeClient;
let runtimeBases = new Map();
let pendingSetupError = "";

const requireBase = (key) => {
  const base = runtimeBases.get(key);
  if (!base) throw new Error(`SCHEMA_INCOMPLETE: ${key}`);
  return base;
};

const readPage = async (base, query = {}) => {
  if (!allowedReads.has("records.list")) throw new Error("PROCEDURE_DENIED: records.list");
  const page = await createAirAppRecords(runtimeClient).readPage({
    baseId: base.baseId,
    limit: BUSABASE_RECORD_PAGE_SIZE,
    ...query,
  });
  return { records: normalizeRecords(page.records, base.key), nextCursor: page.nextCursor || null };
};

const groupKeys = (keys) => {
  const groups = [];
  let size = 0;
  for (const key of keys) {
    // ~170 characters of query string per key, plus the key itself.
    const cost = 170 + encodeURIComponent(key).length;
    const current = groups.at(-1);
    if (!current || current.length >= KEYS_PER_REQUEST || size + cost > KEY_QUERY_BUDGET) {
      groups.push([key]);
      size = cost;
    } else {
      current.push(key);
      size += cost;
    }
  }
  return groups;
};

const companyKeyOf = (record) => String(record.fields.company_key ?? "").trim();

// The contacts of one group of companies, in at most one page. `complete` is
// false when more rows exist than the page holds.
const readContacts = async (base, group) => {
  const wanted = new Set(group);
  const condition = group.length === 1 ? is("company-key", group[0]) : { any: group.map((key) => is("company-key", key)) };
  let page = await readPage(base, { valueFilters: [condition] }).catch((error) => {
    if (!isRejectedQuery(error)) throw error;
    return null;
  });
  const applied = page?.records.every((record) => wanted.has(companyKeyOf(record)));
  if (group.length === 1 && (!page || (!applied && page.nextCursor))) {
    // An older server: its contains-style `filters` still narrows to this company.
    page = await readPage(base, {
      filters: [{ fieldSlug: "company-key", fieldType: "text", operator: "equals", value: group[0] }],
    });
  }
  page ??= await readPage(base);
  return {
    records: page.records.filter((record) => wanted.has(companyKeyOf(record))),
    complete: !page.nextCursor,
  };
};

// An exact server-side count, or null when the server cannot answer.
const countRecords = async (base, valueFilters) => {
  if (!allowedReads.has("records.count")) return null;
  try {
    const result = await runtimeClient.records.count({
      baseId: base.baseId,
      ...(valueFilters ? { valueFilters } : {}),
    });
    return Number.isInteger(result?.total) ? result.total : null;
  } catch {
    return null;
  }
};

// The mean match score over the whole Base, or null when the server cannot sum.
// A company without a score counts as 0, as it does in the list.
const averageMatch = async (base) => {
  if (!allowedReads.has("records.groupBy")) return null;
  try {
    const result = await runtimeClient.records.groupBy({
      baseId: base.baseId,
      aggregates: [{ fn: "sum", fieldSlug: "match-score" }],
    });
    const bucket = result?.groups?.length === 1 ? result.groups[0] : null;
    const sum = bucket?.aggregates?.["sum:match-score"];
    if (!bucket || !(bucket.count > 0) || sum === undefined) return null;
    return Math.round((sum ?? 0) / bucket.count);
  } catch {
    return null;
  }
};

const writeOutcome = (result) => {
  const pending = isAirAppWriteQueued(result);
  return { merged: !pending, pending, change_request_id: pending ? result?.id || "" : "" };
};

export const busabaseProvider = {
  name: "busabase",
  async getReadinessState() {
    runtimeClient = createRuntimeClient();
    if (!allowedReads.has("nodes.list")) throw new Error("PROCEDURE_DENIED: nodes.list");
    if (!allowedReads.has("nodes.get")) throw new Error("PROCEDURE_DENIED: nodes.get");
    let resources = await inspectProvisionedResources(runtimeClient, appConfig);
    if (resources.folder && resources.missing.length === 0 && resources.repairs.length) {
      if (!allowedReads.has("bases.get")) throw new Error("PROCEDURE_DENIED: bases.get");
      if (!allowedSetup.has("nodes.updateMetadata")) throw new Error("PROCEDURE_DENIED: nodes.updateMetadata");
      resources = await provisionDeclaredResources(runtimeClient, appConfig);
    }
    if (!resources.folder || resources.missing.length) {
      if (pendingSetupError) throw new Error(pendingSetupError);
      const names = resources.missing.map((base) => base.name).join("、");
      throw new Error(`SETUP_REQUIRED: ${names || appConfig.folder.name}`);
    }
    pendingSetupError = "";
    runtimeBases = new Map(resources.bases.map((base) => [base.key, base]));
    // The profile is a single row; the newest one is the first row of the first page.
    const page = await readPage(requireBase("profile"));
    return {
      provider: {
        ok: true,
        name: "busabase",
        mode: "busabase_sdk_openapi",
        readOnly: false,
      },
      records: page.records,
    };
  },
  /**
   * One page of the companies behind a view. Pass back `next` for the page
   * after it. `mode` is "unfiltered" when this server could not filter by
   * status, so the caller knows the page holds other statuses too.
   */
  async listCompanies(view, { next } = {}) {
    const base = requireBase("companies");
    const status = VIEW_STATUS[view];
    let query = next || { sort: COMPANY_SORT, ...(status ? { valueFilters: [is("status", status)] } : {}) };
    let page;
    try {
      page = await readPage(base, query);
    } catch (error) {
      // Only a first page may change its question: a cursor belongs to the query that issued it.
      if (next || !isRejectedQuery(error)) throw error;
      query = {};
      page = await readPage(base, query);
    }
    const filtered = Boolean(query.valueFilters) && page.records.every((record) => record.fields.status === status);
    return {
      records: page.records,
      next: page.nextCursor ? { ...query, cursor: page.nextCursor } : null,
      mode: !status ? "all" : filtered ? "filtered" : "unfiltered",
    };
  },
  /** The contacts of these companies only. `partial` names the keys that may have more. */
  async contactsFor(keys) {
    const base = requireBase("leads");
    const groups = groupKeys([...new Set(keys.filter(Boolean))]);
    const pages = await Promise.all(groups.map((group) => readContacts(base, group)));
    return {
      records: pages.flatMap((page) => page.records),
      partial: new Set(groups.flatMap((group, index) => (pages[index].complete ? [] : group))),
    };
  },
  /**
   * The headline numbers. Each part is null when this server cannot compute it
   * exactly; the desk then shows what it has loaded, labelled as such.
   */
  async getStats() {
    const companies = requireBase("companies");
    const leads = requireBase("leads");
    const [all, draft, queued, sent, optedOut, avgMatch, high] = await Promise.all([
      countRecords(companies),
      countRecords(companies, [is("status", "draft")]),
      countRecords(companies, [is("status", "queued")]),
      countRecords(companies, [is("status", "sent")]),
      countRecords(companies, [is("status", "opted-out")]),
      averageMatch(companies),
      countRecords(leads, [is("confidence", "high")]),
    ]);
    const byStatus = [draft, queued, sent, optedOut];
    // A server that drops valueFilters answers every filtered count with the total.
    const exact =
      all !== null &&
      byStatus.every((count) => count !== null) &&
      byStatus.reduce((sum, count) => sum + count, 0) <= all;
    return {
      companies: exact ? { all, draft, queued, sent, optedOut } : null,
      avgMatch,
      // With no companies at all, nothing above proves that value filters are applied.
      highConfidenceLeads: exact && (all > 0 || high === 0) ? high : null,
    };
  },
  /** The company a link names, or one that was just written. Null when this Base has no such row. */
  async getCompany(recordId) {
    if (!allowedReads.has("records.get")) throw new Error("PROCEDURE_DENIED: records.get");
    const base = requireBase("companies");
    try {
      const record = await runtimeClient.records.get({ recordId });
      if (!record || record.status === "archived" || (record.baseId && record.baseId !== base.baseId)) return null;
      return normalizeRecords([record], "companies")[0];
    } catch (error) {
      if (error?.status === 404 || error?.code === "NOT_FOUND") return null;
      throw error;
    }
  },
  async provisionResources() {
    if (!allowedSetup.has("nodes.createChangeRequest")) {
      throw new Error("PROCEDURE_DENIED: nodes.createChangeRequest");
    }
    if (!allowedSetup.has("nodes.updateMetadata")) throw new Error("PROCEDURE_DENIED: nodes.updateMetadata");
    const client = runtimeClient || createRuntimeClient();
    try {
      return await provisionDeclaredResources(client, appConfig);
    } catch (error) {
      if (String(error?.message || error).startsWith("SETUP_PENDING:")) pendingSetupError = String(error.message);
      throw error;
    }
  },
  async saveProfile({ recordId, fields, message }) {
    const client = runtimeClient || createRuntimeClient();
    if (recordId) {
      if (!allowedWrites.has("records.changeRequest")) throw new Error("PROCEDURE_DENIED: records.changeRequest");
      const result = await client.records.changeRequest({
        recordId,
        operation: "update",
        fields,
        message,
        author: appConfig.appId,
      });
      return writeOutcome(result);
    }
    if (!allowedWrites.has("bases.createChangeRequest")) throw new Error("PROCEDURE_DENIED: bases.createChangeRequest");
    const result = await client.bases.createChangeRequest({
      baseId: requireBase("profile").baseId,
      fields,
      message,
      submittedBy: appConfig.appId,
    });
    return writeOutcome(result);
  },
  async updateCompany({ recordId, fields, message }) {
    if (!allowedWrites.has("records.changeRequest")) throw new Error("PROCEDURE_DENIED: records.changeRequest");
    if (!recordId) throw new Error("SCHEMA_INCOMPLETE: companies");
    const client = runtimeClient || createRuntimeClient();
    const result = await client.records.changeRequest({
      recordId,
      operation: "update",
      fields,
      message,
      author: appConfig.appId,
    });
    return writeOutcome(result);
  },
};
