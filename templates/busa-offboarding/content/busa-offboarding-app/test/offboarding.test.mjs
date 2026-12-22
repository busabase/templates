import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { messages } from '../app/js/messages.js';
import {
  attentionItems, daysLeft, isDone, isOpenAfterLeaving, isOverdue, isUnconfirmed, itemReason, itemsOf, latestReview, leaverOf, overviewMetrics, progressOf, safeDisplay,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');
const { demoRecords, demoRecordsFor } = await import('../app/js/demo-data.js');

const rows = demoRows('en');
const TODAY = appConfig.asOf;
const leaver = (name) => rows.find((row) => row.baseKey === 'leavers' && row.fields.name === name);
const item = (what) => rows.find((row) => row.baseKey === 'items' && row.fields.what === what);
const make = (fields) => ({ id: 'x', baseKey: 'items', fields });

test('an account is done when closed; anything else when handed over and confirmed', () => {
  assert.equal(isDone(make({ kind: 'access', 'revoked-on': '2026-12-01' })), true);
  assert.equal(isDone(make({ kind: 'access', 'handed-on': '2026-12-01', confirmed: 'yes' })), false, 'handing an account over does not close it');
  assert.equal(isDone(make({ kind: 'files', 'handed-on': '2026-12-01', confirmed: 'yes' })), true);
  assert.equal(isDone(make({ kind: 'files', 'handed-on': '2026-12-01' })), false);
  assert.equal(isUnconfirmed(make({ kind: 'files', 'handed-on': '2026-12-01', confirmed: 'no' })), true);
});

test('late means past the date and not handed over; waiting to confirm is not late', () => {
  assert.equal(isOverdue(make({ kind: 'work', 'due-on': '2026-12-19' }), TODAY), true);
  assert.equal(isOverdue(make({ kind: 'work', 'due-on': TODAY }), TODAY), false, 'due today is not late yet');
  assert.equal(isOverdue(make({ kind: 'work', 'due-on': '2026-12-18', 'handed-on': '2026-12-18', confirmed: 'no' }), TODAY), false);
});

test('an account is open after leaving only once the last day has passed', () => {
  assert.equal(isOpenAfterLeaving(rows, item('ERP purchasing account'), TODAY), true);
  assert.equal(isOpenAfterLeaving(rows, item('CRM account'), TODAY), false, 'Zhao Hong has not left yet');
  assert.equal(isOpenAfterLeaving(rows, item('Email'), TODAY), false, 'closed on the last day');
  assert.deepEqual([daysLeft(leaver('Qian Min'), TODAY), daysLeft(leaver('Zhao Hong'), TODAY)], [-3, 4]);
});

test('every item has one reason, the most serious', () => {
  assert.equal(itemReason(rows, item('Ad accounts'), TODAY), 'access');
  assert.equal(itemReason(rows, item('Yongju, Ningbo distributor'), TODAY), 'customer');
  assert.equal(itemReason(rows, item('Ludao hotel supplies'), TODAY), '', 'named, and not due yet');
  assert.equal(itemReason(rows, item('Ad top-up advance not settled'), TODAY), 'returned');
  assert.equal(itemReason(rows, item('Ludao quote: 120 hotel rooms'), TODAY), 'overdue');
  assert.equal(itemReason(rows, item('Price lists and contracts of all nine customers'), TODAY), 'unconfirmed');
  assert.equal(itemReason(rows, item('Store petty cash'), TODAY), '', 'Zhou Qi leaves in January');
});

test('a closed hand-over raises nothing', () => {
  const closed = leaver('Li Jing');
  assert.equal(closed.fields.status, 'closed');
  assert.ok(itemsOf(rows, closed).every(isDone));
  assert.ok(attentionItems(rows, TODAY).every((entry) => entry.record.baseKey !== 'items' || leaverOf(rows, entry.record) !== closed));
});

test('progress per person adds up', () => {
  assert.deepEqual(progressOf(rows, leaver('Zhao Hong')), { total: 13, done: 3, open: { customer: 4, work: 1, access: 2, files: 1, equipment: 1, money: 1 } });
  assert.deepEqual(progressOf(rows, leaver('Qian Min')).open, { access: 2 });
});

test('overview: 5 handing over, 26 items open, 3 accounts open, ¥2,280,000 of customers with nobody', () => {
  const m = overviewMetrics(rows, TODAY);
  assert.deepEqual([m.thisMonth, m.later, m.active, m.closedThisMonth, m.gone, m.openItems, m.totalItems, m.openAccess, m.noOwner, m.moneyAtRisk, m.overdue, m.unconfirmed, m.problems],
    [5, 1, 5, 1, 2, 26, 38, 3, 2, 2280000, 2, 4, 2]);
});

test('attention: open accounts longest gone first, then problems, customers by money, then the rest', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((entry) => entry.reason), ['access', 'access', 'access', 'problem', 'problem', 'customer', 'customer', 'returned', 'overdue', 'overdue', 'unconfirmed', 'unconfirmed', 'unconfirmed', 'unconfirmed']);
  assert.equal(items[0].record.fields.what, 'Ad accounts');
  assert.deepEqual(items.filter((entry) => entry.reason === 'customer').map((entry) => entry.record.fields.value), [1320000, 960000]);
});

test('this week’s review agrees with the board', () => {
  const m = overviewMetrics(rows, TODAY);
  const review = latestReview(rows);
  assert.deepEqual([review.fields['handing-over'], review.fields['open-items'], review.fields['open-access'], review.fields['money-at-risk']], [m.active, m.openItems, m.openAccess, m.moneyAtRisk]);
});

test('no row records why someone left, their pay or their performance', () => {
  const text = JSON.stringify(demoRecordsFor('en')).toLowerCase();
  for (const word of ['salary', 'resign because', 'performance', 'fired', 'dismiss', 'her own', 'his own']) assert.ok(!text.includes(word), word);
  const fields = appConfig.bases.find((base) => base.key === 'leavers').fields.map((field) => field.slug);
  for (const slug of ['reason', 'salary', 'phone', 'email']) assert.ok(!fields.includes(slug), slug);
});

test('both languages hold the same rows and the same message keys', () => {
  const en = demoRecordsFor('en'), zh = demoRecordsFor('zh-CN');
  for (const key of Object.keys(en)) {
    assert.deepEqual(en[key].map((row) => row.key), zh[key].map((row) => row.key));
    for (const [index, row] of en[key].entries()) assert.deepEqual(Object.keys(row.fields), Object.keys(zh[key][index].fields), row.key);
  }
  assert.ok(Object.values(en).flat().every((row) => !/[一-鿿]/.test(JSON.stringify(row.fields))), 'no Chinese in the English rows');
  assert.match(demoRecords.leavers[0].fields.name, /[一-鿿]/, 'a fresh install opens in Chinese');
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'items');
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
