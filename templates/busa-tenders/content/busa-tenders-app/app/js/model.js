// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — days left, readiness, bonds, win rate, what to look at — is computed here so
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


// ── The tender rules ──────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words. The thresholds
// come from config.js so the two never disagree.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));

/** Not yet bid: somebody still has to decide or write. */
export const ACTIVE = ['found', 'deciding', 'preparing'];
/** Not yet decided by the buyer. */
export const IN_HAND = [...ACTIVE, 'submitted'];
export const isActive = (tender) => ACTIVE.includes(tender.fields.stage);
export const isInHand = (tender) => IN_HAND.includes(tender.fields.stage);

export const tenderOf = (records, row) => relationIds(row.fields.tender).map((id) => records.find((item) => item.id === id)).find(Boolean) || null;
export const sectionsOf = (records, tender) => linkedFrom(records, 'sections', 'tender', tender.id).sort((a, b) => String(a.fields['due-on'] || '').localeCompare(String(b.fields['due-on'] || '')));
export const requirementsOf = (records, tender) => linkedFrom(records, 'requirements', 'tender', tender.id);

/** Days from today to the bid deadline; negative once it has passed. */
export const daysLeft = (tender, today) => (tender.fields.deadline ? daysBetween(today, tender.fields.deadline) : null);

/** A requirement fails when we do not fully hold it, or it expires before the opening (or, without one, the deadline). */
export function requirementFails(records, requirement) {
  if (requirement.fields.have !== 'yes') return true;
  const tender = tenderOf(records, requirement);
  const until = tender?.fields['opening-on'] || tender?.fields.deadline;
  return Boolean(requirement.fields['expires-on'] && until && requirement.fields['expires-on'] < until);
}
export const isLate = (section, today) => section.fields.status !== 'done' && Boolean(section.fields['due-on']) && section.fields['due-on'] < today;

/** How far a bid is: sections done of all, requirements met of all. */
export function readiness(records, tender) {
  const sections = sectionsOf(records, tender), requirements = requirementsOf(records, tender);
  return {
    sections, requirements,
    done: sections.filter((row) => row.fields.status === 'done').length,
    met: requirements.filter((row) => !requirementFails(records, row)).length,
  };
}
/** Due within `riskDays`, still to be bid, and something is not finished or not met. */
export function isAtRisk(records, tender, today) {
  const left = daysLeft(tender, today);
  if (!isActive(tender) || left == null || left < 0 || left > appConfig.riskDays) return false;
  const ready = readiness(records, tender);
  return !ready.sections.length || ready.done < ready.sections.length || ready.met < ready.requirements.length;
}

/** Paid and not yet back. */
export const bondOut = (tender) => (num(tender.fields.bond) ?? 0) > 0 && Boolean(tender.fields['bond-paid-on']) && !tender.fields['bond-back-on'];
/** Lost or dropped, and the bond is still out `bondChaseDays` after the opening. */
export const bondOverdue = (tender, today) => bondOut(tender) && ['lost', 'dropped'].includes(tender.fields.stage)
  && Boolean(tender.fields['opening-on']) && daysBetween(tender.fields['opening-on'], today) > appConfig.bondChaseDays;

/** Results opened in the last `winRateDays`: by count and by our price. */
export function winRate(records, today) {
  const since = addDays(today, -appConfig.winRateDays);
  const decided = records.filter((row) => row.baseKey === 'tenders' && ['won', 'lost'].includes(row.fields.stage) && row.fields['opening-on'] && row.fields['opening-on'] >= since && row.fields['opening-on'] <= today);
  const won = decided.filter((row) => row.fields.stage === 'won');
  const price = (rows) => rows.reduce((total, row) => total + (num(row.fields['our-price']) ?? 0), 0);
  const reasons = {};
  for (const row of decided) if (row.fields.stage === 'lost') reasons[row.fields['lost-reason'] || 'other'] = (reasons[row.fields['lost-reason'] || 'other'] || 0) + 1;
  return { decided: decided.length, won: won.length, decidedMoney: price(decided), wonMoney: price(won), share: decided.length ? won.length / decided.length : null, moneyShare: price(decided) ? price(won) / price(decided) : null, reasons };
}

/** Tenders in hand by the next date that matters: the deadline, or the opening once bid. */
export const nextDate = (tender) => (tender.fields.stage === 'submitted' ? tender.fields['opening-on'] : tender.fields.deadline) || '9999';
export const inHand = (records) => records.filter((row) => row.baseKey === 'tenders' && isInHand(row)).sort((a, b) => nextDate(a).localeCompare(nextDate(b)));
export const latestReview = (records) => records.filter((row) => row.baseKey === 'reviews').sort((a, b) => String(b.fields['week-end'] || '').localeCompare(String(a.fields['week-end'] || '')))[0] || null;

/**
 * What to look at: bids at risk (nearest deadline first), sections past their
 * due date, requirements that fail on a tender still to be bid (nearest
 * deadline first), then bonds past the chase line (most money first).
 */
export function attentionItems(records, today) {
  const items = [];
  const deadlineOf = (row) => String(row.fields.deadline || '9999');
  for (const row of records) {
    if (row.baseKey === 'tenders') {
      if (isAtRisk(records, row, today)) items.push({ record: row, reason: 'risk', rank: 0, order: deadlineOf(row) });
      if (bondOverdue(row, today)) items.push({ record: row, reason: 'bond', rank: 3, order: String(1e12 - (num(row.fields.bond) ?? 0)).padStart(13, '0') });
    }
    const tender = ['sections', 'requirements'].includes(row.baseKey) ? tenderOf(records, row) : null;
    if (!tender || !isActive(tender)) continue;
    if (row.baseKey === 'sections' && isLate(row, today)) items.push({ record: row, reason: 'late', rank: 1, order: String(row.fields['due-on']) });
    if (row.baseKey === 'requirements' && requirementFails(records, row)) items.push({ record: row, reason: 'requirement', rank: 2, order: deadlineOf(tender) + (row.fields.requirement || '') });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order.localeCompare(b.order));
}

export function overviewMetrics(records, today) {
  const tenders = records.filter((row) => row.baseKey === 'tenders');
  const hand = inHand(records), active = tenders.filter(isActive);
  const out = tenders.filter(bondOut), overdue = tenders.filter((row) => bondOverdue(row, today));
  const money = (rows, slug) => rows.reduce((total, row) => total + (num(row.fields[slug]) ?? 0), 0);
  const next = active.filter((row) => (daysLeft(row, today) ?? -1) >= 0).sort((a, b) => a.fields.deadline.localeCompare(b.fields.deadline))[0] || null;
  return {
    inHand: hand.length, budget: money(hand, 'budget'),
    preparing: tenders.filter((row) => row.fields.stage === 'preparing').length,
    deciding: tenders.filter((row) => ['found', 'deciding'].includes(row.fields.stage)).length,
    dueSoon: active.filter((row) => { const left = daysLeft(row, today); return left != null && left >= 0 && left <= appConfig.riskDays; }).length,
    atRisk: active.filter((row) => isAtRisk(records, row, today)).length,
    next, nextMissing: next ? (() => { const ready = readiness(records, next); return ready.sections.length - ready.done; })() : 0,
    nextSections: next ? sectionsOf(records, next).length : 0,
    nextReview: next ? sectionsOf(records, next).filter((row) => row.fields.status === 'review').length : 0,
    bondsOut: money(out, 'bond'), bondsOverdue: money(overdue, 'bond'), overdueCount: overdue.length,
    rate: winRate(records, today),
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
