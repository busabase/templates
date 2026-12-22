// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — what is owed, how late, which promises broke, what to look at — is computed here so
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


// ── The receivables rules ─────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words. The thresholds
// come from config.js so the two never disagree.

export const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));
const CLOSED = new Set(['paid', 'written-off']);

/** Money still to come on an invoice: amount less paid, nothing once paid or written off. */
export const openAmount = (invoice) => (CLOSED.has(invoice.fields.status) ? 0 : Math.max(0, (num(invoice.fields.amount) ?? 0) - (num(invoice.fields.paid) ?? 0)));
/** Days past the due date, 0 while not yet due or nothing is left to pay. */
export const daysLate = (invoice, today) => (openAmount(invoice) > 0 && invoice.fields['due-on'] && invoice.fields['due-on'] < today ? daysBetween(invoice.fields['due-on'], today) : 0);

export const BUCKETS = ['current', 'd30', 'd60', 'd90', 'over90'];
/** not yet due · 1–30 · 31–60 · 61–90 · over 90 days late */
export function bucketOf(invoice, today) {
  const late = daysLate(invoice, today);
  if (!late) return 'current';
  const [first, second, third] = appConfig.buckets;
  return late <= first ? 'd30' : late <= second ? 'd60' : late <= third ? 'd90' : 'over90';
}
/** A promise on the invoice whose day has passed with money still owed. */
export const isBrokenPromise = (invoice, today) => Boolean(invoice.fields['promised-on']) && invoice.fields['promised-on'] < today && openAmount(invoice) > 0;
export const isDisputed = (invoice) => invoice.fields.status === 'disputed' && openAmount(invoice) > 0;

const customerOf = (records, row) => records.find((item) => item.baseKey === 'customers' && relationIds(row.fields.customer).includes(item.id)) || null;
export const invoicesOf = (records, customer) => linkedFrom(records, 'invoices', 'customer', customer.id);
export const chasesOf = (records, customer) => linkedFrom(records, 'chases', 'customer', customer.id).sort((a, b) => String(b.fields.on || '').localeCompare(String(a.fields.on || '')));
export { customerOf };

/** What a customer owes, worked out from its invoices — the same three numbers the agent keeps on the row. */
export function standing(records, customer, today) {
  const open = invoicesOf(records, customer).filter((row) => openAmount(row) > 0);
  const late = open.filter((row) => daysLate(row, today) > 0);
  const owed = open.reduce((total, row) => total + openAmount(row), 0);
  const limit = num(customer.fields['credit-limit']);
  const promises = chasesOf(records, customer);
  return {
    owed,
    overdue: late.reduce((total, row) => total + openAmount(row), 0),
    oldest: Math.max(0, ...open.map((row) => daysLate(row, today))),
    overLimit: limit != null && owed > limit,
    broken: promises.filter((row) => ['broken', 'partly'].includes(row.fields.kept)).length,
    buckets: Object.fromEntries(BUCKETS.map((key) => [key, open.filter((row) => bucketOf(row, today) === key).reduce((total, row) => total + openAmount(row), 0)])),
    promise: promises.find((row) => row.fields['promised-on']) || null,
  };
}
/** Over 90 days late, or two promises not kept. */
export const isBadDebtWatch = (info) => info.oldest > appConfig.buckets.at(-1) || info.broken >= appConfig.brokenPromises;
/** Worth deciding whether to keep shipping: more than 60 days late or over the limit, and still shipped to. People decide. */
export const suggestStop = (customer, info) => customer.fields['credit-status'] !== 'stop' && (info.oldest > appConfig.stopAfter || info.overLimit);

const REASONS = ['baddebt', 'broken', 'stop', 'limit', 'disputed'];
/**
 * What to look at: possible bad debts, promises not kept, customers to decide
 * on shipping, customers over their limit, then disputes; each by money.
 * A customer appears once, for its most serious reason.
 */
export function attentionItems(records, today) {
  const items = [];
  for (const row of records) {
    if (row.baseKey === 'customers') {
      const info = standing(records, row, today);
      const reason = isBadDebtWatch(info) ? 'baddebt' : suggestStop(row, info) ? 'stop' : info.overLimit ? 'limit' : '';
      if (reason) items.push({ record: row, reason, money: info.overdue || info.owed });
    }
    if (row.baseKey === 'invoices') {
      if (isBrokenPromise(row, today)) items.push({ record: row, reason: 'broken', money: openAmount(row) });
      else if (isDisputed(row)) items.push({ record: row, reason: 'disputed', money: openAmount(row) });
    }
  }
  return items.sort((a, b) => REASONS.indexOf(a.reason) - REASONS.indexOf(b.reason) || b.money - a.money || ctxTitle(a.record).localeCompare(ctxTitle(b.record)));
}
const ctxTitle = (row) => String(row.fields.name || row.fields.title || '');

/** Customers with money past terms, most first. */
export const lateCustomers = (records, today) => records.filter((row) => row.baseKey === 'customers')
  .map((row) => ({ record: row, info: standing(records, row, today) }))
  .filter((item) => item.info.overdue > 0)
  .sort((a, b) => b.info.overdue - a.info.overdue || ctxTitle(a.record).localeCompare(ctxTitle(b.record)));

export function overviewMetrics(records, today) {
  const invoices = records.filter((row) => row.baseKey === 'invoices' && openAmount(row) > 0);
  const buckets = Object.fromEntries(BUCKETS.map((key) => {
    const rows = invoices.filter((row) => bucketOf(row, today) === key);
    return [key, { money: rows.reduce((total, row) => total + openAmount(row), 0), count: rows.length }];
  }));
  const owed = invoices.reduce((total, row) => total + openAmount(row), 0);
  return {
    customers: records.filter((row) => row.baseKey === 'customers').length, invoices: invoices.length,
    owed, overdue: owed - buckets.current.money, over90: buckets.over90.money, buckets,
    broken: invoices.filter((row) => isBrokenPromise(row, today)).length,
    drafts: records.filter((row) => row.baseKey === 'chases' && row.fields.status === 'draft').length,
  };
}
export const latestReview = (records) => records.filter((row) => row.baseKey === 'reviews').sort((a, b) => String(b.fields.day || '').localeCompare(String(a.fields.day || '')))[0] || null;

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
