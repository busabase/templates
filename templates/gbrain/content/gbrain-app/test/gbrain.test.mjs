import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { messages } from '../app/js/messages.js';
import {
  attentionItems, briefFor, changes, hasNoSource, isLate, isUnlogged, overviewMetrics, pagesOf, replacementOf, safeDisplay, upcoming,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');
const { demoRecords, demoRecordsFor } = await import('../app/js/demo-data.js');
const { createContext, detailHtml, overviewHtml } = await import('../app/js/screens.js');

const rows = demoRows('en');
const TODAY = appConfig.asOf;
const named = (baseKey, slug, value) => rows.find((row) => row.baseKey === baseKey && row.fields[slug] === value);
const texts = (list) => list.map((row) => row.fields.statement);
const make = (fields) => ({ id: 'x', baseKey: 'facts', fields });
const haichuan = named('companies', 'name', 'Haichuan Home');

test('the next meeting is the nearest planned one', () => {
  assert.deepEqual(upcoming(rows, TODAY).map((row) => row.fields.on), ['2026-12-29', '2027-01-06', '2027-01-08', '2027-01-12']);
});

test('the brief for Haichuan: 7 things, each with its meeting', () => {
  const brief = briefFor(rows, haichuan, TODAY, upcoming(rows, TODAY)[0]);
  assert.deepEqual([brief.decisions.length, brief.ours.length, brief.theirs.length, brief.toConfirm.length], [3, 2, 1, 1]);
  assert.deepEqual([brief.known, brief.cited, brief.changed, brief.past.length, brief.gaps.length], [7, 7, 2, 3, 0]);
  assert.equal(texts(brief.ours)[0], 'Bring the new coffee table sample', 'the late promise comes first');
});

test('a replaced decision is never given as the current one', () => {
  for (const company of rows.filter((row) => row.baseKey === 'companies')) {
    assert.ok(briefFor(rows, company, TODAY).decisions.every((row) => row.fields.status === 'current'));
  }
  assert.ok(!texts(briefFor(rows, haichuan, TODAY).decisions).includes('Deposit 30%'));
  assert.deepEqual(changes(rows).map((pair) => [pair.old.fields.statement, pair.now.fields.statement])[0], ['Deposit 30%', 'Deposit 20%, balance before shipping']);
});

test('a decision that changed twice shows the newest one', () => {
  const [first, second] = ['Deposit 30%', 'Deposit 20%, balance before shipping'].map((value) => named('facts', 'statement', value));
  const third = { id: 'third', baseKey: 'facts', fields: { ...second.fields, statement: 'Deposit 15%', 'recorded-on': '2026-12-26' } };
  const later = [...rows.filter((row) => row !== second), { ...second, fields: { ...second.fields, status: 'replaced', 'replaced-by': [third.id] } }, third];
  assert.equal(replacementOf(later, first).id, third.id);
  const deposits = changes(later).filter((pair) => pair.old.fields.statement.startsWith('Deposit'));
  assert.deepEqual(deposits.map((pair) => [pair.old.id, pair.now.id]), [[second.id, third.id]]);
});

test('gaps are said out loud: a new person, old notes, a fact with no source', () => {
  const next = upcoming(rows, TODAY);
  const types = (name, meeting) => briefFor(rows, named('companies', 'name', name), TODAY, meeting).gaps.map((gap) => gap.type);
  assert.deepEqual(types('Beichen Hotels', next[1]), ['new-person']);
  assert.deepEqual(types('Qingshan Capital', next[3]), ['stale']);
  assert.deepEqual(types('Lanxi Studio', null), ['no-source']);
});

test('late means an open promise past its date', () => {
  assert.equal(isLate(make({ kind: 'we-promised', status: 'current', 'due-on': '2026-12-27' }), TODAY), true);
  assert.equal(isLate(make({ kind: 'we-promised', status: 'current', 'due-on': TODAY }), TODAY), false, 'due today is not late yet');
  assert.equal(isLate(make({ kind: 'we-promised', status: 'done', 'due-on': '2026-12-01' }), TODAY), false);
  assert.equal(isLate(make({ kind: 'decision', status: 'current', 'due-on': '2026-12-01' }), TODAY), false);
  assert.equal(hasNoSource(make({ status: 'proposed' })), true);
});

test('a planned meeting whose day has passed asks for its notes', () => {
  const meeting = upcoming(rows, TODAY)[0];
  assert.equal(isUnlogged(meeting, TODAY), false);
  assert.equal(isUnlogged(meeting, '2026-12-30'), true);
  assert.ok(attentionItems(rows, '2026-12-30').some((item) => item.record.id === meeting.id && item.reason === 'unlogged'));
});

test('attention: our late promises, theirs, no source, then what waits for a yes', () => {
  assert.deepEqual(attentionItems(rows, TODAY).map((item) => item.reason), ['ours', 'ours', 'theirs', 'theirs', 'nosource', 'confirm', 'confirm']);
});

test('overview numbers', () => {
  assert.deepEqual(overviewMetrics(rows, TODAY), { companies: 6, people: 9, meetings: 11, planned: 4, ours: 5, oursLate: 2, theirs: 5, theirsLate: 2, kept: 24, cited: 23, toConfirm: 3, changed: 5 });
});

test('every screen renders in both languages with no undefined text', () => {
  for (const locale of ['en', 'zh-CN']) {
    const records = demoRows(locale);
    const ctx = createContext({ locale, messages, records, asOf: TODAY, route: {} });
    const html = Object.values(overviewHtml(ctx)).join('') + records.map((row) => detailHtml(ctx, row)).join('');
    assert.doesNotMatch(html, /undefined|\[object|NaN/);
  }
});

test('every sourced fact carries its exact words, and people rows hold nothing private', () => {
  for (const row of rows.filter((item) => item.baseKey === 'facts' && !hasNoSource(item))) assert.ok(row.fields.quote, row.fields.statement);
  const fields = appConfig.bases.find((base) => base.key === 'people').fields.map((field) => field.slug);
  for (const slug of ['phone', 'email', 'birthday', 'family', 'address']) assert.ok(!fields.includes(slug), slug);
});

test('both languages hold the same rows and the same message keys', () => {
  const en = demoRecordsFor('en'), zh = demoRecordsFor('zh-CN');
  for (const key of Object.keys(en)) {
    assert.deepEqual(en[key].map((row) => row.key), zh[key].map((row) => row.key));
    for (const [index, row] of en[key].entries()) assert.deepEqual(Object.keys(row.fields), Object.keys(zh[key][index].fields), row.key);
  }
  assert.ok(Object.values(en).flat().every((row) => !/[一-鿿]/.test(JSON.stringify(row.fields))), 'no Chinese in the English rows');
  assert.deepEqual(demoRecords, en, 'a fresh install opens in English');
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
});

test('every page, bet and answer says where it came from, and the brief lists what is in use', () => {
  const of = (key) => rows.filter((row) => row.baseKey === key);
  for (const row of [...of('pages'), ...of('takes')]) assert.ok(row.fields.source || row.fields.meeting, JSON.stringify(row.fields));
  for (const row of of('questions')) assert.ok(row.fields.source, row.fields.question);
  for (const row of [...of('projects'), ...of('pages')]) assert.match(row.fields.timeline, /^- \d{4}-\d{2}-\d{2}/, row.fields.title);
  assert.deepEqual(pagesOf(rows, haichuan).map((row) => row.fields.title), ['Haichuan 2027 contract', 'Tiered prices beat one flat discount']);
});

test('a view or a bet never counts as a decision', () => {
  assert.ok(briefFor(rows, haichuan, TODAY).decisions.every((row) => row.baseKey === 'facts'));
  assert.deepEqual(appConfig.bases.find((base) => base.key === 'takes').fields.find((item) => item.slug === 'status').options.choices.map((choice) => choice.id), ['open', 'right', 'wrong', 'partly']);
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'facts');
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
