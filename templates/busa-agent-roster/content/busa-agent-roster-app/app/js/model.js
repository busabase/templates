// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — the agent rules, attention, the roster totals — is computed here so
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


// ── The roster rules ──────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words, so what an agent
// writes and what this app shows can be checked against each other. The
// thresholds come from config.js so the two never disagree.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));
const RULES = { successFloor: appConfig.successFloor, reviewWindowDays: appConfig.reviewWindowDays, externalReviewWindowDays: appConfig.externalReviewWindowDays };

/** Running: active or on trial. Paused and retired agents raise nothing. */
export const isLive = (agent) => ['active', 'trial'].includes(agent.fields.status);

/** Under the success floor over the last seven days. No runs, no verdict. */
export const isFailing = (agent, rules = RULES) => isLive(agent) && num(agent.fields['success-rate']) != null && num(agent.fields['success-rate']) < rules.successFloor;

const daysInMonth = (iso) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 0)).getUTCDate();
/** Whether `spend-mtd` was counted in the month of `today`. */
export const isSpendCurrent = (agent, today) => {
  const counted = String(agent.fields['spend-as-of'] || '');
  return counted.slice(0, 7) === today.slice(0, 7) && counted <= today;
};
/**
 * This month's spend carried to month end at the rate up to `spend-as-of`.
 * Spend from another month, or with no date, says nothing about this one.
 */
export const spendPace = (agent, today) => {
  const spend = num(agent.fields['spend-mtd']);
  if (spend == null || !isSpendCurrent(agent, today)) return null;
  return Math.round((spend / Number(agent.fields['spend-as-of'].slice(8, 10))) * daysInMonth(today));
};
/** Heading past its monthly budget at this month's rate. */
export const isOverPace = (agent, today) => isLive(agent) && num(agent.fields['monthly-budget']) != null && (spendPace(agent, today) ?? 0) > num(agent.fields['monthly-budget']);

/** How often a person must review this agent: more often when it acts outside. */
export const reviewWindow = (agent, rules = RULES) => (agent.fields['access-level'] === 'acts-external' ? rules.externalReviewWindowDays : rules.reviewWindowDays);
export const daysSinceReview = (agent, today) => (agent.fields['last-review'] ? daysBetween(agent.fields['last-review'], today) : null);
/** Running, and not reviewed inside its window — or never. */
export const isReviewDue = (agent, today, rules = RULES) => {
  if (!isLive(agent)) return false;
  const since = daysSinceReview(agent, today);
  return since == null || since > reviewWindow(agent, rules);
};

export const isOpenIncident = (incident) => ['open', 'investigating'].includes(incident.fields.status);
/** A change nobody approved. */
export const isUnapproved = (change) => !String(change.fields['approved-by'] || '').trim();

const SEVERITY = { high: 0, medium: 1, low: 2 };
/**
 * What a person should look at, most serious first: open incidents (highest
 * severity first), failing agents (lowest success first), agents over their
 * budget pace, reviews due (longest first), changes nobody approved, then a
 * review left in draft. An agent is listed once, for its most serious reason.
 */
export function attentionItems(records, today, rules = RULES) {
  const items = [];
  for (const row of records) {
    if (row.baseKey === 'incidents' && isOpenIncident(row)) items.push({ record: row, reason: 'incident', rank: 0, order: SEVERITY[row.fields.severity] ?? 3 });
    if (row.baseKey === 'agents') {
      if (isFailing(row, rules)) items.push({ record: row, reason: 'failing', rank: 1, order: num(row.fields['success-rate']) });
      else if (isOverPace(row, today)) items.push({ record: row, reason: 'over-pace', rank: 2, order: -(spendPace(row, today) - num(row.fields['monthly-budget'])) });
      else if (isReviewDue(row, today, rules)) items.push({ record: row, reason: 'review-due', rank: 3, order: -(daysSinceReview(row, today) ?? 9999) });
    }
    if (row.baseKey === 'changes' && isUnapproved(row)) items.push({ record: row, reason: 'unapproved', rank: 4, order: 0 });
    if (row.baseKey === 'reviews' && row.fields.status === 'draft') items.push({ record: row, reason: 'draft', rank: 5, order: 0 });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

/** The window "recent" means: today and the `days - 1` days before it. */
export const recentSince = (today, days) => addDays(today, -(days - 1));

const STATUS_RANK = { active: 0, trial: 1, paused: 2, retired: 3 };
/** Problems first (failing, over pace, review due), then by status, then by spend. */
export const byConcern = (today, rules = RULES) => (a, b) => {
  const flag = (row) => (isFailing(row, rules) ? 0 : isOverPace(row, today) ? 1 : isReviewDue(row, today, rules) ? 2 : 3);
  return flag(a) - flag(b)
    || (STATUS_RANK[a.fields.status] ?? 4) - (STATUS_RANK[b.fields.status] ?? 4)
    || (num(b.fields['spend-mtd']) ?? 0) - (num(a.fields['spend-mtd']) ?? 0);
};

const sum = (rows, slug) => rows.reduce((total, row) => total + (num(row.fields[slug]) ?? 0), 0);

/** The numbers on the overview band. */
export function overviewMetrics(records, today, rules = RULES) {
  const agents = records.filter((row) => row.baseKey === 'agents');
  const live = agents.filter(isLive);
  const measured = live.filter((row) => num(row.fields['runs-7d']) && num(row.fields['success-rate']) != null);
  const runs = sum(measured, 'runs-7d');
  return {
    total: agents.length,
    live: live.length,
    spend: sum(live, 'spend-mtd'),
    budget: sum(live, 'monthly-budget'),
    // Set when some of that spend is from an earlier sync month: the latest such date.
    spendAsOf: live.filter((row) => !isSpendCurrent(row, today)).map((row) => row.fields['spend-as-of']).filter(Boolean).sort().at(-1) || null,
    pace: live.reduce((total, row) => total + (spendPace(row, today) ?? 0), 0),
    runs,
    // Success weighted by runs: a busy agent's failures count for more.
    successRate: runs ? Math.round((measured.reduce((total, row) => total + num(row.fields['runs-7d']) * num(row.fields['success-rate']), 0) / runs) * 10) / 10 : null,
    failing: live.filter((row) => isFailing(row, rules)).length,
    overPace: live.filter((row) => isOverPace(row, today)).length,
    reviewDue: live.filter((row) => isReviewDue(row, today, rules)).length,
    external: live.filter((row) => row.fields['access-level'] === 'acts-external').length,
    openIncidents: records.filter((row) => row.baseKey === 'incidents' && isOpenIncident(row)).length,
    unapproved: records.filter((row) => row.baseKey === 'changes' && isUnapproved(row)).length,
  };
}

/** The agent a row belongs to: itself, or the agent it links to. */
export function agentOf(records, row) {
  if (row.baseKey === 'agents') return row;
  return relationIds(row.fields.agent).map((id) => records.find((item) => item.id === id)).find(Boolean) || null;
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
