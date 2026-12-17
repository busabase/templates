// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — speed, waiting, verdicts, money, attention — is computed here so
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


// ── The payback rules ─────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words. The thresholds
// come from config.js so the two never disagree.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));
const round = (value, digits = 0) => Math.round(value * 10 ** digits) / 10 ** digits;

/** Of the days a job takes, how many somebody works on it and how many it waits. */
export function split(days, hours) {
  if (num(days) == null || num(hours) == null) return null;
  const working = Math.min(num(days), num(hours) / appConfig.hoursPerDay);
  return { days: num(days), working, waiting: num(days) - working, waitShare: num(days) ? (num(days) - working) / num(days) : 0 };
}
export const beforeSplit = (work) => split(work.fields['before-days'], work.fields['before-hours']);
export const nowSplit = (work) => split(work.fields['now-days'], work.fields['now-hours']);

/** Timed before and now, and recently enough to prove anything. */
export const isTimed = (work, today) => Boolean(beforeSplit(work) && nowSplit(work) && work.fields['measured-on'] && daysBetween(work.fields['measured-on'], today) <= appConfig.timingDays);

/** How much sooner the job is finished, request to finished, 0–1. */
export const faster = (work) => {
  const before = num(work.fields['before-days']), now = num(work.fields['now-days']);
  return before && now != null ? (before - now) / before : null;
};
/** How much less hands-on time a job takes, 0–1. */
export const lighter = (work) => {
  const before = num(work.fields['before-hours']), now = num(work.fields['now-hours']);
  return before && now != null ? (before - now) / before : null;
};

/** Hands-on hours saved a month, what they are worth, and what is left after the AI bill. */
export function payback(work) {
  const before = num(work.fields['before-hours']), now = num(work.fields['now-hours']);
  const jobs = num(work.fields['jobs-per-month']), rate = num(work.fields['hour-cost']);
  if (before == null || now == null || jobs == null || rate == null) return null;
  const hours = round((before - now) * jobs, 1);
  const worth = round(hours * rate);
  return { hours, worth, net: worth - (num(work.fields['ai-cost']) ?? 0) };
}

/**
 * The verdict. unmeasured: not timed, or timed too long ago. losing: the hours
 * saved are worth no more than the AI bill. faster: finished at least 20%
 * sooner. busy: people save hours but the work is finished no sooner.
 */
export function verdict(work, today) {
  const money = payback(work);
  if (!isTimed(work, today) || !money) return 'unmeasured';
  if (money.net <= 0) return 'losing';
  return faster(work) >= appConfig.fasterBy ? 'faster' : 'busy';
}

export const isOpenFix = (fix) => ['open', 'in-progress'].includes(fix.fields.status);
export const isLateFix = (fix, today) => isOpenFix(fix) && Boolean(fix.fields['due-date']) && fix.fields['due-date'] < today;
export const openFixes = (records, work) => linkedFrom(records, 'fixes', 'workflow', work.id).filter(isOpenFix);

/** The month the latest bills cover, and only that month's bills. */
export function latestBills(records) {
  const bills = records.filter((row) => row.baseKey === 'bills');
  const month = bills.map((row) => row.fields['billed-on'] || '').sort().at(-1) || '';
  return { month, rows: bills.filter((row) => row.fields['billed-on'] === month) };
}
/** One line per department: what it paid, seats paid and seats used; largest first. */
export function spendByDepartment(records) {
  const map = new Map();
  for (const row of latestBills(records).rows) {
    const key = row.fields.department || '-';
    const entry = map.get(key) || { department: key, amount: 0, seats: 0, used: 0 };
    entry.amount += num(row.fields.amount) ?? 0;
    entry.seats += num(row.fields.seats) ?? 0;
    entry.used += num(row.fields['seats-used']) ?? 0;
    map.set(key, entry);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount);
}

/**
 * What to look at first: fixes past their date (longest late first), work that
 * loses money with nobody fixing it, busy work with nobody fixing it (the
 * most waiting first), then work nobody has timed (the largest bill first).
 */
export function attentionItems(records, today) {
  const items = [];
  for (const row of records) {
    if (row.baseKey === 'fixes' && isLateFix(row, today)) items.push({ record: row, reason: 'late-fix', rank: 0, order: -daysBetween(row.fields['due-date'], today) });
    if (row.baseKey !== 'workflows') continue;
    const result = verdict(row, today);
    const handled = openFixes(records, row).length > 0;
    if (result === 'losing' && !handled) items.push({ record: row, reason: 'losing', rank: 1, order: payback(row).net });
    if (result === 'busy' && !handled) items.push({ record: row, reason: 'busy', rank: 2, order: -nowSplit(row).waiting });
    if (result === 'unmeasured') items.push({ record: row, reason: 'unmeasured', rank: 3, order: -(num(row.fields['ai-cost']) ?? 0) });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

const VERDICT_RANK = { losing: 2, busy: 1, faster: 0, unmeasured: 3 };
/** What works first, then busy, then losing, then untimed; the largest saving first. */
export const byVerdict = (today) => (a, b) => VERDICT_RANK[verdict(a, today)] - VERDICT_RANK[verdict(b, today)]
  || (payback(b)?.net ?? 0) - (payback(a)?.net ?? 0);

export function overviewMetrics(records, today) {
  const work = records.filter((row) => row.baseKey === 'workflows');
  const of = (key) => work.filter((row) => verdict(row, today) === key);
  const timed = work.filter((row) => verdict(row, today) !== 'unmeasured');
  const sum = (rows, fn) => rows.reduce((total, row) => total + fn(row), 0);
  const bills = latestBills(records);
  const spend = sum(bills.rows, (row) => num(row.fields.amount) ?? 0);
  const tied = sum(work, (row) => num(row.fields['ai-cost']) ?? 0);
  const busy = of('busy');
  const days = sum(busy, (row) => nowSplit(row).days);
  return {
    total: work.length, faster: of('faster').length, busy: busy.length, losing: of('losing').length, unmeasured: of('unmeasured').length,
    month: bills.month, spend, untied: Math.max(0, spend - tied),
    hours: round(sum(timed, (row) => payback(row).hours)), worth: sum(timed, (row) => payback(row).worth),
    // Across the busy work: the share of its days that nobody is working on it.
    busyWait: days ? sum(busy, (row) => nowSplit(row).waiting) / days : null,
    seats: sum(bills.rows, (row) => num(row.fields.seats) ?? 0), seatsUsed: sum(bills.rows, (row) => num(row.fields['seats-used']) ?? 0),
  };
}

/** The workflow a row belongs to: itself, or the one it links to. */
export function workOf(records, row) {
  if (row.baseKey === 'workflows') return row;
  return relationIds(row.fields.workflow).map((id) => records.find((item) => item.id === id)).find(Boolean) || null;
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
