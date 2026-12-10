import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import {
  attentionItems, byConcern, isOwnerless, isStale, isWaiting, isWrongReport, overviewMetrics, questionsFor, recentQuestions,
  relationIds, reviewDue, safeDisplay,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');

const rows = demoRows();
const pages = rows.filter((row) => row.baseKey === 'pages');
const byTitle = (title) => rows.find((row) => row.fields.title === title);
const page = (fields) => ({ id: 'x', baseKey: 'pages', fields: { status: 'published', ...fields } });
const TODAY = appConfig.asOf;

test('a page is due its review period after its last review, with a default when none is set', () => {
  assert.equal(reviewDue(page({ 'last-reviewed': '2026-01-01', 'review-every-days': 90 })), '2026-04-01');
  assert.equal(reviewDue(page({ 'last-reviewed': '2026-01-01' })), '2026-06-30', `default ${appConfig.defaultReviewDays} days`);
  assert.equal(reviewDue(page({})), null);
});

test('stale means published and past its review date, or never reviewed', () => {
  assert.equal(isStale(byTitle('Expense policy'), TODAY), true, 'reviewed Mar 2, every 180 days');
  assert.equal(isStale(byTitle('Security basics'), TODAY), false, 'reviewed Jan 15, every 365 days');
  assert.equal(isStale(byTitle('Client kickoff meeting'), TODAY), false, 'a draft is not stale');
  assert.equal(isStale(byTitle('Hosting on Netlify (old)'), TODAY), false, 'an archived page is not stale');
  assert.equal(isStale(page({}), TODAY), true, 'published and never reviewed');
});

test('only a published page can be ownerless', () => {
  assert.equal(isOwnerless(byTitle('Using the Kitewave brand')), true);
  assert.equal(isOwnerless(page({ status: 'draft' })), false);
});

test('wrong reports and waiting requests', () => {
  assert.equal(isWrongReport(byTitle('Client meal limit is now $75')), true);
  assert.equal(isWrongReport(byTitle('Carry-over deadline moved to March 31')), false, 'applied requests are closed');
  assert.equal(isWaiting(byTitle('Client sites moved to new hosting in October'), TODAY), true, '25 days');
  assert.equal(isWaiting(byTitle('Missing page: overtime on fixed-price work'), TODAY), false, '3 days');
});

test('questions count inside the 30-day window', () => {
  assert.equal(recentQuestions(rows, TODAY).length, 20);
  assert.equal(recentQuestions(rows, '2026-12-25').length, 3, 'only questions from Nov 26 on');
  assert.equal(questionsFor(rows, byTitle('Expense policy'), TODAY), 4);
});

test('every question points at a published page or none, and unanswered ones point at none', () => {
  const published = new Set(pages.filter((row) => row.fields.status === 'published').map((row) => row.id));
  for (const row of rows.filter((item) => item.baseKey === 'questions')) {
    const ids = relationIds(row.fields.page);
    if (row.fields.outcome === 'unanswered') assert.equal(ids.length, 0, row.fields.title);
    for (const id of ids) assert.ok(published.has(id), `${row.fields.title} cites a published page`);
  }
});

test('overview: published, stale, answer rate and open requests', () => {
  const metrics = overviewMetrics(rows, TODAY);
  assert.deepEqual([metrics.total, metrics.published, metrics.drafts, metrics.stale, metrics.ownerless], [17, 15, 1, 5, 1]);
  assert.deepEqual([metrics.questions, metrics.answered, metrics.unanswered, metrics.answerRate], [20, 13, 4, 65]);
  assert.deepEqual([metrics.openRequests, metrics.wrong], [6, 2]);
});

test('attention: wrong first, then no owner, stale by questions, waiting requests, the draft', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['wrong', 'wrong', 'no-owner', 'stale', 'stale', 'stale', 'stale', 'waiting', 'waiting', 'draft']);
  assert.equal(items.find((item) => item.reason === 'stale').record.fields.title, 'Expense policy', 'the most asked stale page first');
  assert.equal(items[0].record.fields.title, 'Client meal limit is now $75', 'the oldest wrong report first');
  const pageIds = items.filter((item) => item.record.baseKey === 'pages').map((item) => item.record.id);
  assert.equal(new Set(pageIds).size, pageIds.length, 'a page is listed once');
});

test('the pages list puts problems first and archived pages last', () => {
  const ordered = [...pages].sort(byConcern(rows, TODAY)).map((row) => row.fields.title);
  assert.equal(ordered[0], 'Using the Kitewave brand');
  assert.equal(ordered.at(-1), 'Hosting on Netlify (old)');
});

test('the latest review agrees with the board', () => {
  const metrics = overviewMetrics(rows, TODAY);
  const latest = rows.filter((row) => row.baseKey === 'reviews').sort((a, b) => b.fields['period-end'].localeCompare(a.fields['period-end']))[0];
  assert.equal(latest.fields.status, 'draft');
  assert.deepEqual([latest.fields['published-count'], latest.fields['stale-count'], latest.fields['answer-rate'], latest.fields['open-request-count']], [metrics.published, metrics.stale, metrics.answerRate, metrics.openRequests]);
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'questions');
  const pageOfRows = demoPage(rows, { ...source, limit: 5 }, TODAY);
  assert.equal(pageOfRows.records.length, 5);
  assert.equal(pageOfRows.nextCursor, 'demo');
  const dates = pageOfRows.records.map((row) => row.fields['asked-on']);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('display never shows a raw id and markdown escapes HTML', () => {
  assert.equal(safeDisplay('see recabc123def456ghi'), 'see -');
  assert.doesNotMatch(renderMarkdown('<script>alert(1)</script> [x](javascript:alert(1))'), /<script|href="javascript/);
});

test('live provider refuses to guess when the install is incomplete', async () => {
  const client = { nodes: { list: async () => [] } };
  await assert.rejects(createLiveProvider(client).getState(), /SETUP_CONFLICT|SCHEMA/);
});
