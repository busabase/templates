import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { messages } from '../app/js/messages.js';
import {
  aboveThreshold, attentionItems, collectedBefore, commissionOf, confirmDay, daysUnconfirmed, entriesOf, heldFor, isHeldLong, isQuestioned, latestReview, overviewMetrics, planOf, safeDisplay, settlingMonth, sharedMoney, splitTotal, stateOf, statementTotals,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');
const { demoRecords, demoRecordsFor } = await import('../app/js/demo-data.js');
const { createContext, workingText } = await import('../app/js/screens.js');

const rows = demoRows('en');
const TODAY = appConfig.asOf;
const of = (key) => rows.filter((row) => row.baseKey === key);
const entry = (fields) => ({ id: 'x', baseKey: 'entries', fields: { state: 'payable', share: 100, ...fields } });
const tiered = { fields: { rate: 1.5, threshold: 800000, 'higher-rate': 2.2 } };

test('commission is money × share × rate, negative for returned goods, nothing without a rule', () => {
  assert.equal(commissionOf(entry({ money: 420000, rate: 1.5 }), tiered), 6300);
  assert.equal(commissionOf(entry({ money: 360000, share: 50, rate: 2 }), { fields: { rate: 2 } }), 3600);
  assert.equal(commissionOf(entry({ money: -26000, rate: 1.5, state: 'clawback' }), tiered), -390);
  assert.equal(commissionOf(entry({ money: 88000 }), null), null);
});

test('only the part above the threshold is at the higher rate', () => {
  assert.equal(aboveThreshold(tiered, 0, 800000), 0, 'reaching the threshold is not passing it');
  assert.equal(aboveThreshold(tiered, 730000, 214000), 144000, 'the line that crosses it is cut in two');
  assert.equal(aboveThreshold(tiered, 900000, 50000), 50000, 'past it, the whole line');
  assert.equal(aboveThreshold({ fields: { rate: 3 } }, 5000000, 100), 0, 'a rule without a threshold has one rate');
  assert.equal(commissionOf(entry({ money: 214000, above: 144000, rate: 1.5 }), tiered), 70000 * 0.015 + 144000 * 0.022);
});

test('every sample line’s commission and threshold part work out from its rule', () => {
  for (const statement of of('statements')) {
    const before = new Map();
    for (const row of entriesOf(rows, statement)) {
      const plan = planOf(rows, row);
      assert.equal(row.fields.commission ?? null, commissionOf(row, plan), row.fields.title);
      if (!plan) continue;
      assert.equal(row.fields.rate, plan.fields.rate, row.fields.title);
      if (row.fields.state === 'held' || row.fields.money < 0) continue;
      const so = before.get(plan.id) || 0;
      assert.equal(row.fields.above || 0, aboveThreshold(plan, so, sharedMoney(row)), row.fields.title);
      assert.equal(collectedBefore(rows, row), so, row.fields.title);
      before.set(plan.id, so + sharedMoney(row));
      assert.equal(row.fields.on.slice(0, 7), statement.fields.month.slice(0, 7), 'the money arrived in the month of the statement');
    }
  }
});

test('each statement is the sum of its lines', () => {
  for (const row of of('statements')) {
    const totals = statementTotals(rows, row);
    assert.deepEqual([row.fields.earned, row.fields['clawed-back'], row.fields['to-pay'], row.fields.unsettled, row.fields.held], [totals.earned, totals.back, totals.toPay, totals.unsettled, totals.held], row.fields.title);
    assert.equal(row.fields['to-pay'], row.fields.earned - row.fields['clawed-back']);
  }
});

test('overview settles the oldest unpaid month: ¥105,828 − ¥1,002 = ¥104,826, ¥8,480 not settled, ¥61,010 held', () => {
  assert.equal(settlingMonth(rows), '2026-11-01');
  const m = overviewMetrics(rows, TODAY);
  assert.deepEqual([m.earned, m.back, m.toPay, m.unsettled, m.held, m.confirmed, m.statements, m.late, m.running, m.runningMonths], [105828, 1002, 104826, 8480, 61010, 1, 6, 3, 25994, ['2026-12-01']]);
  assert.equal(overviewMetrics(rows, '2026-12-25').late, 0, 'the settlement day itself is not late');
  assert.equal(confirmDay('2026-11-01'), '2026-12-25');
  assert.equal(confirmDay('2026-12-01'), '2027-01-25');
});

test('held is counted from delivery and is too long after day 90', () => {
  const held = (on) => entry({ state: 'held', on });
  assert.equal(heldFor(held('2026-09-29'), TODAY), 90);
  assert.equal(isHeldLong(held('2026-09-29'), TODAY), false);
  assert.equal(isHeldLong(held('2026-09-28'), TODAY), true);
  assert.equal(isHeldLong(entry({ on: '2026-01-01' }), TODAY), false, 'only held lines wait');
});

test('the shares of one order have to make 100%', () => {
  const by = (text) => of('entries').find((row) => row.fields.title.startsWith(text));
  assert.equal(splitTotal(rows, by('Minjiang')), 100);
  assert.equal(splitTotal(rows, by('Rongcheng')), 110);
  assert.equal(splitTotal(rows, by('Lanwan')), 100);
});

test('attention: questions, no rule, splits, late statements, held too long; each once', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['question', 'question', 'norule', 'split', 'late', 'late', 'late', 'late', 'late', 'held', 'held', 'held', 'held']);
  assert.deepEqual(items.map((item) => item.record.fields.title.split(' · ')[0]), ['Xingyu Boutique Hotels', 'Hengxin Construction', 'Shiguang Coffee', 'Rongcheng Home', 'Fang Hao', 'Luo Bin', 'He Jing', 'Song Jia', 'Zhou Kai', 'Yunqi Hotel Group', 'Haitang Bay Resort', 'Beichen Decoration', 'Chenghai Home Mall']);
  assert.equal(items.filter((item) => item.reason === 'late').length, of('statements').filter((row) => daysUnconfirmed(row, TODAY)).length, 'every late statement is listed');
  assert.equal(new Set(items.map((item) => item.record.id)).size, items.length);
});

test('a question, a missing rule or a wrong split keeps a line out of what is paid', () => {
  for (const row of of('entries')) assert.equal(row.fields.state, stateOf(rows, row), row.fields.title);
  const line = (fields) => stateOf([], { id: 'x', baseKey: 'entries', fields: { state: 'payable', share: 100, plan: ['p'], ...fields } });
  assert.equal(line({}), 'unsettled', 'shares that cannot be checked are not settled');
  const alone = entry({ plan: ['p'], order: 'o', on: '2026-11-01' });
  assert.equal(stateOf([alone], alone), 'payable');
  for (const fields of [{ question: 'Why?' }, { plan: [] }, { share: 60 }]) { const row = entry({ ...alone.fields, ...fields }); assert.equal(stateOf([row], row), 'unsettled', JSON.stringify(fields)); }
  const answered = entry({ ...alone.fields, question: 'Why?', answer: 'Because.' });
  assert.equal(stateOf([answered], answered), 'payable');
});

test('app copy never replaces the skeleton’s own words, except whose rows these are', () => {
  assert.deepEqual([messages.en.back, messages['zh-CN'].back, messages.en.close, messages.en.open, messages.en.all], ['Back', '返回', 'Close', 'Open navigation', 'All']);
});

test('an answered question is closed, and a statement is questioned exactly when a line on it is open', () => {
  for (const row of of('statements')) assert.equal(row.fields.status === 'questioned', entriesOf(rows, row).some(isQuestioned), row.fields.title);
  assert.ok(of('entries').some((row) => row.fields.question && row.fields.answer));
});

test('the working on screen is the arithmetic a person can redo', () => {
  const ctx = createContext({ locale: 'en', messages, records: rows, asOf: TODAY, route: {}, totals: {} });
  const text = (start) => { const row = of('entries').find((item) => item.fields.title.startsWith(start)); return workingText(ctx, row, planOf(rows, row)); };
  assert.equal(text('Donghu'), '¥70,000 × 1.5% + ¥144,000 × 2.2%');
  assert.equal(text('Minjiang'), '¥360,000 × 50% × 2%');
  assert.equal(text('Xingyu'), '¥96,000 × 2.8%', 'wholly above the threshold');
  assert.equal(text('Shiguang'), '¥88,000 × ?', 'no rule, no rate');
});

test('this month’s note agrees with the board', () => {
  const m = overviewMetrics(rows), review = latestReview(rows);
  assert.deepEqual([review.fields.month, review.fields['to-pay'], review.fields.unsettled, review.fields.held, review.fields['clawed-back']], [m.month, m.toPay, m.unsettled, m.held, m.back]);
});

test('both languages hold the same rows and the same message keys', () => {
  const en = demoRecordsFor('en'), zh = demoRecordsFor('zh-CN');
  for (const key of Object.keys(en)) {
    assert.deepEqual(en[key].map((row) => row.key), zh[key].map((row) => row.key));
    for (const [index, row] of en[key].entries()) assert.deepEqual(Object.keys(row.fields), Object.keys(zh[key][index].fields), row.key);
  }
  assert.ok(Object.values(en).flat().every((row) => !/[一-鿿]/.test(JSON.stringify(row.fields))), 'no Chinese in the English rows');
  assert.match(demoRecords.plans[0].fields.name, /[一-鿿]/, 'a fresh install opens in Chinese');
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'entries');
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
