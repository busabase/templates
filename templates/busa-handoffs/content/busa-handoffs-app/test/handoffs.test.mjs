import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { messages } from '../app/js/messages.js';
import {
  approvedShare, attentionItems, byHands, canHandOver, currentStop, daysHeld, daysWaited, isStuck, overviewMetrics, safeDisplay, stopsOf,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');
const { demoRecords, demoRecordsFor } = await import('../app/js/demo-data.js');

const rows = demoRows('en');
const TODAY = appConfig.asOf;
const jobs = rows.filter((row) => row.baseKey === 'jobs');
const named = (title) => rows.find((row) => row.fields.title === title);
const stop = (fields) => ({ id: 'x', baseKey: 'handoffs', fields: { need: 'work', 'received-on': '2026-12-10', ...fields } });

test('a job is stuck once it sits longer than its kind of handoff should', () => {
  assert.equal(isStuck(stop({ need: 'decision', 'received-on': '2026-12-13' }), TODAY), false, 'one day to decide');
  assert.equal(isStuck(stop({ need: 'decision', 'received-on': '2026-12-12' }), TODAY), true);
  assert.equal(isStuck(stop({ need: 'information', 'received-on': '2026-12-12' }), TODAY), false, 'two days to answer');
  assert.equal(isStuck(stop({ 'received-on': '2026-12-11' }), TODAY), false, 'three days to do the work');
  assert.equal(isStuck(stop({ 'finished-on': '2026-12-14' }), TODAY), false, 'passed on is not stuck');
  assert.equal(daysHeld(stop({ 'finished-on': '2026-12-12' }), TODAY), 2);
});

test('every job in hand is in exactly one pair of hands; a finished job in none', () => {
  for (const job of jobs) {
    const open = stopsOf(rows, job).filter((item) => !item.fields['finished-on']);
    assert.equal(open.length, job.fields.status === 'moving' ? 1 : 0, job.fields.title);
    if (job.fields['done-on']) assert.equal(stopsOf(rows, job).at(-1).fields['finished-on'], job.fields['done-on'], job.fields.title);
  }
});

test('stops run in order: nobody receives a job before the one before passed it on', () => {
  for (const job of jobs) {
    const stops = stopsOf(rows, job);
    assert.ok(stops[0].fields['received-on'] >= job.fields['started-on'], job.fields.title);
    stops.slice(1).forEach((item, index) => assert.ok(item.fields['received-on'] >= stops[index].fields['finished-on'], `${job.fields.title} stop ${index + 2}`));
  }
});

test('overview: 9 of 14 stuck, most of them with the owner', () => {
  const m = overviewMetrics(rows, TODAY);
  assert.deepEqual([m.moving, m.stuck, m.value, m.decisions, m.done], [14, 9, 6586000, 5, 3]);
  assert.deepEqual([m.most.person, m.most.stuck, m.most.value], ['Shen Guodong (owner)', 5, 4522000]);
  assert.equal(byHands(rows, TODAY).reduce((total, entry) => total + entry.jobs.length, 0), 14);
});

test('a decision is handed over only when asked often and nearly always approved', () => {
  assert.equal(canHandOver(named('Wholesale discounts')), true);
  assert.equal(canHandOver(named('New products')), true, '45 of 46');
  assert.equal(canHandOver(named('Payments over ¥50,000')), false, 'kept on purpose, and 4 of 37 were refused');
  assert.equal(canHandOver({ fields: { status: 'suggested', asked: 5, approved: 5 } }), false, 'too few to tell');
  assert.equal(approvedShare({ fields: {} }), null);
  assert.equal(daysWaited(named('Wholesale discounts')), 607);
  assert.equal(overviewMetrics(rows, TODAY).daysWaited, 1425);
});

test('attention: decisions first, longest wait first; then stuck work; then what to hand over', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), [...Array(5).fill('decide'), ...Array(4).fill('stuck'), ...Array(3).fill('hand-over')]);
  assert.equal(items[0].record.fields.title, 'Say yes or no to the lease');
  assert.ok(items.slice(0, 5).every((item) => item.record.fields.brief && item.record.fields.advice), 'every waiting decision has a brief and advice');
});

test('the latest weekly page agrees with the board', () => {
  const m = overviewMetrics(rows, TODAY);
  const latest = rows.filter((row) => row.baseKey === 'weeklies').sort((a, b) => b.fields['week-end'].localeCompare(a.fields['week-end']))[0];
  assert.deepEqual([latest.fields.finished, latest.fields.stuck, latest.fields['money-stuck']], [m.done, m.stuck, m.value]);
  assert.equal(currentStop(rows, named('Lease for the new Suzhou store')).fields.need, 'decision');
});

test('both languages hold the same rows and the same message keys', () => {
  const en = demoRecordsFor('en'), zh = demoRecordsFor('zh-CN');
  for (const key of Object.keys(en)) {
    assert.deepEqual(en[key].map((row) => row.key), zh[key].map((row) => row.key));
    for (const [index, row] of en[key].entries()) assert.deepEqual(Object.keys(row.fields), Object.keys(zh[key][index].fields), row.key);
  }
  assert.ok(Object.values(en).flat().every((row) => !/[一-鿿]/.test(JSON.stringify(row.fields))), 'no Chinese in the English rows');
  assert.match(demoRecords.jobs[0].fields.title, /[一-鿿]/, 'a fresh install opens in Chinese');
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'handoffs');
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
