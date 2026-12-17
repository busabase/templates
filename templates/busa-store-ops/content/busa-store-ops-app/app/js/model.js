// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — the store score, its parts, statuses, attention — is computed here so
// the demo provider, the live provider and the tests all agree on one meaning.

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



// ── The store rule ─────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words, so the score an
// agent writes and the score this app shows can be checked against each other.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));

/** A measure with no reading scores half: unknown is neither good nor bad. */
const UNKNOWN = 10;
const band = (value, steps) => {
  if (value == null) return UNKNOWN;
  for (const [ok, points] of steps) if (ok(value)) return points;
  return 0;
};

/** The five parts of a store's score, each 0–20, with the reading behind it. */
export function scoreParts(store) {
  const f = store.fields;
  const audit = num(f['audit-score']), sales = num(f['sales-pct']), rating = num(f.rating);
  const staffing = num(f['staffing-pct']), fixes = num(f['overdue-fixes']);
  return [
    { key: 'audit', reading: audit, points: band(audit, [[(v) => v >= 90, 20], [(v) => v >= 80, 12], [(v) => v >= 70, 6]]) },
    { key: 'sales', reading: sales, points: band(sales, [[(v) => v >= 100, 20], [(v) => v >= 95, 12], [(v) => v >= 90, 6]]) },
    { key: 'rating', reading: rating, points: band(rating, [[(v) => v >= 4.5, 20], [(v) => v >= 4.2, 12], [(v) => v >= 4, 6]]) },
    { key: 'staffing', reading: staffing, points: band(staffing, [[(v) => v >= 98, 20], [(v) => v >= 95, 12], [(v) => v >= 90, 6]]) },
    { key: 'fixes', reading: fixes, points: band(fixes, [[(v) => v <= 0, 20], [(v) => v <= 1, 12], [(v) => v <= 2, 6]]) },
  ];
}

export const storeScore = (store) => scoreParts(store).reduce((sum, part) => sum + part.points, 0);

/** The status: 70 and up is on standard, 50 to 69 is watch, under 50 is at risk. */
export function statusFor(score) {
  if (score == null) return null;
  if (score >= 70) return 'on-track';
  if (score >= 50) return 'watch';
  return 'at-risk';
}

/** The part that costs the store the most points (ties: the first listed). */
export const weakestPart = (store) => scoreParts(store).reduce((worst, part) => (part.points < worst.points ? part : worst));

/** Days since the last standards audit; null when it was never audited. */
export const daysSinceAudit = (store, today) => (store.fields['audited-on'] ? daysBetween(store.fields['audited-on'], today) : null);
/** No standards audit inside the window, or never audited. */
export const auditOverdue = (store, today, days) => {
  const since = daysSinceAudit(store, today);
  return since == null || since > days;
};

export const isOpenAction = (action) => ['open', 'in-progress'].includes(action.fields.status);
export const isOverdueAction = (action, today) => isOpenAction(action) && Boolean(action.fields['due-date']) && action.fields['due-date'] < today;

/**
 * What a person should look at, most serious first: stores at risk (lowest
 * score first), any store overdue for a standards audit (longest first),
 * actions past their date, then a review left in draft.
 */
export function attentionItems(records, today, windowDays) {
  const items = [];
  for (const row of records) {
    if (row.baseKey === 'stores' && row.fields.status === 'at-risk') items.push({ record: row, reason: 'at-risk', rank: 0, order: num(row.fields.score) ?? 0 });
    else if (row.baseKey === 'stores' && auditOverdue(row, today, windowDays)) items.push({ record: row, reason: 'audit-overdue', rank: 1, order: -(daysSinceAudit(row, today) ?? 9999) });
    if (row.baseKey === 'actions' && isOverdueAction(row, today)) items.push({ record: row, reason: 'overdue', rank: 2, order: -daysBetween(row.fields['due-date'], today) });
    if (row.baseKey === 'reviews' && row.fields.status === 'draft') items.push({ record: row, reason: 'draft', rank: 3, order: 0 });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

/** The window "recent" means: today and the `days - 1` days before it. */
export const recentSince = (today, days) => addDays(today, -(days - 1));

const RANK = { 'at-risk': 0, watch: 1, 'on-track': 2 };
/** Worst first, then lowest score, then the most revenue. */
export const byConcern = (a, b) => (RANK[a.fields.status] ?? 3) - (RANK[b.fields.status] ?? 3)
  || (num(a.fields.score) ?? 101) - (num(b.fields.score) ?? 101)
  || (num(b.fields['revenue-30d']) ?? 0) - (num(a.fields['revenue-30d']) ?? 0);

const sum = (rows, slug) => rows.reduce((total, row) => total + (num(row.fields[slug]) ?? 0), 0);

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
export function overviewMetrics(records, today, windowDays, tables = {}) {
  const stores = records.filter((row) => row.baseKey === 'stores');
  const of = (status) => stores.filter((row) => row.fields.status === status);
  const loaded = {
    total: stores.length,
    onTrack: of('on-track').length,
    watch: of('watch').length,
    atRisk: of('at-risk').length,
    auditOverdue: stores.filter((row) => auditOverdue(row, today, windowDays)).length,
    revenue: sum(stores, 'revenue-30d'),
    revenueAtRisk: sum(of('at-risk'), 'revenue-30d'),
  };
  // Past the first page, the status counts and the revenue come from the server. Which
  // audits are overdue depends on each row's date, so that stays on the loaded rows.
  if (!tables.stores) return loaded;
  const whole = wholeTable(tables.stores);
  return {
    ...loaded, total: whole.count(), onTrack: whole.count('on-track'), watch: whole.count('watch'), atRisk: whole.count('at-risk'),
    revenue: whole.sum('revenue-30d'), revenueAtRisk: whole.sum('revenue-30d', 'at-risk'),
  };
}

/** The store a row belongs to: itself, or the store it links to. */
export function storeOf(records, row) {
  if (row.baseKey === 'stores') return row;
  return relationIds(row.fields.store).map((id) => records.find((item) => item.id === id)).find(Boolean) || null;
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
