// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — where a job is, how long it has sat there, what to clear — is computed here so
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


// ── The handoff rules ─────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words. The limits come
// from config.js so the two never disagree.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));

export const isMoving = (job) => job.fields.status === 'moving';
export const isOpen = (handoff) => !handoff.fields['finished-on'];
/** Days a job sat, or has been sitting, in this pair of hands. */
export const daysHeld = (handoff, today) => Math.max(0, daysBetween(handoff.fields['received-on'], handoff.fields['finished-on'] || today));
/** Still there, and for longer than this kind of handoff should take. */
export const isStuck = (handoff, today) => isOpen(handoff) && daysHeld(handoff, today) > (appConfig.stuckAfter[handoff.fields.need] ?? appConfig.stuckAfter.work);

/** Every stop of a job, first to last. */
export const stopsOf = (records, job) => linkedFrom(records, 'handoffs', 'job', job.id)
  .sort((a, b) => String(a.fields['received-on']).localeCompare(String(b.fields['received-on'])) || Number(isOpen(a)) - Number(isOpen(b)));
/** Where the job is now: its open stop, the latest if there are several. */
export const currentStop = (records, job) => (isMoving(job) ? stopsOf(records, job).filter(isOpen).at(-1) || null : null);
export const isLate = (job, today) => isMoving(job) && Boolean(job.fields['due-date']) && job.fields['due-date'] < today;

/** The job a row belongs to: itself, or the one it links to. */
export function jobOf(records, row) {
  if (row.baseKey === 'jobs') return row;
  return relationIds(row.fields.job).map((id) => records.find((item) => item.id === id)).find(Boolean) || null;
}

/** Jobs in hand by the person holding them; whoever holds the most stuck jobs first. */
export function byHands(records, today) {
  const map = new Map();
  for (const job of records.filter((row) => row.baseKey === 'jobs' && isMoving(row))) {
    const stop = currentStop(records, job);
    if (!stop) continue;
    const key = stop.fields.person || '-';
    const entry = map.get(key) || { person: key, department: stop.fields.department || '', jobs: [], stuck: 0, longest: 0, value: 0 };
    const stuck = isStuck(stop, today), days = daysHeld(stop, today);
    entry.jobs.push({ job, stop, days, stuck });
    if (stuck) { entry.stuck += 1; entry.value += num(job.fields.value) ?? 0; }
    entry.longest = Math.max(entry.longest, days);
    map.set(key, entry);
  }
  for (const entry of map.values()) entry.jobs.sort((a, b) => b.days - a.days);
  return [...map.values()].sort((a, b) => b.stuck - a.stuck || b.longest - a.longest || b.jobs.length - a.jobs.length || a.person.localeCompare(b.person));
}

/** Asked often and nearly always approved, and not handed over or kept on purpose. */
export const approvedShare = (limit) => (num(limit.fields.asked) ? (num(limit.fields.approved) ?? 0) / num(limit.fields.asked) : null);
export const canHandOver = (limit) => limit.fields.status === 'suggested' && (num(limit.fields.asked) ?? 0) >= appConfig.handOver.asked && approvedShare(limit) >= appConfig.handOver.approvedShare;
/** Days people waited in 90 days for an answer that was nearly always yes. */
export const daysWaited = (limit) => Math.round((num(limit.fields.asked) ?? 0) * (num(limit.fields['wait-days']) ?? 0));

/**
 * What to clear first: decisions past their day (longest wait first), then
 * other stops past theirs, then jobs past the promised date that are not
 * already listed, then kinds of decision that could be handed over (the most
 * waiting first).
 */
export function attentionItems(records, today) {
  const items = [];
  const listed = new Set();
  for (const row of records) {
    if (row.baseKey !== 'handoffs' || !isStuck(row, today)) continue;
    const job = jobOf(records, row);
    if (!job || !isMoving(job)) continue;
    listed.add(job.id);
    const decision = row.fields.need === 'decision';
    items.push({ record: row, reason: decision ? 'decide' : 'stuck', rank: decision ? 0 : 1, order: -daysHeld(row, today) });
  }
  for (const row of records) {
    if (row.baseKey === 'jobs' && isLate(row, today) && !listed.has(row.id)) items.push({ record: row, reason: 'late', rank: 2, order: -daysBetween(row.fields['due-date'], today) });
    if (row.baseKey === 'limits' && canHandOver(row)) items.push({ record: row, reason: 'hand-over', rank: 3, order: -daysWaited(row) });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

export function overviewMetrics(records, today) {
  const jobs = records.filter((row) => row.baseKey === 'jobs');
  const moving = jobs.filter(isMoving);
  const stuck = moving.filter((job) => { const stop = currentStop(records, job); return stop && isStuck(stop, today); });
  const done = jobs.filter((row) => row.fields.status === 'done' && row.fields['done-on']);
  const hands = byHands(records, today);
  const free = records.filter((row) => row.baseKey === 'limits' && canHandOver(row));
  const spent = done.map((row) => daysBetween(row.fields['started-on'], row.fields['done-on']));
  return {
    moving: moving.length, stuck: stuck.length,
    value: stuck.reduce((total, row) => total + (num(row.fields.value) ?? 0), 0),
    late: moving.filter((row) => isLate(row, today)).length,
    most: hands[0]?.stuck ? hands[0] : null,
    decisions: moving.filter((job) => currentStop(records, job)?.fields.need === 'decision').length,
    done: done.length, averageDays: spent.length ? spent.reduce((a, b) => a + b, 0) / spent.length : null,
    handOver: free.length, daysWaited: free.reduce((total, row) => total + daysWaited(row), 0),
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
