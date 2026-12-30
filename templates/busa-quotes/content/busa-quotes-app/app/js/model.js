// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — discount, margin, whose approval a price needs, what to look at — is computed here so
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


// ── The quoting rules ─────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words. The thresholds
// come from config.js so the two never disagree.

export const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));
const round1 = (value) => Math.round(value * 10) / 10;
export const LEVELS = ['salesperson', 'sales-head', 'owner'];
export const STAGES = ['draft', 'waiting', 'approved', 'sent'];
/** Not yet won or lost. */
export const isOpen = (quote) => STAGES.includes(quote.fields.status);

const first = (records, baseKey, value) => records.find((item) => item.baseKey === baseKey && relationIds(value).includes(item.id)) || null;
export const quoteOf = (records, line) => first(records, 'quotes', line.fields.quote);
export const productOf = (records, line) => first(records, 'products', line.fields.product);
export const linesOf = (records, quote) => linkedFrom(records, 'lines', 'quote', quote.id);

/** Quoted price under the product's floor price. Selling at the floor itself is allowed. */
export const isBelowFloor = (records, line) => {
  const floor = num(productOf(records, line)?.fields['floor-price']);
  return floor != null && num(line.fields.price) != null && num(line.fields.price) < floor;
};
/** What is left of a price after cost, in % of the price. */
export const marginOf = (price, cost) => (price > 0 ? round1((1 - cost / price) * 100) : null);
export const underList = (price, list) => (list > 0 ? round1((1 - price / list) * 100) : null);

/** A quote added up from its lines: the same numbers the agent keeps on the row. */
export function sums(records, quote) {
  const lines = linesOf(records, quote);
  const add = (pick) => lines.reduce((total, line) => total + (num(line.fields.qty) ?? 0) * (pick(line) ?? 0), 0);
  const total = add((line) => num(line.fields.price)), cost = add((line) => num(line.fields['unit-cost'])), list = add((line) => num(line.fields['list-price']));
  const costNow = add((line) => num(productOf(records, line)?.fields['unit-cost']) ?? num(line.fields['unit-cost']));
  return { total, cost, discount: underList(total, list), margin: marginOf(total, cost), marginNow: marginOf(total, costNow), costNow, belowFloor: lines.filter((line) => isBelowFloor(records, line)).length };
}

/**
 * Whose approval a price needs. The salesperson decides alone up to the first
 * pair of limits with no line below floor; the sales head up to the second;
 * past either one it is the owner's.
 */
export function levelFor({ discount, margin, belowFloor }) {
  const { salesperson, 'sales-head': head } = appConfig.approval;
  if (discount <= salesperson.discount && margin >= salesperson.margin && !belowFloor) return 'salesperson';
  return discount <= head.discount && margin >= head.margin ? 'sales-head' : 'owner';
}
/** The level for a quote as it stands on its own row. */
export const levelOf = (quote) => levelFor({ discount: num(quote.fields.discount) ?? 0, margin: num(quote.fields.margin) ?? 0, belowFloor: num(quote.fields['below-floor']) ?? 0 });

/** With the customer, or cleared to go, though it needed somebody's approval and nobody is named. */
export const isUnapproved = (quote) => ['approved', 'sent', 'won'].includes(quote.fields.status) && levelOf(quote) !== 'salesperson' && !quote.fields['decided-by'];
/** Open and past its last valid day; the last day itself still counts. */
export const isExpired = (quote, today) => isOpen(quote) && Boolean(quote.fields['valid-until']) && quote.fields['valid-until'] < today;
/** Open, and a product on it costs more now than on the day it was quoted. */
export const isCostUp = (records, quote) => isOpen(quote) && linesOf(records, quote).some((line) => (num(productOf(records, line)?.fields['unit-cost']) ?? 0) > (num(line.fields['unit-cost']) ?? Infinity));

/** The latest price the same customer actually bought this product at, before this quote. */
export function lastPrice(records, line) {
  const quote = quoteOf(records, line), product = relationIds(line.fields.product)[0];
  if (!quote) return null;
  const earlier = records.filter((row) => row.baseKey === 'lines' && row.id !== line.id && relationIds(row.fields.product)[0] === product)
    .map((row) => ({ line: row, quote: quoteOf(records, row) }))
    .filter((item) => item.quote && item.quote.id !== quote.id && item.quote.fields.status === 'won' && item.quote.fields.customer === quote.fields.customer && item.quote.fields['quoted-on'] < quote.fields['quoted-on'])
    .sort((a, b) => b.quote.fields['quoted-on'].localeCompare(a.quote.fields['quoted-on']))[0];
  return earlier ? { price: num(earlier.line.fields.price), on: earlier.quote.fields['quoted-on'], quote: earlier.quote } : null;
}

const REASONS = ['unapproved', 'waiting', 'costup', 'expired'];
const titleOf = (row) => String(row.fields.title || row.fields.name || '');
const total = (quote) => num(quote.fields.total) ?? 0;
/**
 * What to look at: prices sent without the approval they needed, then quotes
 * waiting for a decision, then quotes whose cost went up, then quotes past
 * their date; each by money. A quote appears once, for its most serious reason.
 */
export function attentionItems(records, today) {
  return records.filter((row) => row.baseKey === 'quotes' && isOpen(row))
    .map((row) => ({ record: row, money: total(row), reason: isUnapproved(row) ? 'unapproved' : row.fields.status === 'waiting' ? 'waiting' : isCostUp(records, row) ? 'costup' : isExpired(row, today) ? 'expired' : '' }))
    .filter((item) => item.reason)
    .sort((a, b) => REASONS.indexOf(a.reason) - REASONS.indexOf(b.reason) || b.money - a.money || titleOf(a.record).localeCompare(titleOf(b.record)));
}

/** Open quotes of one stage, thinnest margin first. */
export const stageQuotes = (records, stage) => records.filter((row) => row.baseKey === 'quotes' && row.fields.status === stage)
  .sort((a, b) => (num(a.fields.margin) ?? 0) - (num(b.fields.margin) ?? 0) || total(b) - total(a));

export function overviewMetrics(records) {
  const open = records.filter((row) => row.baseKey === 'quotes' && isOpen(row));
  const sum = (rows, slug = 'total') => rows.reduce((value, row) => value + (num(row.fields[slug]) ?? 0), 0);
  const group = (rows) => ({ count: rows.length, money: sum(rows) });
  return {
    open: open.length, money: sum(open), margin: open.length ? marginOf(sum(open), sum(open, 'cost')) : null,
    waiting: group(open.filter((row) => row.fields.status === 'waiting')),
    belowFloor: group(open.filter((row) => (num(row.fields['below-floor']) ?? 0) > 0)),
    unapproved: group(open.filter(isUnapproved)),
    costUp: group(open.filter((row) => isCostUp(records, row))),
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
