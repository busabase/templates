// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — what is open, overdue, still accessible, what to look at — is computed here so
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


// ── The hand-over rules ───────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words. The threshold
// comes from config.js so the two never disagree.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));
const has = (value) => value != null && String(value).trim() !== '';

export const isAccess = (item) => item.fields.kind === 'access';
/** Done: an account is done when access is closed; anything else when it is handed over and the receiver confirmed. */
export const isDone = (item) => (isAccess(item) ? has(item.fields['revoked-on']) : has(item.fields['handed-on']) && item.fields.confirmed === 'yes');
/** Handed over, but the receiver has not confirmed it. */
export const isUnconfirmed = (item) => !isAccess(item) && has(item.fields['handed-on']) && item.fields.confirmed !== 'yes';
/** Past its date and not handed over (for an account: not closed). */
export const isOverdue = (item, today) => !isDone(item) && !isUnconfirmed(item) && has(item.fields['due-on']) && item.fields['due-on'] < today;

export const leaverOf = (records, item) => relationIds(item.fields.leaver).map((id) => records.find((row) => row.id === id)).find(Boolean) || null;
export const itemsOf = (records, leaver) => linkedFrom(records, 'items', 'leaver', leaver.id);
export const checksOf = (records, leaver) => linkedFrom(records, 'checks', 'leaver', leaver.id);
export const isActive = (leaver) => leaver.fields.status !== 'closed';
/** Days from today to the last working day; negative once they have left. */
export const daysLeft = (leaver, today) => (has(leaver.fields['last-day']) ? daysBetween(today, leaver.fields['last-day']) : null);
export const hasLeft = (leaver, today) => has(leaver.fields['last-day']) && leaver.fields['last-day'] < today;

/** An account of someone who has already left that is still open. */
export const isOpenAfterLeaving = (records, item, today) => {
  const leaver = leaverOf(records, item);
  return isAccess(item) && !isDone(item) && Boolean(leaver) && hasLeft(leaver, today);
};
/** A customer nobody has been named to take. */
export const hasNoOwner = (item) => item.fields.kind === 'customer' && !isDone(item) && !has(item.fields.to);
/** Equipment or money still with the person on or after the last day. */
export const isNotReturned = (records, item, today) => {
  const leaver = leaverOf(records, item);
  return ['equipment', 'money'].includes(item.fields.kind) && !isDone(item) && Boolean(leaver) && has(leaver.fields['last-day']) && leaver.fields['last-day'] <= today;
};

/** The one reason an item is worth a look, most serious first; '' when it is not. */
export function itemReason(records, item, today) {
  if (isDone(item)) return '';
  const leaver = leaverOf(records, item);
  if (leaver && !isActive(leaver)) return '';
  if (isOpenAfterLeaving(records, item, today)) return 'access';
  if (hasNoOwner(item) && leaver && daysLeft(leaver, today) != null && daysLeft(leaver, today) <= appConfig.customerWarnDays) return 'customer';
  if (isNotReturned(records, item, today)) return 'returned';
  if (isOverdue(item, today)) return 'overdue';
  if (isUnconfirmed(item)) return 'unconfirmed';
  return '';
}

/** Done and open per leaver, and what is still open by kind. */
export function progressOf(records, leaver) {
  const items = itemsOf(records, leaver);
  const open = {};
  for (const item of items) if (!isDone(item)) open[item.fields.kind] = (open[item.fields.kind] || 0) + 1;
  return { total: items.length, done: items.filter(isDone).length, open };
}

const activeItems = (records) => records.filter((row) => row.baseKey === 'items' && !isDone(row) && isActive(leaverOf(records, row) || { fields: {} }));
/** Customers with nobody to take them, of people still handing over. */
export const noOwnerItems = (records) => activeItems(records).filter(hasNoOwner);
export const latestReview = (records) => records.filter((row) => row.baseKey === 'reviews').sort((a, b) => String(b.fields['week-end'] || '').localeCompare(String(a.fields['week-end'] || '')))[0] || null;

/** Already gone first (longest gone first), then the nearest last day. */
export const byLastDay = (today) => (a, b) => (daysLeft(a, today) ?? 999) - (daysLeft(b, today) ?? 999);

const RANK = { access: 0, problem: 1, customer: 2, returned: 3, overdue: 4, unconfirmed: 5 };
/**
 * What to look at: accounts still open after someone left, checks that found a
 * problem, customers with nobody close to the last day, equipment or money not
 * returned, overdue items, then items waiting for the receiver to confirm.
 */
export function attentionItems(records, today) {
  const items = [];
  for (const row of records) {
    if (row.baseKey === 'checks' && row.fields.result === 'problem') {
      const leaver = leaverOf(records, row);
      if (!leaver || isActive(leaver)) items.push({ record: row, reason: 'problem', order: String(row.fields.on || '') });
    }
    if (row.baseKey !== 'items') continue;
    const reason = itemReason(records, row, today);
    if (!reason) continue;
    const leaver = leaverOf(records, row);
    const order = reason === 'access' ? String(daysLeft(leaver, today)).padStart(6, '0')
      : reason === 'customer' ? String(1e10 - (num(row.fields.value) ?? 0)).padStart(12, '0')
        : String(row.fields['due-on'] || '9999');
    items.push({ record: row, reason, order });
  }
  return items.sort((a, b) => RANK[a.reason] - RANK[b.reason] || (a.reason === 'access' ? Number(a.order) - Number(b.order) : a.order.localeCompare(b.order)) || String(a.record.fields.what || '').localeCompare(String(b.record.fields.what || '')));
}

export function overviewMetrics(records, today) {
  const leavers = records.filter((row) => row.baseKey === 'leavers');
  const active = leavers.filter(isActive);
  const month = today.slice(0, 7);
  const open = activeItems(records);
  const noOwner = noOwnerItems(records);
  return {
    thisMonth: leavers.filter((row) => String(row.fields['last-day'] || '').startsWith(month)).length,
    later: leavers.filter((row) => String(row.fields['last-day'] || '') > `${month}-31`).length,
    active: active.length,
    closedThisMonth: leavers.filter((row) => !isActive(row) && String(row.fields['last-day'] || '').startsWith(month)).length,
    gone: active.filter((row) => hasLeft(row, today)).length,
    openItems: open.length,
    totalItems: records.filter((row) => row.baseKey === 'items' && isActive(leaverOf(records, row) || { fields: {} })).length,
    openAccess: open.filter((row) => isOpenAfterLeaving(records, row, today)).length,
    noOwner: noOwner.length,
    moneyAtRisk: noOwner.reduce((total, row) => total + (num(row.fields.value) ?? 0), 0),
    overdue: open.filter((row) => itemReason(records, row, today) === 'overdue').length,
    unconfirmed: open.filter(isUnconfirmed).length,
    problems: records.filter((row) => row.baseKey === 'checks' && row.fields.result === 'problem').length,
  };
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
