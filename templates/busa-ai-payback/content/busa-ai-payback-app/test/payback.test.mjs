import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { messages } from '../app/js/messages.js';
import {
  attentionItems, isLateFix, latestBills, nowSplit, overviewMetrics, payback, relationIds, safeDisplay, spendByDepartment, split, verdict,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');
const { demoRecords, demoRecordsFor } = await import('../app/js/demo-data.js');

const rows = demoRows('en');
const TODAY = appConfig.asOf;
const named = (name) => rows.find((row) => row.fields.name === name);
const work = (fields) => ({ id: 'x', baseKey: 'workflows', fields: { 'before-days': 10, 'before-hours': 10, 'now-days': 5, 'now-hours': 5, 'jobs-per-month': 10, 'hour-cost': 100, 'ai-cost': 1000, 'measured-on': TODAY, ...fields } });

test('a job’s days are working time plus waiting', () => {
  const part = split(8, 5);
  assert.equal(part.working, 0.625, '5 hours of an 8-hour day');
  assert.equal(part.working + part.waiting, 8);
  assert.equal(split(0.5, 8).waiting, 0, 'never below zero');
  assert.equal(split(null, 5), null);
});

test('payback is hours saved a month, at staff cost, less the AI bill', () => {
  assert.deepEqual(payback(work({})), { hours: 50, worth: 5000, net: 4000 });
  assert.equal(payback(work({ 'before-hours': null })), null);
});

test('the four verdicts', () => {
  assert.equal(verdict(work({}), TODAY), 'faster');
  assert.equal(verdict(work({ 'now-days': 8 }), TODAY), 'faster', 'exactly 20% sooner counts');
  assert.equal(verdict(work({ 'now-days': 9 }), TODAY), 'busy', 'fewer hours, finished no sooner');
  assert.equal(verdict(work({ 'ai-cost': 5000 }), TODAY), 'losing', 'break-even is not worth it');
  assert.equal(verdict(work({ 'measured-on': '2026-09-20' }), TODAY), 'unmeasured', 'timed too long ago');
  assert.equal(verdict(work({ 'before-days': null }), TODAY), 'unmeasured');
});

test('every workflow’s before and now are its latest timings', () => {
  for (const row of rows.filter((item) => item.baseKey === 'workflows')) {
    for (const [period, prefix] of [['before', 'before'], ['now', 'now']]) {
      const latest = rows.filter((item) => item.baseKey === 'timings' && item.fields.period === period && relationIds(item.fields.workflow).includes(row.id))
        .sort((a, b) => b.fields['timed-on'].localeCompare(a.fields['timed-on']))[0];
      assert.equal(row.fields[`${prefix}-days`] ?? null, latest?.fields.days ?? null, `${row.fields.name} ${period} days`);
      assert.equal(row.fields[`${prefix}-hours`] ?? null, latest?.fields.hours ?? null, `${row.fields.name} ${period} hours`);
    }
  }
});

test('overview: 4 faster, 4 busy, 2 losing, 2 untimed; spend no work accounts for', () => {
  const m = overviewMetrics(rows, TODAY);
  assert.deepEqual([m.total, m.faster, m.busy, m.losing, m.unmeasured], [12, 4, 4, 2, 2]);
  assert.deepEqual([m.spend, m.untied, m.hours, m.worth], [128600, 33800, 3698, 232791]);
  assert.deepEqual([m.seats, m.seatsUsed], [215, 140]);
  assert.equal(Math.round(m.busyWait * 100), 96);
  assert.equal(Math.round(nowSplit(named('Put a new product on sale')).waitShare * 100), 92);
});

test('bills: only the latest month counts, and departments add up to it', () => {
  const extra = { id: 'old', baseKey: 'bills', fields: { department: 'IT', 'billed-on': '2026-10-31', amount: 999 } };
  assert.equal(latestBills([...rows, extra]).rows.length, 16);
  assert.equal(spendByDepartment([...rows, extra]).reduce((total, row) => total + row.amount, 0), 128600);
});

test('attention: late fixes, then slow work nobody is on, then untimed work', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['late-fix', 'late-fix', 'busy', 'unmeasured', 'unmeasured']);
  assert.equal(items[2].record.fields.name, 'Hire a store clerk', 'the only busy work with no open fix');
  assert.equal(isLateFix({ fields: { status: 'done', 'due-date': '2020-01-01' } }, TODAY), false);
});

test('both languages hold the same rows and the same message keys', () => {
  const en = demoRecordsFor('en'), zh = demoRecordsFor('zh-CN');
  for (const key of Object.keys(en)) {
    assert.deepEqual(en[key].map((row) => row.key), zh[key].map((row) => row.key));
    for (const [index, row] of en[key].entries()) assert.deepEqual(Object.keys(row.fields), Object.keys(zh[key][index].fields), row.key);
  }
  assert.ok(en.workflows.every((row) => !/[一-鿿]/.test(JSON.stringify(row.fields))), 'no Chinese in the English rows');
  assert.match(demoRecords.workflows[0].fields.name, /[一-鿿]/, 'a fresh install opens in Chinese');
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'timings');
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
