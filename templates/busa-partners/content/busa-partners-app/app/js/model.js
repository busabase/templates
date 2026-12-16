// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — commission, tiers, attention, the program totals — is computed here so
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


// ── The program rules ─────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words, so what an agent
// writes and what this app shows can be checked against each other. The
// thresholds come from config.js so the two never disagree.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));

/** Commission on a won deal: first-year value times the partner's rate, rounded to the dollar. */
export const commissionFor = (value, ratePct) => Math.round((Number(value) || 0) * (Number(ratePct) || 0) / 100);

const windowStart = (today, days = appConfig.revenueWindowDays) => addDays(today, -(days - 1));
const referralsOf = (records, partner) => records.filter((row) => row.baseKey === 'referrals' && relationIds(row.fields.partner).includes(partner.id));

/** Won revenue from a partner's referrals closed inside the window. */
export const wonRevenue = (records, partner, today) => {
  const since = windowStart(today);
  return referralsOf(records, partner)
    .filter((row) => row.fields.stage === 'won' && row.fields['closed-on'] && row.fields['closed-on'] >= since && row.fields['closed-on'] <= today)
    .reduce((total, row) => total + (num(row.fields['deal-value']) ?? 0), 0);
};
/** Commission not yet paid: owed or approved. */
export const isUnpaid = (referral) => referral.fields.stage === 'won' && ['owed', 'approved'].includes(referral.fields['commission-status']);
export const owedTo = (records, partner) => referralsOf(records, partner).filter(isUnpaid).reduce((total, row) => total + (num(row.fields.commission) ?? 0), 0);
/** The latest day a partner referred anyone; null when never. */
export const lastReferral = (records, partner) => referralsOf(records, partner).map((row) => row.fields['referred-on']).filter(Boolean).sort().at(-1) || null;

/** The tier a partner's revenue over the window earns. */
export function expectedTier(revenue, thresholds = appConfig.tierThresholds) {
  if (revenue >= thresholds.gold) return 'gold';
  if (revenue >= thresholds.silver) return 'silver';
  return 'registered';
}
const TIER_RANK = { registered: 0, silver: 1, gold: 2 };
/** Up, down, or null when the tier fits. Only active partners are reviewed. */
export const tierChange = (partner) => {
  if (partner.fields.status !== 'active') return null;
  const due = expectedTier(num(partner.fields['revenue-90d']) ?? 0);
  const now = partner.fields.tier || 'registered';
  if (due === now) return null;
  return TIER_RANK[due] > TIER_RANK[now] ? 'up' : 'down';
};

/** Commission still owed more than the payout term after the deal closed. */
export const isLatePayout = (referral, today, days = appConfig.payoutTermDays) => referral.fields.stage === 'won' && referral.fields['commission-status'] === 'owed' && Boolean(referral.fields['closed-on']) && daysBetween(referral.fields['closed-on'], today) > days;
/** An active partner with no referral inside the dormant window. */
export const isDormant = (partner, today, days = appConfig.dormantDays) => partner.fields.status === 'active' && (!partner.fields['last-referral'] || daysBetween(partner.fields['last-referral'], today) > days);
/** Onboarding longer than the window without a single referral. */
export const isStuck = (partner, today, days = appConfig.onboardingDays) => partner.fields.status === 'onboarding' && !partner.fields['last-referral'] && Boolean(partner.fields['joined-on']) && daysBetween(partner.fields['joined-on'], today) > days;

/**
 * What a person should look at, most urgent first: commission paid late
 * (oldest first) — unpaid partners stop referring — then tier changes due
 * (promotions before demotions, by revenue), dormant partners (longest quiet
 * first), partners stuck in onboarding, then a review in draft. A partner is
 * listed once, for its most urgent reason.
 */
export function attentionItems(records, today) {
  const items = [];
  for (const row of records) {
    if (row.baseKey === 'referrals' && isLatePayout(row, today)) items.push({ record: row, reason: 'late-payout', rank: 0, order: -daysBetween(row.fields['closed-on'], today) });
    if (row.baseKey === 'partners') {
      const change = tierChange(row);
      if (isDormant(row, today)) items.push({ record: row, reason: 'dormant', rank: 2, order: -(row.fields['last-referral'] ? daysBetween(row.fields['last-referral'], today) : 9999) });
      else if (change) items.push({ record: row, reason: change === 'up' ? 'tier-up' : 'tier-down', rank: 1, order: (change === 'up' ? 0 : 1e9) - (num(row.fields['revenue-90d']) ?? 0) });
      else if (isStuck(row, today)) items.push({ record: row, reason: 'stuck', rank: 3, order: -daysBetween(row.fields['joined-on'], today) });
    }
    if (row.baseKey === 'reviews' && row.fields.status === 'draft') items.push({ record: row, reason: 'draft', rank: 4, order: 0 });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

/** The window "recent" means: today and the `days - 1` days before it. */
export const recentSince = (today, days) => addDays(today, -(days - 1));

const STATUS_RANK = { active: 0, onboarding: 1, paused: 2, ended: 3 };
/** Active partners first, the most revenue first. */
export const byRevenue = (a, b) => (STATUS_RANK[a.fields.status] ?? 4) - (STATUS_RANK[b.fields.status] ?? 4)
  || (num(b.fields['revenue-90d']) ?? 0) - (num(a.fields['revenue-90d']) ?? 0);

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
  const partners = records.filter((row) => row.baseKey === 'partners');
  const referrals = records.filter((row) => row.baseKey === 'referrals');
  const sum = (rows, fn) => rows.reduce((total, row) => total + fn(row), 0);
  const late = referrals.filter((row) => isLatePayout(row, today));
  const loaded = {
    total: partners.length,
    active: partners.filter((row) => row.fields.status === 'active').length,
    dormant: partners.filter((row) => isDormant(row, today)).length,
    revenue: sum(partners, (row) => num(row.fields['revenue-90d']) ?? 0),
    // Pipeline: open referrals' first-year value.
    pipeline: sum(referrals.filter((row) => ['lead', 'qualified'].includes(row.fields.stage)), (row) => num(row.fields['deal-value']) ?? 0),
    openReferrals: referrals.filter((row) => ['lead', 'qualified'].includes(row.fields.stage)).length,
    owed: sum(partners, (row) => num(row.fields['commission-owed']) ?? 0),
    late: late.length,
    lateAmount: sum(late, (row) => num(row.fields.commission) ?? 0),
    tierChanges: partners.filter((row) => !isDormant(row, today) && tierChange(row)).length,
  };
  // Past the first page, what depends only on a status or stage comes from the server. Who is
  // dormant and which payouts were late depend on each row's dates, so those stay on the loaded rows.
  const metrics = { ...loaded };
  if (tables.partners) {
    const whole = wholeTable(tables.partners);
    Object.assign(metrics, { total: whole.count(), active: whole.count('active'), revenue: whole.sum('revenue-90d'), owed: whole.sum('commission-owed') });
  }
  if (tables.referrals) {
    const whole = wholeTable(tables.referrals);
    Object.assign(metrics, { pipeline: whole.sum('deal-value', 'lead', 'qualified'), openReferrals: whole.count('lead', 'qualified') });
  }
  return metrics;
}

/** The partner a row belongs to: itself, or the partner it links to. */
export function partnerOf(records, row) {
  if (row.baseKey === 'partners') return row;
  return relationIds(row.fields.partner).map((id) => records.find((item) => item.id === id)).find(Boolean) || null;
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
