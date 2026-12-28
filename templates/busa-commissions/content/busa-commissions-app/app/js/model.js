// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — each line's commission, statement totals, splits, what to look at — is computed here so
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


// ── The commission rules ─────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words. The settlement day
// and the held limit come from config.js so the two never disagree.

export const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));
const cents = (value) => Math.round(value * 100) / 100;
const sum = (rows, of) => cents(rows.reduce((total, row) => total + of(row), 0));

/** The money on a line that counts for this salesperson: money × share. */
export const sharedMoney = (entry) => ((num(entry.fields.money) ?? 0) * (num(entry.fields.share) ?? 100)) / 100;
/** How much of `money` lies above the rule's monthly threshold, given what came `before` it that month. */
export function aboveThreshold(plan, before, money) {
  const threshold = num(plan.fields.threshold);
  return threshold == null ? 0 : Math.max(0, before + money - Math.max(threshold, before));
}
/** money × share × rate; only the part above the threshold is at the higher rate; returned goods are negative money; null without a rule. */
export function commissionOf(entry, plan) {
  const rate = num(entry.fields.rate);
  if (!plan || rate == null) return null;
  const money = sharedMoney(entry), above = num(entry.fields.above) ?? 0;
  return cents(((money - above) * rate + above * (num(plan.fields['higher-rate']) ?? rate)) / 100);
}

const byId = (records, baseKey, value) => records.find((row) => row.baseKey === baseKey && relationIds(value).includes(row.id)) || null;
export const planOf = (records, entry) => byId(records, 'plans', entry.fields.plan);
export const statementOf = (records, entry) => byId(records, 'statements', entry.fields.statement);
export const entriesOf = (records, statement) => linkedFrom(records, 'entries', 'statement', statement.id).sort((a, b) => String(a.fields.on || '').localeCompare(String(b.fields.on || '')));
const amountOf = (entry) => Math.abs(num(entry.fields.commission) ?? 0);

/** Money already in this month under the same rule when this line's money arrived: what decides which part is above the threshold. */
export function collectedBefore(records, entry) {
  const statement = statementOf(records, entry), plan = planOf(records, entry);
  if (!statement || !plan) return 0;
  const lines = entriesOf(records, statement).filter((row) => row.fields.state !== 'held' && planOf(records, row)?.id === plan.id && sharedMoney(row) > 0);
  const at = lines.findIndex((row) => row.id === entry.id);
  return sum(lines.slice(0, Math.max(0, at)), sharedMoney);
}

/**
 * A statement is the sum of its lines: earned less taken back is to pay.
 * Lines not settled are in none of these; their amount is what is at stake,
 * so a questioned return counts by its size. Held is on top, not paid yet.
 */
export function statementTotals(records, statement) {
  const lines = entriesOf(records, statement);
  const of = (state) => sum(lines.filter((row) => stateOf(records, row) === state), amountOf);
  const earned = of('payable'), back = of('clawback');
  return { earned, back, toPay: cents(earned - back), unsettled: of('unsettled'), held: of('held') };
}

/** The oldest month with a statement not paid yet; the newest month when all are paid. */
export function settlingMonth(records) {
  const rows = records.filter((row) => row.baseKey === 'statements' && row.fields.month);
  const open = rows.filter((row) => row.fields.status !== 'paid').map((row) => row.fields.month).sort();
  return open[0] || rows.map((row) => row.fields.month).sort().at(-1) || null;
}
export const statementsIn = (records, month) => records.filter((row) => row.baseKey === 'statements' && row.fields.month === month)
  .sort((a, b) => statementTotals(records, b).toPay - statementTotals(records, a).toPay || ctxTitle(a).localeCompare(ctxTitle(b)));
/** The day of the next month by which a month's statements should be confirmed. */
export function confirmDay(month) {
  const [year, at] = month.split('-').map(Number);
  return isoDay(Date.UTC(year, at, appConfig.confirmBy));
}
const CONFIRMED = new Set(['confirmed', 'paid']);
export const isConfirmed = (statement) => CONFIRMED.has(statement.fields.status);
/** Days past the settlement day without being confirmed. */
export const daysUnconfirmed = (statement, today) => (!isConfirmed(statement) && statement.fields.month && confirmDay(statement.fields.month) < today ? daysBetween(confirmDay(statement.fields.month), today) : 0);

export const isQuestioned = (entry) => Boolean(entry.fields.question) && !entry.fields.answer;
export const hasNoRule = (entry) => !relationIds(entry.fields.plan).length;
/** Days a held line has waited since delivery. */
export const heldFor = (entry, today) => (entry.fields.state === 'held' && entry.fields.on ? daysBetween(entry.fields.on, today) : 0);
export const isHeldLong = (entry, today) => heldFor(entry, today) > appConfig.heldDays;

/** Lines that share one payment of one order: their shares have to make 100%. */
export const splitOf = (records, entry) => records.filter((row) => row.baseKey === 'entries' && row.fields.order && row.fields.order === entry.fields.order && row.fields.on === entry.fields.on && (sharedMoney(row) < 0) === (sharedMoney(entry) < 0));
export const splitTotal = (records, entry) => sum(splitOf(records, entry), (row) => num(row.fields.share) ?? 100);
export const isSplitWrong = (records, entry) => splitTotal(records, entry) !== 100;
/** An open question, no rule or a wrong split means not settled, whatever the row says: it is never paid by accident. */
export const stateOf = (records, entry) => (isQuestioned(entry) || hasNoRule(entry) || isSplitWrong(records, entry) ? 'unsettled' : entry.fields.state);

export const reasonOf = (records, entry, today) => (isQuestioned(entry) ? 'question' : hasNoRule(entry) ? 'norule' : isSplitWrong(records, entry) ? 'split' : isHeldLong(entry, today) ? 'held' : '');
const REASONS = ['question', 'norule', 'split', 'late', 'held'];
/**
 * What to look at: questions with no answer, orders no rule covers, shares that
 * do not make 100%, statements not confirmed by the settlement day, then
 * commission held too long; each by money. A shared order appears once.
 */
export function attentionItems(records, today) {
  const items = [], splits = new Set();
  for (const row of records.filter((item) => item.baseKey === 'entries')) {
    const reason = reasonOf(records, row, today);
    if (!reason) continue;
    if (reason === 'split') { if (splits.has(row.fields.order)) continue; splits.add(row.fields.order); }
    items.push({ record: row, reason, money: reason === 'norule' || reason === 'split' ? num(row.fields.money) ?? 0 : amountOf(row) });
  }
  for (const row of records.filter((item) => item.baseKey === 'statements')) {
    if (daysUnconfirmed(row, today)) items.push({ record: row, reason: 'late', money: statementTotals(records, row).toPay });
  }
  return items.sort((a, b) => REASONS.indexOf(a.reason) - REASONS.indexOf(b.reason) || b.money - a.money || ctxTitle(a.record).localeCompare(ctxTitle(b.record)));
}
const ctxTitle = (row) => String(row.fields.name || row.fields.title || '');

export function overviewMetrics(records, today = appConfig.asOf) {
  const month = settlingMonth(records);
  const rows = month ? statementsIn(records, month) : [];
  const totals = rows.map((row) => statementTotals(records, row));
  const later = records.filter((row) => row.baseKey === 'statements' && month && row.fields.month > month);
  return {
    month, statements: rows.length, confirmed: rows.filter(isConfirmed).length, late: Math.max(0, ...rows.map((row) => daysUnconfirmed(row, today))),
    earned: sum(totals, (item) => item.earned), back: sum(totals, (item) => item.back), toPay: sum(totals, (item) => item.toPay), unsettled: sum(totals, (item) => item.unsettled), held: sum(totals, (item) => item.held),
    running: sum(later.map((row) => statementTotals(records, row)), (item) => item.toPay), runningMonths: [...new Set(later.map((row) => row.fields.month))].sort(),
  };
}
export const latestReview = (records) => records.filter((row) => row.baseKey === 'reviews').sort((a, b) => String(b.fields.month || '').localeCompare(String(a.fields.month || '')))[0] || null;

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
