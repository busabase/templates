// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — progress, what may be late, which proof has expired — is computed here so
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


// ── The questionnaire rules ───────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words. The thresholds
// come from config.js so the two never disagree.

export const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));
const byId = (records, baseKey, ids) => records.find((row) => row.baseKey === baseKey && ids.includes(row.id)) || null;
export const questionnaireOf = (records, question) => byId(records, 'questionnaires', relationIds(question.fields.questionnaire));
export const basisOf = (records, question) => byId(records, 'answers', relationIds(question.fields.basis));
export const questionsOf = (records, questionnaire) => linkedFrom(records, 'questions', 'questionnaire', questionnaire.id).sort((a, b) => (num(a.fields.number) ?? 999) - (num(b.fields.number) ?? 999));
export const isOpen = (questionnaire) => questionnaire.fields.status !== 'sent';
export const daysLeft = (questionnaire, today) => (questionnaire.fields['due-on'] ? daysBetween(today, questionnaire.fields['due-on']) : null);

/** Approved, and its review date has not passed. Only such an answer may be quoted. */
export const isUsable = (answer, today) => answer.fields.status === 'approved' && !(answer.fields['review-by'] && answer.fields['review-by'] < today);
/** '' · 'expiring' within 30 days, today included · 'expired' the day after the date on the document. */
export function proofState(answer, today) {
  const on = answer?.fields['evidence-expires'];
  if (!on) return '';
  return on < today ? 'expired' : daysBetween(today, on) <= appConfig.proofSoon ? 'expiring' : '';
}
/** What is wrong with the answer a question rests on: 'expired', 'lapsed', 'expiring' or ''. */
export function flagOf(records, question, today) {
  const answer = basisOf(records, question);
  if (!answer) return '';
  const certificate = proofState(answer, today);
  if (certificate === 'expired') return 'expired';
  return isUsable(answer, today) ? certificate : 'lapsed';
}
/** Expired or lapsed on a form that has not been sent: not to be sent, and not done. A sent form keeps what was true that day. */
export function blockOf(records, question, today) {
  const form = questionnaireOf(records, question);
  const flag = flagOf(records, question, today);
  return (!form || isOpen(form)) && (flag === 'expired' || flag === 'lapsed') ? flag : '';
}

/**
 * Where a questionnaire stands. Counted from its question rows when all of
 * them are loaded; a long questionnaire falls back to the counts the agent
 * keeps on its row, so a partly loaded list never reads as missing questions.
 */
export function progress(records, questionnaire, today) {
  const rows = questionsOf(records, questionnaire);
  const total = Math.max(num(questionnaire.fields.questions) ?? 0, rows.length);
  const kept = { confirmed: num(questionnaire.fields.confirmed) ?? 0, drafted: num(questionnaire.fields.drafted) ?? 0, noBasis: num(questionnaire.fields['no-basis']) ?? 0, blocked: num(questionnaire.fields.blocked) ?? 0 };
  const stopped = rows.filter((row) => blockOf(records, row, today));
  const count = (status) => rows.filter((row) => row.fields.status === status && !stopped.includes(row)).length;
  const counted = { confirmed: count('confirmed'), drafted: count('drafted'), noBasis: count('no-basis'), blocked: stopped.length };
  const { confirmed, drafted, noBasis, blocked } = kept.confirmed + kept.drafted + kept.noBasis + kept.blocked > rows.length ? kept : counted;
  const missing = Math.max(0, total - confirmed - drafted - noBasis - blocked);
  const left = total - confirmed;
  const days = daysLeft(questionnaire, today);
  const open = isOpen(questionnaire);
  return {
    rows, total, confirmed, drafted, noBasis, blocked, missing, left, days,
    late: open && days != null && days < 0,
    atRisk: open && left > 0 && days != null && days >= 0 && left > days * appConfig.confirmPerDay,
    ready: open && total > 0 && left === 0,
  };
}

const byDue = (a, b) => String(a.fields['due-on'] || '9').localeCompare(String(b.fields['due-on'] || '9'));
export const openQuestionnaires = (records) => records.filter((row) => row.baseKey === 'questionnaires' && isOpen(row)).sort(byDue);
/** Questions of questionnaires that have not been sent, soonest due first. */
export const openQuestions = (records) => openQuestionnaires(records).flatMap((row) => questionsOf(records, row));
export const citedBy = (records, answer) => openQuestions(records).filter((row) => links(row, 'basis', answer.id));

/** Each person with unfinished questions: first those with no basis, then drafts to confirm. */
export function byPerson(records, today) {
  const people = new Map();
  for (const row of openQuestions(records)) {
    if (row.fields.status === 'confirmed' || blockOf(records, row, today)) continue;
    const name = row.fields.owner || '';
    if (!people.has(name)) people.set(name, { name, noBasis: [], drafted: [] });
    people.get(name)[row.fields.status === 'no-basis' ? 'noBasis' : 'drafted'].push(row);
  }
  return [...people.values()].sort((a, b) => b.noBasis.length - a.noBasis.length || b.drafted.length - a.drafted.length || a.name.localeCompare(b.name));
}

const REASONS = ['late', 'risk', 'expired', 'lapsed', 'nobasis', 'expiring', 'ready'];
/**
 * What to look at: questionnaires past their date or that may miss it,
 * expired certificates and lapsed answers that open questions cite, questions
 * with no basis, certificates about to expire, then what can go out.
 */
export function attentionItems(records, today) {
  const items = [];
  for (const row of openQuestionnaires(records)) {
    const info = progress(records, row, today);
    const reason = info.late ? 'late' : info.atRisk ? 'risk' : info.ready ? 'ready' : '';
    if (reason) items.push({ record: row, reason });
  }
  for (const row of records.filter((item) => item.baseKey === 'answers')) {
    const reason = proofState(row, today) === 'expired' ? 'expired' : row.fields.status === 'approved' && !isUsable(row, today) ? 'lapsed' : proofState(row, today);
    if (reason && citedBy(records, row).length) items.push({ record: row, reason });
  }
  for (const row of openQuestions(records)) if (row.fields.status === 'no-basis') items.push({ record: row, reason: 'nobasis' });
  return items.map((item, index) => ({ item, index })).sort((a, b) => REASONS.indexOf(a.item.reason) - REASONS.indexOf(b.item.reason) || a.index - b.index).map(({ item }) => item);
}

export function overviewMetrics(records, today) {
  const open = openQuestionnaires(records).map((row) => ({ row, info: progress(records, row, today) }));
  const sum = (list, of) => list.reduce((total, item) => total + of(item), 0);
  const value = (item) => num(item.row.fields['order-value']) ?? 0;
  const risky = open.filter((item) => item.info.late || item.info.atRisk);
  return {
    open: open.length, value: sum(open, value), atRisk: risky.length, valueAtRisk: sum(risky, value), ready: open.filter((item) => item.info.ready).length,
    total: sum(open, (item) => item.info.total), confirmed: sum(open, (item) => item.info.confirmed), drafted: sum(open, (item) => item.info.drafted), noBasis: sum(open, (item) => item.info.noBasis), missing: sum(open, (item) => item.info.missing),
    blocked: sum(open, (item) => item.info.blocked),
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
