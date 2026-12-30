import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { messages } from '../app/js/messages.js';
import {
  attentionItems, isBelowFloor, isCostUp, isExpired, isUnapproved, lastPrice, latestReview, levelFor, levelOf, linesOf, overviewMetrics, safeDisplay, stageQuotes, sums,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');
const { demoRecords, demoRecordsFor } = await import('../app/js/demo-data.js');

const rows = demoRows('en');
const TODAY = appConfig.asOf;
const quotes = rows.filter((row) => row.baseKey === 'quotes');
const lines = rows.filter((row) => row.baseKey === 'lines');
const named = (text) => quotes.find((row) => row.fields.title.includes(text));

test('each quote’s total, cost, discount, margin and lines below floor are what its lines add up to', () => {
  for (const row of quotes) {
    assert.ok(linesOf(rows, row).length, row.fields.title);
    const s = sums(rows, row);
    assert.deepEqual([row.fields.total, row.fields.cost, row.fields.discount, row.fields.margin, row.fields['below-floor']], [s.total, s.cost, s.discount, s.margin, s.belowFloor], row.fields.title);
    assert.equal(row.fields.approver, levelOf(row), row.fields.title);
  }
});

test('whose approval: 10% and 30% for a salesperson, 20% and 22% for the sales head, then the owner', () => {
  const at = (discount, margin, belowFloor = 0) => levelFor({ discount, margin, belowFloor });
  assert.deepEqual([at(10, 30), at(10.1, 30), at(10, 29.9), at(5, 40, 1)], ['salesperson', 'sales-head', 'sales-head', 'sales-head'], 'a line below floor is never the salesperson’s alone');
  assert.deepEqual([at(20, 22), at(20.1, 40), at(5, 21.9)], ['sales-head', 'owner', 'owner']);
});

test('below floor means under it; selling at the floor is allowed', () => {
  const product = { id: 'p', baseKey: 'products', fields: { 'floor-price': 100 } };
  const line = (price) => ({ id: 'l', baseKey: 'lines', fields: { product: ['p'], price } });
  assert.deepEqual([99, 100].map((price) => isBelowFloor([product], line(price))), [true, false]);
});

test('last price: what the same customer bought the same product at, before this quote', () => {
  const line = (quote, product) => linesOf(rows, named(quote)).find((row) => row.fields.title.endsWith(product));
  assert.equal(lastPrice(rows, line('Rooms, phase 4', 'Bed frame, 1.8 m')).price, 2720);
  assert.equal(lastPrice(rows, line('New Year restock', 'Three-seat fabric sofa')).price, 4080);
  assert.equal(lastPrice(rows, line('Rooms, phase 4', 'Two-door wardrobe')), null, 'other customers’ prices do not count');
  assert.equal(lastPrice(rows, line('Autumn restock', 'Three-seat fabric sofa')), null, 'a later sale does not count');
});

test('out of date the day after the last valid day, and only while open', () => {
  const quote = (status, until) => ({ fields: { status, 'valid-until': until } });
  assert.deepEqual([isExpired(quote('sent', '2026-12-27'), TODAY), isExpired(quote('sent', TODAY), TODAY), isExpired(quote('won', '2026-10-01'), TODAY)], [true, false, false]);
});

test('cost went up: only open quotes priced on the old cost', () => {
  assert.deepEqual(quotes.filter((row) => isCostUp(rows, row)).map((row) => row.fields.title.split(' · ')[0]).sort(), ['Hengxin Construction', 'Nanling Home']);
  assert.equal(sums(rows, named('block 2')).marginNow, 28.6);
  assert.equal(sums(rows, named('Spring range')).marginNow, 36.2);
});

test('sent without approval: needed somebody, nobody is named', () => {
  assert.deepEqual(quotes.filter(isUnapproved).map((row) => row.fields.title), ['Qinghe Apartments · Apartment refit']);
});

test('a quote whose lines are not loaded still keeps its own numbers and level', () => {
  const bare = rows.filter((row) => row.baseKey !== 'lines');
  assert.equal(overviewMetrics(bare).money, 4647600);
  assert.equal(levelOf(named('Rooms, phase 4')), 'owner');
  assert.equal(isCostUp(bare, named('block 2')), false, 'unknown, and the page says the lines are not loaded');
});

test('overview: ¥4,647,600 open at 29.6%, ¥1,717,900 waiting', () => {
  const m = overviewMetrics(rows);
  assert.deepEqual([m.open, m.money, m.margin, m.waiting.count, m.waiting.money, m.belowFloor.count, m.belowFloor.money, m.unapproved.money, m.costUp.money], [10, 4647600, 29.6, 3, 1717900, 3, 1558900, 323200, 2113500]);
  assert.deepEqual(stageQuotes(rows, 'waiting').map((row) => row.fields.margin), [23.8, 25.3, 31.2], 'thinnest margin first');
});

test('attention: sent without approval, then waiting, then cost up, then out of date; each by money', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['unapproved', 'waiting', 'waiting', 'waiting', 'costup', 'costup', 'expired']);
  assert.deepEqual(items.filter((item) => item.reason === 'waiting').map((item) => item.money), [1057500, 482200, 178200]);
  assert.equal(new Set(items.map((item) => item.record.id)).size, items.length);
});

test('sample rows are consistent: no waiting quote without a reason, dates in order', () => {
  for (const { fields } of quotes) {
    if (fields.approver !== 'salesperson' && fields.status !== 'draft') assert.ok(fields['reason-asked'], fields.title);
    assert.equal(Boolean(fields['closed-on']), ['won', 'lost'].includes(fields.status), fields.title);
    assert.ok(fields['quoted-on'] <= TODAY && fields['quoted-on'] < fields['valid-until'], fields.title);
  }
  assert.equal(lines.length, 33);
});

test('this week’s review agrees with the board', () => {
  const m = overviewMetrics(rows), review = latestReview(rows).fields;
  const closed = (status) => quotes.filter((row) => row.fields.status === status && row.fields['closed-on'] >= '2026-12-21').reduce((sum, row) => sum + row.fields.total, 0);
  assert.deepEqual([review.day, review['open-total'], review.margin, review.waiting, review.won, review.lost], [TODAY, m.money, m.margin, m.waiting.count, closed('won'), closed('lost')]);
});

test('both languages hold the same rows and the same message keys', () => {
  const en = demoRecordsFor('en'), zh = demoRecordsFor('zh-CN');
  for (const key of Object.keys(en)) {
    assert.deepEqual(en[key].map((row) => row.key), zh[key].map((row) => row.key));
    for (const [index, row] of en[key].entries()) assert.deepEqual(Object.keys(row.fields), Object.keys(zh[key][index].fields), row.key);
  }
  assert.ok(Object.values(en).flat().every((row) => !/[一-鿿]/.test(JSON.stringify(row.fields))), 'no Chinese in the English rows');
  assert.match(demoRecords.products[0].fields.name, /[一-鿿]/, 'a fresh install opens in Chinese');
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'quotes');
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
