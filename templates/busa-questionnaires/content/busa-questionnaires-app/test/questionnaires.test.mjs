import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { messages } from '../app/js/messages.js';
import {
  addDays, attentionItems, basisOf, blockOf, byPerson, proofState, citedBy, flagOf, isUsable, latestReview, openQuestionnaires, overviewMetrics, progress, questionsOf, safeDisplay,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');
const { demoRecords, demoRecordsFor } = await import('../app/js/demo-data.js');
const { createContext, detailHtml, overviewHtml, tableHtml } = await import('../app/js/screens.js');

const rows = demoRows('en');
const TODAY = appConfig.asOf;
const of = (key) => rows.filter((row) => row.baseKey === key);
const form = (text) => of('questionnaires').find((row) => row.fields.title.startsWith(text));
const answer = (fields) => ({ id: 'an', baseKey: 'answers', fields: { status: 'approved', ...fields } });
const build = (fields, statuses, library = answer({})) => {
  const row = { id: 'qn', baseKey: 'questionnaires', fields: { status: 'answering', questions: statuses.length, ...fields } };
  return [row, [row, library, ...statuses.map((status, index) => ({ id: `q${index}`, baseKey: 'questions', fields: { status, questionnaire: ['qn'], basis: status === 'no-basis' ? [] : ['an'] } }))]];
};

test('an answer may be quoted only while approved and not past its review date', () => {
  assert.equal(isUsable(answer({ 'review-by': TODAY }), TODAY), true, 'the review day itself is not over');
  assert.equal(isUsable(answer({ 'review-by': addDays(TODAY, -1) }), TODAY), false);
  assert.equal(isUsable(answer({ status: 'draft' }), TODAY), false);
  assert.equal(isUsable(answer({ status: 'retired' }), TODAY), false);
});

test('a certificate is expired the day after its date and flagged from 30 days before', () => {
  const at = (days) => proofState(answer({ 'evidence-expires': addDays(TODAY, days) }), TODAY);
  assert.deepEqual([-1, 0, 30, 31].map(at), ['expired', 'expiring', 'expiring', '']);
  assert.equal(proofState(answer({}), TODAY), '');
});

test('may miss its date: more unconfirmed questions than days left × 2', () => {
  const risk = (days, statuses, fields = {}) => { const [row, all] = build({ 'due-on': addDays(TODAY, days), ...fields }, statuses); return progress(all, row, TODAY); };
  assert.equal(risk(1, ['drafted', 'drafted']).atRisk, false);
  assert.equal(risk(1, ['drafted', 'drafted', 'no-basis']).atRisk, true);
  assert.equal(risk(0, ['drafted']).atRisk, true, 'due today with one to go');
  assert.equal(risk(0, ['confirmed']).atRisk, false);
  assert.equal(risk(-1, ['drafted']).late, true);
  assert.equal(risk(-1, ['confirmed'], { status: 'sent' }).late, false);
  assert.equal(risk(1, ['confirmed'], { questions: 4 }).atRisk, true, 'questions not entered count as unconfirmed');
});

test('ready only when every question is entered and confirmed and no proof has expired', () => {
  const ready = (statuses, library, fields = {}) => { const [row, all] = build({ 'due-on': addDays(TODAY, 5), ...fields }, statuses, library); return progress(all, row, TODAY).ready; };
  assert.equal(ready(['confirmed', 'confirmed']), true);
  assert.equal(ready(['confirmed', 'drafted']), false);
  assert.equal(ready(['confirmed'], undefined, { questions: 2 }), false, 'one not entered');
  assert.equal(ready(['confirmed'], answer({ 'evidence-expires': addDays(TODAY, -1) })), false);
  assert.equal(ready(['confirmed'], answer({ 'review-by': addDays(TODAY, -1) })), false);
  assert.equal(ready(['confirmed'], answer({ 'evidence-expires': addDays(TODAY, 5) })), true, 'expiring soon does not stop it');
  assert.equal(ready([]), false, 'a form with no questions is not ready');
});

test('a long questionnaire with only some rows loaded uses the counts kept on its row', () => {
  const [row, all] = build({ questions: 80, confirmed: 60, drafted: 15, 'no-basis': 5, 'due-on': addDays(TODAY, 20) }, ['confirmed', 'drafted']);
  const info = progress(all, row, TODAY);
  assert.deepEqual([info.total, info.confirmed, info.drafted, info.noBasis, info.missing], [80, 60, 15, 5, 0]);
});

test('sample counts are what the question rows add up to', () => {
  for (const row of openQuestionnaires(rows)) {
    const list = questionsOf(rows, row);
    const count = (status) => list.filter((item) => item.fields.status === status && !blockOf(rows, item, TODAY)).length;
    assert.deepEqual([row.fields.confirmed, row.fields.drafted, row.fields['no-basis'], row.fields.blocked], [...['confirmed', 'drafted', 'no-basis'].map(count), list.filter((item) => blockOf(rows, item, TODAY)).length], row.fields.title);
    assert.ok(list.length === row.fields.questions || (row.fields.status === 'new' && !list.length), row.fields.title);
    assert.deepEqual(list.map((item) => item.fields.number), list.map((_, index) => index + 1), 'in the customer’s order');
  }
  for (const row of of('questionnaires').filter((item) => item.fields.status === 'sent')) {
    assert.equal(row.fields.confirmed, row.fields.questions);
    assert.ok(row.fields['sent-on'] <= row.fields['due-on']);
  }
});

test('sample answers quote approved library words; with no basis there is no answer, only a person and a need', () => {
  for (const row of of('questions')) {
    const source = basisOf(rows, row);
    if (row.fields.status === 'no-basis') {
      assert.equal(source, null); assert.equal(row.fields['draft-answer'], undefined);
      assert.ok(row.fields.owner && row.fields.needs, row.fields.title);
    } else {
      assert.equal(source.fields.status, 'approved');
      assert.equal(row.fields['draft-answer'], source.fields.answer); assert.equal(row.fields.evidence, source.fields.evidence);
    }
  }
});

test('overview: 5 open, ¥7,870,000 waiting, 2 at risk with ¥4,180,000, 7 without basis', () => {
  const m = overviewMetrics(rows, TODAY);
  assert.deepEqual([m.open, m.value, m.atRisk, m.valueAtRisk, m.ready], [5, 7870000, 2, 4180000, 1]);
  assert.deepEqual([m.total, m.confirmed, m.drafted, m.noBasis, m.blocked, m.missing], [62, 21, 7, 7, 3, 24]);
  assert.equal(m.confirmed + m.drafted + m.noBasis + m.blocked + m.missing, m.total);
  assert.deepEqual(openQuestionnaires(rows).filter((row) => progress(rows, row, TODAY).atRisk).map((row) => row.id), [form('Yunqi').id, form('Nordhaven').id]);
  assert.equal(progress(rows, form('Wattle'), TODAY).ready, true);
});

test('expired proof flags every open question citing it, confirmed ones too', () => {
  const bsci = of('answers').find((row) => row.fields.title === 'Social audit report');
  const cited = citedBy(rows, bsci);
  assert.deepEqual(cited.map((row) => row.fields.status).sort(), ['confirmed', 'drafted']);
  assert.ok(cited.every((row) => flagOf(rows, row, TODAY) === 'expired'));
});

test('an answer on expired or unreviewed proof reads as not to be sent, with nothing to attach', () => {
  const ctx = createContext({ locale: 'en', messages, records: rows, asOf: TODAY, route: {} });
  for (const row of of('questions').filter((item) => item.fields['draft-answer'])) {
    const stopped = Boolean(blockOf(rows, row, TODAY));
    const html = detailHtml(ctx, row);
    assert.equal(html.includes('Do not send this answer'), stopped, row.fields.title);
    assert.equal(html.includes('Not to be attached'), stopped, row.fields.title);
    assert.equal(html.includes('Quoted from the library'), !stopped, row.fields.title);
  }
});

test('nothing resting on expired proof shows a bare Confirmed or Approved, in lists, related lists or its own page', () => {
  const ctx = createContext({ locale: 'en', messages, records: rows, asOf: TODAY, route: {} });
  const bsci = of('answers').find((row) => row.fields.title === 'Social audit report');
  const maple = of('questions').find((row) => row.fields.title.startsWith('Attach your latest social audit'));
  assert.equal(maple.fields.status, 'confirmed');
  assert.equal(blockOf(rows, maple, TODAY), 'expired');
  assert.equal(progress(rows, form('Maple'), TODAY).confirmed, 5, 'it no longer counts as confirmed');
  for (const html of [tableHtml(ctx, 'questions', [maple]), tableHtml(ctx, 'answers', [bsci]), detailHtml(ctx, bsci), detailHtml(ctx, maple)]) {
    assert.match(html, /xpired/); assert.doesNotMatch(html, />(Confirmed|Approved)</);
  }
  const sent = rows.map((row) => (row.id === form('Maple').id ? { ...row, fields: { ...row.fields, status: 'sent', 'sent-on': '2026-12-15' } } : row));
  assert.equal(blockOf(sent, maple, TODAY), '', 'a sent form keeps what was true that day');
  assert.match(detailHtml(createContext({ locale: 'en', messages, records: sent, asOf: TODAY, route: {} }), maple), /Sent Dec 15/);
});

test('people: unfinished questions by name, those with no basis first', () => {
  const people = byPerson(rows, TODAY);
  assert.equal(people.reduce((sum, item) => sum + item.noBasis.length, 0), 7);
  assert.equal(people.reduce((sum, item) => sum + item.drafted.length, 0), 7);
  assert.deepEqual(people.slice(0, 2).map((item) => [item.name, item.noBasis.length]), [['Liang Zhiyuan', 2], ['Shen Tao', 2]]);
});

test('attention runs from dates to proof to questions, each record once', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['risk', 'risk', 'expired', 'lapsed', ...Array(7).fill('nobasis'), 'expiring', 'ready']);
  assert.equal(new Set(items.map((item) => item.record.id)).size, items.length);
});

test('this week’s review agrees with the board', () => {
  const m = overviewMetrics(rows, TODAY);
  const review = latestReview(rows);
  assert.deepEqual([review.fields.day, review.fields['open-count'], review.fields['order-value'], review.fields['no-basis']], [TODAY, m.open, m.value, m.noBasis]);
});

test('screens render every record in both languages without raw ids or undefined', () => {
  for (const locale of ['en', 'zh-CN']) {
    const records = demoRows(locale);
    const ctx = createContext({ locale, messages, records, asOf: TODAY, route: {} });
    const html = [Object.values(overviewHtml(ctx)).join(''), ...records.map((row) => detailHtml(ctx, row))];
    for (const page of html) assert.doesNotMatch(page.replace(/<[^>]*>/g, ' '), /undefined|NaN|\[object|rec[a-z0-9]{15}/);
  }
  const empty = createContext({ locale: 'en', messages, records: [], asOf: TODAY, route: {} });
  assert.match(overviewHtml(empty).main, /No questionnaire is waiting/);
});

test('both languages hold the same rows and the same message keys', () => {
  const en = demoRecordsFor('en'), zh = demoRecordsFor('zh-CN');
  for (const key of Object.keys(en)) {
    assert.deepEqual(en[key].map((row) => row.key), zh[key].map((row) => row.key));
    for (const [index, row] of en[key].entries()) assert.deepEqual(Object.keys(row.fields), Object.keys(zh[key][index].fields), row.key);
  }
  assert.ok(Object.values(en).flat().every((row) => !/[一-鿿]/.test(JSON.stringify(row.fields))), 'no Chinese in the English rows');
  assert.match(demoRecords.answers[0].fields.title, /[一-鿿]/, 'a fresh install opens in Chinese');
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'questions');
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
