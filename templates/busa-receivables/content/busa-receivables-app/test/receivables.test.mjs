import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { messages } from '../app/js/messages.js';
import {
  attentionItems, bucketOf, daysLate, isBrokenPromise, latestReview, lateCustomers, openAmount, overviewMetrics, safeDisplay, standing, suggestStop,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');
const { demoRecords, demoRecordsFor } = await import('../app/js/demo-data.js');

const rows = demoRows('en');
const TODAY = appConfig.asOf;
const customers = rows.filter((row) => row.baseKey === 'customers');
const invoices = rows.filter((row) => row.baseKey === 'invoices');
const chases = rows.filter((row) => row.baseKey === 'chases');
const named = (text) => customers.find((row) => row.fields.name.startsWith(text));
const invoice = (fields) => ({ id: 'x', baseKey: 'invoices', fields: { status: 'open', ...fields } });

test('what is still owed: amount less paid, nothing once paid or written off', () => {
  assert.equal(openAmount(invoice({ amount: 100, paid: 30, status: 'part-paid' })), 70);
  assert.equal(openAmount(invoice({ amount: 100, paid: 0, status: 'written-off' })), 0);
  assert.equal(openAmount(invoice({ amount: 100, paid: 100, status: 'paid' })), 0);
  assert.equal(openAmount(invoice({ amount: 100, status: 'disputed' })), 100, 'a disputed invoice is still owed');
});

test('days late count from the due date, and only while money is owed', () => {
  assert.equal(daysLate(invoice({ amount: 100, 'due-on': '2026-12-20' }), TODAY), 1);
  assert.equal(daysLate(invoice({ amount: 100, 'due-on': '2026-12-21' }), TODAY), 0, 'due today is not late');
  assert.equal(daysLate(invoice({ amount: 100, paid: 100, status: 'paid', 'due-on': '2026-01-01' }), TODAY), 0);
});

test('aging buckets end on day 30, 60 and 90', () => {
  const at = (due) => bucketOf(invoice({ amount: 1, 'due-on': due }), TODAY);
  assert.deepEqual(['2026-12-22', '2026-11-21', '2026-11-20', '2026-10-22', '2026-10-21', '2026-09-22', '2026-09-21'].map(at), ['current', 'd30', 'd60', 'd60', 'd90', 'd90', 'over90']);
});

test('a promise is broken once its day passes with money still owed', () => {
  assert.equal(isBrokenPromise(invoice({ amount: 100, 'promised-on': '2026-12-20' }), TODAY), true);
  assert.equal(isBrokenPromise(invoice({ amount: 100, 'promised-on': '2026-12-21' }), TODAY), false, 'the promised day itself is not over');
  assert.equal(isBrokenPromise(invoice({ amount: 100, paid: 100, status: 'paid', 'promised-on': '2026-12-01' }), TODAY), false);
});

test('each customer’s owed, past-terms and oldest-late numbers are what its invoices add up to', () => {
  for (const row of customers) {
    const info = standing(rows, row, TODAY);
    assert.deepEqual([row.fields.owed, row.fields.overdue, row.fields['oldest-days']], [info.owed, info.overdue, info.oldest], row.fields.name);
  }
});

test('each invoice carries its latest promise, and every promise whose day has passed has an outcome', () => {
  for (const row of invoices) {
    const latest = chases.filter((item) => item.fields.invoice?.includes(row.id) && item.fields['promised-on']).sort((a, b) => b.fields.on.localeCompare(a.fields.on))[0];
    assert.equal(row.fields['promised-on'] || null, latest?.fields['promised-on'] || null, row.fields.title);
    assert.equal(row.fields['promised-amount'] || null, latest?.fields['promised-amount'] || null, row.fields.title);
  }
  for (const row of chases) if (row.fields['promised-on']) assert.equal(Boolean(row.fields.kept), row.fields['promised-on'] < TODAY, row.fields.title);
  assert.ok(chases.filter((row) => row.fields.status === 'draft').every((row) => row.fields.message && !row.fields['promised-on']), 'a draft carries a message and no promise');
});

test('overview: ¥5,190,000 owed, ¥2,710,000 past terms, ¥274,000 over 90 days', () => {
  const m = overviewMetrics(rows, TODAY);
  assert.deepEqual([m.customers, m.invoices, m.owed, m.overdue, m.over90, m.broken, m.drafts], [12, 19, 5190000, 2710000, 274000, 4, 2]);
  assert.deepEqual(Object.values(m.buckets).map((item) => [item.money, item.count]), [[2480000, 8], [797000, 4], [1345000, 3], [294000, 2], [274000, 2]]);
  assert.deepEqual(lateCustomers(rows, TODAY).map((item) => item.info.overdue), [980000, 512000, 308000, 280000, 214000, 200000, 128000, 88000]);
});

test('shipping is worth a decision past 60 days late or over the limit, unless it is already stopped', () => {
  const info = (fields) => ({ oldest: 0, overLimit: false, ...fields });
  assert.equal(suggestStop({ fields: { 'credit-status': 'normal' } }, info({ oldest: 61 })), true);
  assert.equal(suggestStop({ fields: { 'credit-status': 'normal' } }, info({ oldest: 60 })), false);
  assert.equal(suggestStop({ fields: { 'credit-status': 'watch' } }, info({ overLimit: true })), true);
  assert.equal(suggestStop({ fields: { 'credit-status': 'stop' } }, info({ oldest: 134 })), false);
});

test('attention: bad debts, then broken promises, then shipping, then disputes; each by money; a customer once', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['baddebt', 'baddebt', 'baddebt', 'broken', 'broken', 'broken', 'broken', 'stop', 'stop', 'disputed']);
  assert.deepEqual(items.filter((item) => item.reason === 'baddebt').map((item) => item.record.id), [named('Chenghai').id, named('Beichen').id, named('Xingyu').id], 'two broken promises, 134 days, 99 days');
  assert.deepEqual(items.filter((item) => item.reason === 'stop').map((item) => item.record.id), [named('Yunqi').id, named('Haitang').id], 'over the limit; 71 days late');
  const ids = items.map((item) => item.record.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('this week’s review agrees with the board', () => {
  const m = overviewMetrics(rows, TODAY);
  const review = latestReview(rows);
  assert.deepEqual([review.fields.day, review.fields.owed, review.fields.overdue, review.fields['over-90']], [TODAY, m.owed, m.overdue, m.over90]);
});

test('both languages hold the same rows and the same message keys', () => {
  const en = demoRecordsFor('en'), zh = demoRecordsFor('zh-CN');
  for (const key of Object.keys(en)) {
    assert.deepEqual(en[key].map((row) => row.key), zh[key].map((row) => row.key));
    for (const [index, row] of en[key].entries()) assert.deepEqual(Object.keys(row.fields), Object.keys(zh[key][index].fields), row.key);
  }
  assert.ok(Object.values(en).flat().every((row) => !/[一-鿿]/.test(JSON.stringify(row.fields))), 'no Chinese in the English rows');
  assert.match(demoRecords.customers[0].fields.name, /[一-鿿]/, 'a fresh install opens in Chinese');
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'invoices');
  const page = demoPage(rows, { ...source, limit: 5 }, TODAY);
  assert.equal(page.records.length, 5);
  assert.equal(page.nextCursor, 'demo');
});

test('display never shows a raw id and markdown escapes HTML', () => {
  assert.equal(safeDisplay('see recabc123def456ghi'), 'see -');
  assert.doesNotMatch(renderMarkdown('<script>alert(1)</script> [x](javascript:alert(1))'), /<script|href="javascript/);
});

test('live provider refuses to guess when the install is incomplete', async () => {
  await assert.rejects(createLiveProvider({ nodes: { list: async () => [] } }).getState(), /SETUP_CONFLICT|SCHEMA/);
});
