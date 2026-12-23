// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — changes, alarms, gaps, what to look at — is computed here so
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


// ── The brief rules ───────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words. The thresholds
// come from config.js so the two never disagree.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));

/** How far a number moved from what it is compared with, as a share; null when there is nothing to compare. */
export const change = (number) => {
  const now = num(number.fields.value), then = num(number.fields.compare);
  return now == null || !then ? null : (now - then) / then;
};
/** Moving the wrong way: down when higher is better, up when lower is. */
export const isWorse = (number) => {
  const moved = change(number);
  if (!moved) return false;
  return number.fields.better === 'higher' ? moved < 0 : number.fields.better === 'lower' ? moved > 0 : false;
};
export const isBigMove = (number) => isWorse(number) && Math.abs(change(number)) >= appConfig.bigMove;
/** Past the line it should not cross: below it when higher is better, above it when lower is. */
export const isAlarm = (number) => {
  const now = num(number.fields.value), line = num(number.fields.alarm);
  if (now == null || line == null) return false;
  return number.fields.better === 'lower' ? now > line : now < line;
};
export const isMissing = (number, today) => !number.fields['reported-on'] || number.fields['reported-on'] < today;

export const isOpenConflict = (conflict) => conflict.fields.status === 'open';
/** Past the day it had to be settled. */
export const isOverdue = (conflict, today) => isOpenConflict(conflict) && Boolean(conflict.fields['settle-by']) && conflict.fields['settle-by'] < today;
/** Open, and only the owner can choose. */
export const needsOwner = (conflict) => isOpenConflict(conflict) && Boolean(String(conflict.fields.question || '').trim());
export const sideOf = (records, conflict, side) => relationIds(conflict.fields[side]).map((id) => records.find((row) => row.id === id)).find(Boolean) || null;
/** The two numbers and what lies between them; null when a side has no number. */
export function gap(records, conflict) {
  const left = num(sideOf(records, conflict, 'left')?.fields.value), right = num(sideOf(records, conflict, 'right')?.fields.value);
  return left == null || right == null ? null : { left, right, difference: Math.abs(left - right) };
}

/** Open first; what only the owner can settle before the rest; then the most money. */
export const byMoney = (a, b) => Number(isOpenConflict(b)) - Number(isOpenConflict(a)) || Number(needsOwner(b)) - Number(needsOwner(a)) || (num(b.fields.money) ?? 0) - (num(a.fields.money) ?? 0);

/** The numbers on the owner's front page, in the order they are listed. */
export const frontPage = (records) => records.filter((row) => row.baseKey === 'numbers' && row.fields['every-day'] === 'yes')
  .sort((a, b) => Number(b.fields.unit === 'money') - Number(a.fields.unit === 'money') || (num(b.fields.value) ?? 0) - (num(a.fields.value) ?? 0));
export const historyOf = (records, number) => linkedFrom(records, 'reports', 'number', number.id).sort((a, b) => String(a.fields['reported-on']).localeCompare(String(b.fields['reported-on'])));
export const latestBrief = (records) => records.filter((row) => row.baseKey === 'briefs').sort((a, b) => String(b.fields.day || '').localeCompare(String(a.fields.day || '')))[0] || null;

/**
 * What to look at: open conflicts (the owner's first, then the most money),
 * numbers past their alarm line, numbers nobody reported today, then
 * front-page numbers that moved the wrong way by 10% or more.
 */
export function attentionItems(records, today) {
  const items = [];
  records.filter((row) => row.baseKey === 'conflicts' && isOpenConflict(row)).sort(byMoney)
    .forEach((row, order) => items.push({ record: row, reason: needsOwner(row) ? 'owner' : 'conflict', rank: 0, order }));
  for (const row of records) {
    if (row.baseKey !== 'numbers') continue;
    if (isAlarm(row)) items.push({ record: row, reason: 'alarm', rank: 1, order: row.fields['every-day'] === 'yes' ? 0 : 1 });
    else if (isMissing(row, today)) items.push({ record: row, reason: 'missing', rank: 2, order: 0 });
    else if (row.fields['every-day'] === 'yes' && isBigMove(row)) items.push({ record: row, reason: 'moved', rank: 3, order: -Math.abs(change(row)) });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

export function overviewMetrics(records, today) {
  const conflicts = records.filter((row) => row.baseKey === 'conflicts' && isOpenConflict(row));
  const numbers = records.filter((row) => row.baseKey === 'numbers');
  return {
    numbers: numbers.length, departments: new Set(numbers.map((row) => row.fields.department).filter(Boolean)).size,
    conflicts: conflicts.length, money: conflicts.reduce((total, row) => total + (num(row.fields.money) ?? 0), 0),
    owner: conflicts.filter(needsOwner).length,
    missing: numbers.filter((row) => isMissing(row, today)).length,
    alarms: numbers.filter(isAlarm).length,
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
