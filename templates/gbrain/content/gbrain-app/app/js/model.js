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


// ── The memory rules ──────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words. The threshold
// comes from config.js so the two never disagree.

const has = (value) => value != null && String(value).trim() !== '';
const of = (records, baseKey) => records.filter((row) => row.baseKey === baseKey);
const first = (records, value) => relationIds(value).map((id) => records.find((row) => row.id === id)).find(Boolean) || null;

export const companyOf = (records, row) => (row.baseKey === 'companies' ? row : first(records, row.fields.company));
export const sourceOf = (records, fact) => first(records, fact.fields.meeting);
const nextOf = (records, fact) => first(records, fact.fields['replaced-by']);
/** What holds now in place of this decision, however many times it changed since. */
export function replacementOf(records, fact) {
  const seen = new Set([fact.id]);
  let now = null;
  for (let next = nextOf(records, fact); next && !seen.has(next.id); next = nextOf(records, next)) { seen.add(next.id); now = next; }
  return now;
}
/** What this decision took the place of. */
export const replacedByThis = (records, fact) => linkedFrom(records, 'facts', 'replaced-by', fact.id);
export const factsOf = (records, company) => linkedFrom(records, 'facts', 'company', company.id);
export const peopleOf = (records, company) => linkedFrom(records, 'people', 'company', company.id);
export const meetingsOf = (records, company) => linkedFrom(records, 'meetings', 'company', company.id).sort((a, b) => String(b.fields.on || '').localeCompare(String(a.fields.on || '')));
export const attendees = (records, meeting) => relationIds(meeting.fields.people).map((id) => records.find((row) => row.id === id)).filter(Boolean);

export const isCurrent = (fact) => fact.fields.status === 'current';
export const isPromise = (fact) => ['we-promised', 'they-promised'].includes(fact.fields.kind);
/** An open promise past its date. */
export const isLate = (fact, today) => isPromise(fact) && isCurrent(fact) && has(fact.fields['due-on']) && fact.fields['due-on'] < today;
/** Nothing says where it came from. */
export const hasNoSource = (fact) => fact.fields.status !== 'replaced' && relationIds(fact.fields.meeting).length === 0;
/** The day has passed and nobody wrote down what was said. */
export const isUnlogged = (meeting, today) => meeting.fields.status === 'planned' && has(meeting.fields.on) && meeting.fields.on < today;

const byDue = (a, b) => String(a.fields['due-on'] || '9999').localeCompare(String(b.fields['due-on'] || '9999'));
const newest = (a, b) => String(b.fields['recorded-on'] || '').localeCompare(String(a.fields['recorded-on'] || ''));

/** Planned meetings from today on, nearest first. */
export const upcoming = (records, today) => of(records, 'meetings').filter((row) => row.fields.status === 'planned' && String(row.fields.on || '9999') >= today)
  .sort((a, b) => String(a.fields.on || '9999').localeCompare(String(b.fields.on || '9999')));

/**
 * What to know before meeting a company: decisions in force, what we owe, what
 * they owe, what still needs a yes, earlier meetings, and the gaps.
 */
export function briefFor(records, company, today, meeting = null) {
  const facts = factsOf(records, company);
  const current = facts.filter(isCurrent);
  const past = meetingsOf(records, company).filter((row) => row.fields.status === 'done');
  const decisions = current.filter((row) => row.fields.kind === 'decision').sort(newest);
  const ours = current.filter((row) => row.fields.kind === 'we-promised').sort(byDue);
  const theirs = current.filter((row) => row.fields.kind === 'they-promised').sort(byDue);
  const toConfirm = facts.filter((row) => row.fields.status === 'proposed').sort(newest);
  const people = meeting ? attendees(records, meeting) : peopleOf(records, company);
  const known = [...decisions, ...ours, ...theirs, ...toConfirm];
  const gaps = [];
  if (!past.length) gaps.push({ type: 'never' });
  else if (daysBetween(past[0].fields.on, today) > appConfig.staleDays) gaps.push({ type: 'stale', days: daysBetween(past[0].fields.on, today) });
  for (const person of people) if (person.fields.met === 'no') gaps.push({ type: 'new-person', row: person });
  for (const fact of known) if (hasNoSource(fact)) gaps.push({ type: 'no-source', row: fact });
  return { decisions, ours, theirs, toConfirm, people, past, gaps, known: known.length, cited: known.filter((row) => !hasNoSource(row)).length, changed: decisions.filter((row) => replacedByThis(records, row).length).length };
}

/** Projects and knowledge pages about a company that are still in use. */
export const pagesOf = (records, company) => [
  ...linkedFrom(records, 'projects', 'company', company.id).filter((row) => row.fields.status === 'active'),
  ...linkedFrom(records, 'pages', 'company', company.id).filter((row) => row.fields.status === 'current'),
];

/** Decisions that took the place of an earlier one, newest first: one pair each, the last two steps of a longer chain. */
export const changes = (records) => of(records, 'facts').filter((row) => row.fields.status === 'replaced' && row.fields.kind === 'decision')
  .map((old) => ({ old, now: replacementOf(records, old) })).filter((pair) => pair.now && pair.now === nextOf(records, pair.old))
  .sort((a, b) => newest(a.now, b.now));

const RANK = { ours: 0, theirs: 1, unlogged: 2, nosource: 3, confirm: 4 };
/** The one reason a row is worth a look, most serious first; '' when it is not. */
export function rowReason(row, today) {
  if (row.baseKey === 'meetings') return isUnlogged(row, today) ? 'unlogged' : '';
  if (row.baseKey !== 'facts') return '';
  if (isLate(row, today)) return row.fields.kind === 'we-promised' ? 'ours' : 'theirs';
  if (hasNoSource(row)) return 'nosource';
  return row.fields.status === 'proposed' ? 'confirm' : '';
}
/** Our late promises, theirs, meetings nobody wrote up, facts with no source, then what waits for a yes. */
export function attentionItems(records, today) {
  return records.map((record) => ({ record, reason: rowReason(record, today), order: String(record.fields['due-on'] || record.fields.on || record.fields['recorded-on'] || '9999') }))
    .filter((item) => item.reason)
    .sort((a, b) => RANK[a.reason] - RANK[b.reason] || a.order.localeCompare(b.order));
}

export function overviewMetrics(records, today) {
  const facts = of(records, 'facts');
  const kept = facts.filter((row) => row.fields.status !== 'replaced');
  const open = facts.filter((row) => isPromise(row) && isCurrent(row));
  const ours = open.filter((row) => row.fields.kind === 'we-promised');
  const theirs = open.filter((row) => row.fields.kind === 'they-promised');
  return {
    companies: of(records, 'companies').length,
    people: of(records, 'people').length,
    meetings: of(records, 'meetings').filter((row) => row.fields.status === 'done').length,
    planned: upcoming(records, today).length,
    ours: ours.length, oursLate: ours.filter((row) => isLate(row, today)).length,
    theirs: theirs.length, theirsLate: theirs.filter((row) => isLate(row, today)).length,
    kept: kept.length, cited: kept.filter((row) => !hasNoSource(row)).length,
    toConfirm: facts.filter((row) => row.fields.status === 'proposed').length,
    changed: changes(records).length,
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
