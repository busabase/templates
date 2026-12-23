import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { messages } from '../app/js/messages.js';
import {
  attentionItems, change, frontPage, gap, historyOf, isAlarm, isBigMove, isMissing, isWorse, latestBrief, needsOwner, overviewMetrics, safeDisplay,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');
const { demoRecords, demoRecordsFor } = await import('../app/js/demo-data.js');

const rows = demoRows('en');
const TODAY = appConfig.asOf;
const numbers = rows.filter((row) => row.baseKey === 'numbers');
const conflicts = rows.filter((row) => row.baseKey === 'conflicts');
const named = (name) => numbers.find((row) => row.fields.name === name);
const number = (fields) => ({ id: 'x', baseKey: 'numbers', fields });

test('change, and whether it is the wrong way', () => {
  assert.equal(change(number({ value: 110, compare: 100 })), 0.1);
  assert.equal(change(number({ value: 110 })), null);
  assert.equal(isWorse(number({ value: 110, compare: 100, better: 'lower' })), true);
  assert.equal(isWorse(number({ value: 110, compare: 100, better: 'higher' })), false);
  assert.equal(isWorse(number({ value: 90, compare: 100, better: 'neither' })), false);
  assert.equal(isBigMove(number({ value: 91, compare: 100, better: 'higher' })), false);
  assert.equal(isBigMove(number({ value: 90, compare: 100, better: 'higher' })), true);
});

test('the alarm line is a floor when higher is better and a ceiling when lower is', () => {
  assert.equal(isAlarm(number({ value: 46, alarm: 40, better: 'lower' })), true);
  assert.equal(isAlarm(number({ value: 40, alarm: 40, better: 'lower' })), false, 'on the line is not past it');
  assert.equal(isAlarm(number({ value: 14, alarm: 15, better: 'higher' })), true);
  assert.equal(isAlarm(number({ value: 14 })), false);
});

test('each number’s latest value and date are its latest daily report', () => {
  for (const row of numbers) {
    const latest = historyOf(rows, row).at(-1);
    assert.deepEqual([row.fields.value, row.fields['reported-on']], [latest.fields.value, latest.fields['reported-on']], row.fields.name);
  }
  assert.deepEqual(numbers.filter((row) => isMissing(row, TODAY)).map((row) => row.fields.name), ['Parcels shipped yesterday']);
});

test('a conflict’s gap comes from the two numbers it links to', () => {
  const byTitle = (text) => conflicts.find((row) => row.fields.title.includes(text));
  assert.equal(gap(rows, byTitle('12 orders')).difference, 4);
  assert.equal(gap(rows, byTitle('621 people')).difference, 13);
  assert.equal(gap(rows, byTitle('¥1,240,000')).difference, byTitle('¥1,240,000').fields.money, 'the money in it is the gap itself');
  assert.equal(gap(rows, byTitle('Harbour lamp')), null, 'no linked numbers, no gap');
});

test('overview: 5 open conflicts, 3 for the owner, 1 number missing', () => {
  const m = overviewMetrics(rows, TODAY);
  assert.deepEqual([m.numbers, m.departments, m.conflicts, m.money, m.owner, m.missing, m.alarms], [15, 9, 5, 2782420, 3, 1, 2]);
  assert.deepEqual(frontPage(rows).map((row) => row.fields.name), ['Cash in the bank', 'Store sales yesterday', 'Online sales yesterday', 'Complaints yesterday']);
});

test('attention: the owner’s conflicts first by money, then the rest, then alarms, then missing', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['owner', 'owner', 'owner', 'conflict', 'conflict', 'alarm', 'alarm', 'missing']);
  assert.deepEqual(items.slice(0, 3).map((item) => item.record.fields.money), [1294920, 530000, 504000]);
  assert.equal(needsOwner({ fields: { status: 'settled', question: 'x' } }), false);
});

test('today’s brief agrees with the board, and its sales add up', () => {
  const m = overviewMetrics(rows, TODAY);
  const brief = latestBrief(rows);
  assert.deepEqual([brief.fields['open-conflicts'], brief.fields.money], [m.conflicts, m.money]);
  const sold = named('Store sales yesterday').fields.value + named('Online sales yesterday').fields.value;
  assert.ok(brief.fields.body.includes(`¥${sold.toLocaleString('en-US')}`));
});

test('both languages hold the same rows and the same message keys', () => {
  const en = demoRecordsFor('en'), zh = demoRecordsFor('zh-CN');
  for (const key of Object.keys(en)) {
    assert.deepEqual(en[key].map((row) => row.key), zh[key].map((row) => row.key));
    for (const [index, row] of en[key].entries()) assert.deepEqual(Object.keys(row.fields), Object.keys(zh[key][index].fields), row.key);
  }
  assert.ok(Object.values(en).flat().every((row) => !/[一-鿿]/.test(JSON.stringify(row.fields))), 'no Chinese in the English rows');
  assert.match(demoRecords.numbers[0].fields.name, /[一-鿿]/, 'a fresh install opens in Chinese');
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'reports');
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
