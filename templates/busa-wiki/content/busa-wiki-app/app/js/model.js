// Pure functions over loaded records: no DOM, no network. Everything a screen
// derives — the freshness of each page, attention, the board totals — is computed here so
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


// ── The wiki rules ────────────────────────────────────────────────────────────
// Written once here and once in SKILL.md, in the same words, so what an agent
// writes and what this app shows can be checked against each other. The
// windows come from config.js so the two never disagree.

const num = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value));

export const isPublished = (page) => page.fields.status === 'published';
/** How often this page must be reviewed; the default when none is set. */
export const reviewEvery = (page) => num(page.fields['review-every-days']) ?? appConfig.defaultReviewDays;
/** The day the next review is due; null when the page was never reviewed. */
export const reviewDue = (page) => (page.fields['last-reviewed'] ? addDays(page.fields['last-reviewed'], reviewEvery(page)) : null);
/** Published and past its review date — or never reviewed. */
export const isStale = (page, today) => isPublished(page) && (!reviewDue(page) || reviewDue(page) < today);
export const daysOverdue = (page, today) => (reviewDue(page) ? daysBetween(reviewDue(page), today) : null);
/** Published with nobody answerable for it. */
export const isOwnerless = (page) => isPublished(page) && !String(page.fields.owner || '').trim();

export const isOpenRequest = (request) => ['open', 'drafted'].includes(request.fields.status);
/** An open request that says the page is wrong: people are being told the wrong thing. */
export const isWrongReport = (request) => isOpenRequest(request) && request.fields.kind === 'wrong';
/** An open request waiting longer than the window. */
export const isWaiting = (request, today, days = appConfig.requestWaitDays) => isOpenRequest(request) && Boolean(request.fields['raised-on']) && daysBetween(request.fields['raised-on'], today) > days;

/** Questions inside the window, today included. */
export const recentQuestions = (records, today, days = appConfig.questionWindowDays) => {
  const since = addDays(today, -(days - 1));
  return records.filter((row) => row.baseKey === 'questions' && row.fields['asked-on'] && row.fields['asked-on'] >= since && row.fields['asked-on'] <= today);
};
/** How many recent questions a page answered, fully or in part. */
export const questionsFor = (records, page, today) => recentQuestions(records, today).filter((row) => relationIds(row.fields.page).includes(page.id)).length;

/**
 * What a person should look at, most serious first: pages reported wrong
 * (oldest report first), published pages without an owner, stale pages (most
 * asked about first, then most overdue), update requests waiting on an owner
 * (longest first), then a review in draft. A page is listed once, for its most
 * serious reason; a wrong report is listed as the request.
 */
export function attentionItems(records, today) {
  const items = [];
  for (const row of records) {
    if (row.baseKey === 'requests') {
      if (isWrongReport(row)) items.push({ record: row, reason: 'wrong', rank: 0, order: -daysBetween(row.fields['raised-on'], today) });
      else if (isWaiting(row, today)) items.push({ record: row, reason: 'waiting', rank: 3, order: -daysBetween(row.fields['raised-on'], today) });
    }
    if (row.baseKey === 'pages') {
      if (isOwnerless(row)) items.push({ record: row, reason: 'no-owner', rank: 1, order: 0 });
      else if (isStale(row, today)) items.push({ record: row, reason: 'stale', rank: 2, order: -(questionsFor(records, row, today) * 10000 + (daysOverdue(row, today) ?? 9999)) });
    }
    if (row.baseKey === 'reviews' && row.fields.status === 'draft') items.push({ record: row, reason: 'draft', rank: 4, order: 0 });
  }
  return items.sort((a, b) => a.rank - b.rank || a.order - b.order);
}

/** The window "recent" means: today and the `days - 1` days before it. */
export const recentSince = (today, days) => addDays(today, -(days - 1));

const STATUS_RANK = { published: 0, draft: 1, archived: 2 };
/** Problems first (no owner, stale), then by status, then the most asked. */
export const byConcern = (records, today) => (a, b) => {
  const flag = (row) => (isOwnerless(row) ? 0 : isStale(row, today) ? 1 : 2);
  return flag(a) - flag(b)
    || (STATUS_RANK[a.fields.status] ?? 3) - (STATUS_RANK[b.fields.status] ?? 3)
    || questionsFor(records, b, today) - questionsFor(records, a, today)
    || String(a.fields.title || '').localeCompare(String(b.fields.title || ''));
};

/** The numbers on the overview band. */
export function overviewMetrics(records, today) {
  const pages = records.filter((row) => row.baseKey === 'pages');
  const published = pages.filter(isPublished);
  const questions = recentQuestions(records, today);
  const answered = questions.filter((row) => row.fields.outcome === 'answered').length;
  const requests = records.filter((row) => row.baseKey === 'requests');
  return {
    total: pages.length,
    published: published.length,
    drafts: pages.filter((row) => row.fields.status === 'draft').length,
    stale: published.filter((row) => isStale(row, today)).length,
    ownerless: published.filter(isOwnerless).length,
    questions: questions.length,
    answered,
    unanswered: questions.filter((row) => row.fields.outcome === 'unanswered').length,
    // Answer rate: fully answered questions over all questions in the window.
    answerRate: questions.length ? Math.round((answered / questions.length) * 100) : null,
    openRequests: requests.filter(isOpenRequest).length,
    wrong: requests.filter(isWrongReport).length,
    waiting: requests.filter((row) => isWaiting(row, today)).length,
  };
}

/** The page a row belongs to: itself, or the page it links to. */
export function pageOf(records, row) {
  if (row.baseKey === 'pages') return row;
  return relationIds(row.fields.page).map((id) => records.find((item) => item.id === id)).find(Boolean) || null;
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
