// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — the result of each test, attention, the board totals — is computed here so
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


// ── The experiment rules ──────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words, so what an agent
// writes and what this app shows can be checked against each other. The
// thresholds come from config.js so the two never disagree.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));

/** ICE: the average of impact, confidence and ease (each 1–10), to one decimal. */
export const iceScore = (experiment) => {
  const parts = ['impact', 'confidence', 'ease'].map((slug) => num(experiment.fields[slug]));
  if (parts.some((value) => value == null)) return null;
  return Math.round(((parts[0] + parts[1] + parts[2]) / 3) * 10) / 10;
};

// The standard normal CDF, by the Abramowitz–Stegun approximation (error < 1e-7).
const erf = (x) => {
  const sign = x < 0 ? -1 : 1;
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return sign * y;
};
const normalCdf = (z) => 0.5 * (1 + erf(z / Math.SQRT2));

/**
 * The result of a two-arm test on one conversion metric: each arm's rate, the
 * relative lift of the variant, and a two-sided p-value from the pooled
 * two-proportion z-test. Null until both arms have users.
 */
export function testResult(experiment, alpha = appConfig.significance) {
  const f = experiment.fields;
  const n1 = num(f['control-visitors']), c1 = num(f['control-conversions']);
  const n2 = num(f['variant-visitors']), c2 = num(f['variant-conversions']);
  if (!n1 || !n2 || c1 == null || c2 == null) return null;
  const p1 = c1 / n1, p2 = c2 / n2;
  const pooled = (c1 + c2) / (n1 + n2);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
  const z = se ? (p2 - p1) / se : 0;
  const p = 2 * (1 - normalCdf(Math.abs(z)));
  return {
    controlRate: p1, variantRate: p2,
    lift: p1 ? (p2 - p1) / p1 : null,
    z, p, significant: p < alpha,
  };
}

/** Won, lost or flat: a significant lift up, a significant drop, or neither. */
export function outcomeOf(experiment) {
  const result = testResult(experiment);
  if (!result) return null;
  if (!result.significant) return 'flat';
  return result.lift > 0 ? 'won' : 'lost';
}

/** Both arms have reached the users the test needs. */
export const sampleReached = (experiment) => {
  const target = num(experiment.fields['sample-target']);
  return Boolean(target) && (num(experiment.fields['control-visitors']) ?? 0) >= target && (num(experiment.fields['variant-visitors']) ?? 0) >= target;
};
/** The smaller arm as a share of the target, 0–1. */
export const sampleProgress = (experiment) => {
  const target = num(experiment.fields['sample-target']);
  if (!target) return null;
  return Math.min(1, Math.min(num(experiment.fields['control-visitors']) ?? 0, num(experiment.fields['variant-visitors']) ?? 0) / target);
};

const isRunning = (experiment) => experiment.fields.stage === 'running';
/** Running and both arms reached their sample: a person should call it. */
export const isReady = (experiment) => isRunning(experiment) && sampleReached(experiment);
/** Running past its planned end without reaching its sample. */
export const isOverrun = (experiment, today) => isRunning(experiment) && !sampleReached(experiment) && Boolean(experiment.fields['end-date']) && experiment.fields['end-date'] < today;
/** In analysis for longer than the stall window after its planned end. */
export const isStalled = (experiment, today, days = appConfig.stallDays) => experiment.fields.stage === 'analyzing' && Boolean(experiment.fields['end-date']) && addDays(experiment.fields['end-date'], days) < today;

/**
 * What the rule proposes; a person decides. Before the sample is reached: wait.
 * Significant up: ship. Significant down: kill. Not significant at full sample:
 * iterate if the lift is positive, kill if it is not.
 */
export function proposal(experiment) {
  if (isRunning(experiment) && !sampleReached(experiment)) return 'wait';
  const result = testResult(experiment);
  if (!result) return null;
  if (result.significant) return result.lift > 0 ? 'ship' : 'kill';
  return result.lift > 0 ? 'iterate' : 'kill';
}

/** The learnings that point at an experiment. */
const learningsOf = (records, experiment) => records.filter((row) => row.baseKey === 'learnings' && relationIds(row.fields.experiment).includes(experiment.id));
/** Decided, and nothing learned was written down. */
export const missingLearning = (records, experiment) => experiment.fields.stage === 'decided' && learningsOf(records, experiment).length === 0;

/**
 * What a person should look at, most pressing first: experiments ready to call
 * (smallest p first), running past their planned end (longest first), stalled
 * analyses, decided experiments with no learning, then a review in draft.
 */
export function attentionItems(records, today) {
  const items = [];
  for (const row of records) {
    if (row.baseKey === 'experiments') {
      if (isReady(row)) items.push({ record: row, reason: 'ready', rank: 0, order: testResult(row)?.p ?? 1 });
      else if (isOverrun(row, today)) items.push({ record: row, reason: 'overrun', rank: 1, order: -daysBetween(row.fields['end-date'], today) });
      else if (isStalled(row, today)) items.push({ record: row, reason: 'stalled', rank: 2, order: -daysBetween(row.fields['end-date'], today) });
      else if (missingLearning(records, row)) items.push({ record: row, reason: 'no-learning', rank: 3, order: 0 });
    }
    if (row.baseKey === 'reviews' && row.fields.status === 'draft') items.push({ record: row, reason: 'draft', rank: 4, order: 0 });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

/** The window "recent" means: today and the `days - 1` days before it. */
export const recentSince = (today, days) => addDays(today, -(days - 1));

const STAGE_RANK = { running: 0, analyzing: 1, queued: 2, idea: 3, decided: 4 };
/** Running first (ready ones on top), then analysis, the backlog by ICE, decided last. */
export const byBoard = (a, b) => (STAGE_RANK[a.fields.stage] ?? 5) - (STAGE_RANK[b.fields.stage] ?? 5)
  || Number(isReady(b)) - Number(isReady(a))
  || (['queued', 'idea'].includes(a.fields.stage) ? (iceScore(b) ?? 0) - (iceScore(a) ?? 0) : 0)
  || String(a.fields['end-date'] || '').localeCompare(String(b.fields['end-date'] || ''))
  || String(b.fields['decided-on'] || '').localeCompare(String(a.fields['decided-on'] || ''));

/** The numbers on the overview band. */
export function overviewMetrics(records, today, quarterStart = appConfig.quarterStart) {
  const experiments = records.filter((row) => row.baseKey === 'experiments');
  const at = (stage) => experiments.filter((row) => row.fields.stage === stage);
  const decidedThisQuarter = at('decided').filter((row) => row.fields['decided-on'] && row.fields['decided-on'] >= quarterStart && row.fields['decided-on'] <= today);
  const shipped = decidedThisQuarter.filter((row) => row.fields.decision === 'ship');
  const backlog = experiments.filter((row) => ['queued', 'idea'].includes(row.fields.stage)).sort((a, b) => (iceScore(b) ?? 0) - (iceScore(a) ?? 0));
  return {
    total: experiments.length,
    running: at('running').length,
    ready: experiments.filter(isReady).length,
    overrun: experiments.filter((row) => isOverrun(row, today)).length,
    analyzing: at('analyzing').length,
    decided: decidedThisQuarter.length,
    shipped: shipped.length,
    // Win rate: decisions this quarter that shipped.
    winRate: decidedThisQuarter.length ? Math.round((shipped.length / decidedThisQuarter.length) * 100) : null,
    backlog: backlog.length,
    topIdea: backlog[0] || null,
  };
}

/** The experiment a row belongs to: itself, or the experiment it links to. */
export function experimentOf(records, row) {
  if (row.baseKey === 'experiments') return row;
  return relationIds(row.fields.experiment).map((id) => records.find((item) => item.id === id)).find(Boolean) || null;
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
