// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — idle seats, notice dates, attention, the stack totals — is computed here so
// the demo provider, the live provider and the tests all agree on one meaning.

import { appConfig } from './config.js';
const DAY = 86400000;

export const isoDay = (date) => new Date(date).toISOString().slice(0, 10);
export const addDays = (iso, days) => isoDay(Date.parse(`${iso}T00:00:00Z`) + days * DAY);
export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

/** The API returns a record's values in `headCommit.payload`. */
export function normalizeRecord(record, baseKey) {
  return { id: record.id, baseKey, fields: record.headCommit?.payload || record.fields || {} };
}

/** A relation comes back as an array of record ids, even when single. */
export function relationIds(value) {
  if (value == null || value === '') return [];
  if (Array.isArray(value)) return value.flatMap(relationIds);
  if (typeof value === 'object') return typeof value.id === 'string' ? [value.id] : [];
  return [String(value)];
}
export const links = (record, slug, id) => relationIds(record.fields[slug]).includes(id);

/** `{ daysAgo: n }` in a source's filter becomes a date relative to today. */
export function resolveFilters(filters = [], today) {
  const resolve = (entry) => entry.any
    ? { any: entry.any.map(resolve) }
    : { ...entry, value: entry.value && typeof entry.value === 'object' && 'daysAgo' in entry.value ? addDays(today, -entry.value.daysAgo) : entry.value };
  return filters.map(resolve);
}

// The demo provider answers a source's query the way the server does.
const compare = (value, { operator, value: expected }) => {
  if (value == null || value === '') return operator === 'ne';
  switch (operator) {
    case 'eq': return value === expected;
    case 'ne': return value !== expected;
    case 'gt': return value > expected;
    case 'gte': return value >= expected;
    case 'lt': return value < expected;
    case 'lte': return value <= expected;
    default: return false;
  }
};
export const matchesFilters = (record, filters = []) => filters.every((entry) => entry.any
  ? entry.any.some((option) => compare(record.fields[option.fieldSlug], option))
  : compare(record.fields[entry.fieldSlug], entry));
export function sortRecords(rows, sort) {
  if (!sort) return rows;
  const sign = sort.direction === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const left = a.fields[sort.fieldSlug], right = b.fields[sort.fieldSlug];
    if (left == null && right == null) return 0;
    if (left == null) return 1;
    if (right == null) return -1;
    return left < right ? -sign : left > right ? sign : 0;
  });
}

export function mergeById(current, next) {
  const rows = new Map(current.map((row) => [row.id, row]));
  for (const row of next) rows.set(row.id, row);
  return [...rows.values()];
}

/** Rows of `baseKey` whose `slug` relation points at `id`. */
export const linkedFrom = (records, baseKey, slug, id) => records.filter((row) => row.baseKey === baseKey && links(row, slug, id));


// ── The stack rules ───────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words, so what an agent
// writes and what this app shows can be checked against each other. The
// thresholds come from config.js so the two never disagree.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));

/** Paying for it now: active or on a trial that bills. */
export const isLive = (tool) => ['active', 'trial'].includes(tool.fields.status);

/** Seats paid for and not used in the last 30 days. */
export const idleSeats = (tool) => {
  const paid = num(tool.fields['seats-paid']), used = num(tool.fields['seats-active']);
  if (paid == null || used == null) return 0;
  return Math.max(0, paid - used);
};
/** What the idle seats cost a month: the monthly cost per seat times idle seats. */
export const idleCost = (tool) => {
  const paid = num(tool.fields['seats-paid']), cost = num(tool.fields['monthly-cost']);
  if (!paid || cost == null) return 0;
  return Math.round((cost / paid) * idleSeats(tool));
};
/** A meaningful share of seats idle, costing enough to bother. */
export const isIdle = (tool, rules = appConfig) => isLive(tool) && Boolean(num(tool.fields['seats-paid'])) && idleSeats(tool) / num(tool.fields['seats-paid']) >= rules.idleShare && idleCost(tool) >= rules.idleMinCost;

/** Usage-billed and costing more than its budget this month. */
export const isOverBudget = (tool) => isLive(tool) && tool.fields.billing === 'usage' && num(tool.fields['monthly-budget']) != null && (num(tool.fields['monthly-cost']) ?? 0) > num(tool.fields['monthly-budget']);

/** The last day to give notice before it renews; null when it does not auto-renew. */
export const noticeBy = (tool) => (tool.fields['auto-renew'] === 'yes' && tool.fields['renewal-date'] ? addDays(tool.fields['renewal-date'], -(num(tool.fields['notice-days']) ?? 0)) : null);

const decisionsOf = (records, tool) => records.filter((row) => row.baseKey === 'decisions' && relationIds(row.fields.tool).includes(tool.id));
/** A person has already settled what happens at this renewal. */
export const hasSettledDecision = (records, tool) => decisionsOf(records, tool).some((row) => ['approved', 'done'].includes(row.fields.status));
/** Auto-renews, the notice date is today or within the window, and nobody has decided. */
export const isNoticeClosing = (records, tool, today, days = appConfig.noticeWindowDays) => {
  const by = noticeBy(tool);
  return isLive(tool) && Boolean(by) && by >= today && daysBetween(today, by) <= days && !hasSettledDecision(records, tool);
};

/** A charge nobody has matched to a tool, inside the window. */
export const isUnknownCharge = (charge, today, days = appConfig.unknownChargeDays) => relationIds(charge.fields.tool).length === 0 && Boolean(charge.fields['charged-on']) && daysBetween(charge.fields['charged-on'], today) <= days;

/** Live tools sharing an overlap group with another live tool, by group. */
export function overlaps(records) {
  const groups = new Map();
  for (const row of records.filter((item) => item.baseKey === 'tools' && isLive(item) && String(item.fields['overlap-group'] || '').trim())) {
    const key = row.fields['overlap-group'].trim().toLowerCase();
    groups.set(key, [...(groups.get(key) || []), row]);
  }
  return [...groups.values()].filter((rows) => rows.length > 1);
}
/** In an overlap, the cheaper tool is the one to question. */
export const isOverlapCandidate = (records, tool) => overlaps(records).some((rows) => {
  if (!rows.includes(tool)) return false;
  const top = [...rows].sort((a, b) => (num(b.fields['monthly-cost']) ?? 0) - (num(a.fields['monthly-cost']) ?? 0))[0];
  return top !== tool;
});

/**
 * What a person should look at, most urgent first: charges nobody recognised
 * (newest first), notices closing with no decision (soonest first), APIs over
 * budget (largest overrun first), idle seats (largest cost first), tools doing
 * the same job as a bigger one, then a review in draft. A tool is listed once,
 * for its most urgent reason.
 */
export function attentionItems(records, today) {
  const items = [];
  for (const row of records) {
    if (row.baseKey === 'charges' && isUnknownCharge(row, today)) items.push({ record: row, reason: 'unknown', rank: 0, order: -daysBetween('2000-01-01', row.fields['charged-on']) });
    if (row.baseKey === 'tools') {
      if (isNoticeClosing(records, row, today)) items.push({ record: row, reason: 'notice', rank: 1, order: daysBetween(today, noticeBy(row)) });
      else if (isOverBudget(row)) items.push({ record: row, reason: 'over-budget', rank: 2, order: -((num(row.fields['monthly-cost']) ?? 0) - (num(row.fields['monthly-budget']) ?? 0)) });
      else if (isIdle(row)) items.push({ record: row, reason: 'idle', rank: 3, order: -idleCost(row) });
      else if (isOverlapCandidate(records, row)) items.push({ record: row, reason: 'overlap', rank: 4, order: -(num(row.fields['monthly-cost']) ?? 0) });
    }
    if (row.baseKey === 'reviews' && row.fields.status === 'draft') items.push({ record: row, reason: 'draft', rank: 5, order: 0 });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

/** The window "recent" means: today and the `days - 1` days before it. */
export const recentSince = (today, days) => addDays(today, -(days - 1));

const STATUS_RANK = { active: 0, trial: 1, cancelling: 2, cancelled: 3 };
/** Live tools first, the most expensive first. */
export const byCost = (a, b) => (STATUS_RANK[a.fields.status] ?? 4) - (STATUS_RANK[b.fields.status] ?? 4)
  || (num(b.fields['monthly-cost']) ?? 0) - (num(a.fields['monthly-cost']) ?? 0);

/** Counts and sums over a whole table, from its server-side groups: all of them, or only the named values. */
export function wholeTable(groups) {
  const pick = (values) => (values.length ? groups.filter((group) => values.includes(group.value)) : groups);
  return {
    count: (...values) => pick(values).reduce((total, group) => total + group.count, 0),
    sum: (slug, ...values) => pick(values).reduce((total, group) => total + (group.sums[slug] ?? 0), 0),
  };
}

/**
 * How many rows of `base` are loaded, when the table holds more than that (0 otherwise).
 * Figures worked out row by row cover only these rows, and the overview says so.
 */
export function loadedShortOf(records, tables, base) {
  const groups = tables?.[base];
  if (!groups) return 0;
  const loaded = records.filter((row) => row.baseKey === base).length;
  return loaded < wholeTable(groups).count() ? loaded : 0;
}

/** The numbers on the overview band. */
export function overviewMetrics(records, today, tables = {}) {
  const tools = records.filter((row) => row.baseKey === 'tools');
  const live = tools.filter(isLive);
  const sum = (rows, fn) => rows.reduce((total, row) => total + fn(row), 0);
  const open = records.filter((row) => row.baseKey === 'decisions' && ['proposed', 'approved'].includes(row.fields.status));
  const loaded = {
    total: tools.length,
    live: live.length,
    spend: sum(live, (row) => num(row.fields['monthly-cost']) ?? 0),
    idleSeats: sum(live, idleSeats),
    idleCost: sum(live, idleCost),
    noticeClosing: live.filter((row) => isNoticeClosing(records, row, today)).length,
    overBudget: live.filter(isOverBudget).length,
    unknown: records.filter((row) => row.baseKey === 'charges' && isUnknownCharge(row, today)).length,
    overlapGroups: overlaps(records).length,
    // Savings on the table: what proposed and approved decisions would save a year.
    savings: sum(open, (row) => num(row.fields['saving-per-year']) ?? 0),
  };
  // Past the first page, what depends only on a status comes from the server. Idle seats,
  // notice dates and the rest are worked out row by row, so those stay on the loaded rows.
  const metrics = { ...loaded };
  if (tables.tools) {
    const whole = wholeTable(tables.tools);
    Object.assign(metrics, { total: whole.count(), live: whole.count('active', 'trial'), spend: whole.sum('monthly-cost', 'active', 'trial') });
  }
  if (tables.decisions) metrics.savings = wholeTable(tables.decisions).sum('saving-per-year', 'proposed', 'approved');
  return metrics;
}

/** The tool a row belongs to: itself, or the tool it links to. */
export function toolOf(records, row) {
  if (row.baseKey === 'tools') return row;
  return relationIds(row.fields.tool).map((id) => records.find((item) => item.id === id)).find(Boolean) || null;
}

// A Busabase id is a three-letter prefix plus 15 base-36 characters with at
// least one digit. Matching "prefix + any long word" instead would blank out
// ordinary words such as "reconciliation".
export const RESOURCE_ID = /\b(?:rec|bse|bsf|nod|cmt|crq)(?=[a-z0-9]{0,14}\d)[a-z0-9]{15}\b/g;

/** The last line of defense for display: never a raw resource id, never an object. */
export function safeDisplay(value) {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'object') return '-';
  return String(value).replace(RESOURCE_ID, '-');
}
