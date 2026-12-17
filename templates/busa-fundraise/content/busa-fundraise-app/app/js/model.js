// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — the stage order, follow-ups, attention, the round totals — is computed here so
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


// ── The round rules ───────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words, so what an agent
// writes and what this app shows can be checked against each other.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));

/** The stages in the order of the process. `passed` can follow any of them. */
export const STAGES = ['target', 'intro', 'first-meeting', 'partner-meeting', 'diligence', 'term-sheet', 'committed'];
/** In a live conversation: introduced, and neither committed nor passed. */
export const ACTIVE_STAGES = ['intro', 'first-meeting', 'partner-meeting', 'diligence', 'term-sheet'];
/** Late stage: the money that can close this round. */
export const LATE_STAGES = ['diligence', 'term-sheet'];

export const isActive = (investor) => ACTIVE_STAGES.includes(investor.fields.stage);
export const stageIndex = (stage) => STAGES.indexOf(stage);

/** Days since the last real contact; null when there never was one. */
export const daysSinceContact = (investor, today) => (investor.fields['last-contact'] ? daysBetween(investor.fields['last-contact'], today) : null);
/** An active investor whose agreed next step is past its date. */
export const nextStepOverdue = (investor, today) => isActive(investor) && Boolean(investor.fields['next-step-due']) && investor.fields['next-step-due'] < today;
/** An active investor with no contact inside the window, or never. */
export const goneQuiet = (investor, today, days) => {
  if (!isActive(investor)) return false;
  const since = daysSinceContact(investor, today);
  return since == null || since > days;
};

export const isOpenRequest = (request) => ['open', 'in-progress'].includes(request.fields.status);
export const isLateRequest = (request, today) => isOpenRequest(request) && Boolean(request.fields['due-date']) && request.fields['due-date'] < today;

/**
 * What a founder should look at, most urgent first: next steps past their date
 * (most overdue first), active investors gone quiet (longest first), diligence
 * requests past the date we promised, then an investor update left in draft.
 * An investor that is overdue is not listed again as quiet.
 */
export function attentionItems(records, today, windowDays) {
  const items = [];
  for (const row of records) {
    if (row.baseKey === 'investors' && nextStepOverdue(row, today)) items.push({ record: row, reason: 'overdue', rank: 0, order: -daysBetween(row.fields['next-step-due'], today) });
    else if (row.baseKey === 'investors' && goneQuiet(row, today, windowDays)) items.push({ record: row, reason: 'quiet', rank: 1, order: -(daysSinceContact(row, today) ?? 9999) });
    if (row.baseKey === 'requests' && isLateRequest(row, today)) items.push({ record: row, reason: 'late-request', rank: 2, order: -daysBetween(row.fields['due-date'], today) });
    if (row.baseKey === 'updates' && row.fields.status === 'draft') items.push({ record: row, reason: 'draft', rank: 3, order: 0 });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

/** The window "recent" means: today and the `days - 1` days before it. */
export const recentSince = (today, days) => addDays(today, -(days - 1));

// Furthest along first; committed after the live conversations, passed last.
const RANK = { 'term-sheet': 0, diligence: 1, 'partner-meeting': 2, 'first-meeting': 3, intro: 4, target: 5, committed: 6, passed: 7 };
/** Furthest along first, then the larger check. */
export const byPipeline = (a, b) => (RANK[a.fields.stage] ?? 8) - (RANK[b.fields.stage] ?? 8)
  || (num(b.fields['check-size']) ?? 0) - (num(a.fields['check-size']) ?? 0);

const sum = (rows, slug) => rows.reduce((total, row) => total + (num(row.fields[slug]) ?? 0), 0);

/** The latest investor update, by the end of the month it covers. */
export const latestUpdate = (records) => records.filter((row) => row.baseKey === 'updates')
  .sort((a, b) => String(b.fields['period-end'] || '').localeCompare(String(a.fields['period-end'] || '')))[0] || null;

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
  const investors = records.filter((row) => row.baseKey === 'investors');
  const at = (stages) => investors.filter((row) => stages.includes(row.fields.stage));
  const overdue = investors.filter((row) => nextStepOverdue(row, today));
  const quiet = investors.filter((row) => !nextStepOverdue(row, today) && goneQuiet(row, today, windowDays));
  const loaded = {
    total: investors.length,
    active: at(ACTIVE_STAGES).length,
    // Committed is what investors have committed, not what they might write.
    committed: sum(at(['committed']), 'committed-amount'),
    committedCount: at(['committed']).length,
    late: sum(at(LATE_STAGES), 'check-size'),
    lateCount: at(LATE_STAGES).length,
    passed: at(['passed']).length,
    overdue: overdue.length,
    quiet: quiet.length,
    followUps: overdue.length + quiet.length,
    // The round target lives in the latest investor update, not in this app.
    target: num(latestUpdate(records)?.fields['round-target']),
  };
  // Past the first page, what depends only on the stage comes from the server. Who needs
  // a follow-up depends on each row's dates, so that stays on the loaded rows.
  if (!tables.investors) return loaded;
  const whole = wholeTable(tables.investors);
  return {
    ...loaded, total: whole.count(), active: whole.count(...ACTIVE_STAGES), passed: whole.count('passed'),
    committed: whole.sum('committed-amount', 'committed'), committedCount: whole.count('committed'),
    late: whole.sum('check-size', ...LATE_STAGES), lateCount: whole.count(...LATE_STAGES),
  };
}

/** Investors per stage, in process order, with the checks they might write. */
export function stageCounts(records, tables = {}) {
  const investors = records.filter((row) => row.baseKey === 'investors');
  const whole = tables?.investors ? wholeTable(tables.investors) : null;
  return [...STAGES, 'passed'].map((stage) => {
    const slug = stage === 'committed' ? 'committed-amount' : 'check-size';
    if (whole) return { stage, count: whole.count(stage), amount: whole.sum(slug, stage) };
    const rows = investors.filter((row) => row.fields.stage === stage);
    return { stage, count: rows.length, amount: sum(rows, slug) };
  });
}

/** The investor a row belongs to: itself, or the investor it links to. */
export function investorOf(records, row) {
  if (row.baseKey === 'investors') return row;
  return relationIds(row.fields.investor).map((id) => records.find((item) => item.id === id)).find(Boolean) || null;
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
