import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { messages } from '../app/js/messages.js';
import {
  attentionItems, bondOut, bondOverdue, daysLeft, inHand, isAtRisk, latestReview, overviewMetrics, readiness, requirementFails, safeDisplay, winRate,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');
const { demoRecords, demoRecordsFor } = await import('../app/js/demo-data.js');

const rows = demoRows('en');
const TODAY = appConfig.asOf;
const tenders = rows.filter((row) => row.baseKey === 'tenders');
const named = (text) => tenders.find((row) => row.fields.title.includes(text));
const tender = (fields, id = 't') => ({ id, baseKey: 'tenders', fields });
const requirement = (fields) => ({ id: 'r', baseKey: 'requirements', fields: { tender: 't', ...fields } });
const section = (status) => ({ id: `s-${status}`, baseKey: 'sections', fields: { tender: 't', status } });

test('a requirement fails when we do not fully hold it, or it runs out before the opening', () => {
  const t = tender({ deadline: '2026-12-24', 'opening-on': '2026-12-28' });
  assert.equal(requirementFails([t], requirement({ have: 'yes' })), false);
  assert.equal(requirementFails([t], requirement({ have: 'partly' })), true);
  assert.equal(requirementFails([t], requirement({ have: 'no' })), true);
  assert.equal(requirementFails([t], requirement({ have: 'yes', 'expires-on': '2026-12-27' })), true, 'valid at the deadline is not enough');
  assert.equal(requirementFails([t], requirement({ have: 'yes', 'expires-on': '2026-12-28' })), false, 'valid on the opening day is enough');
});

test('a bid is at risk only when it is due soon and something is unfinished', () => {
  const due = (days, stage = 'preparing') => tender({ stage, deadline: ['2026-12-21', '2026-12-28', '2026-12-29'][days] });
  assert.equal(isAtRisk([due(1), section('done')], due(1), TODAY), false, 'all done, all met');
  const t = due(1);
  assert.equal(isAtRisk([t, section('review')], t, TODAY), true, 'in review is not done');
  assert.equal(isAtRisk([due(2), section('drafting')], due(2), TODAY), false, 'eight days out is not yet');
  assert.equal(isAtRisk([due(1, 'submitted'), section('drafting')], due(1, 'submitted'), TODAY), false, 'already bid');
  assert.equal(isAtRisk([due(0)], due(0), TODAY), true, 'due today and nobody split the work');
  assert.equal(daysLeft(due(1), TODAY), 7);
});

test('a bond is chased only when lost or dropped and still out 30 days after the opening', () => {
  const bond = (stage, opening, back = '') => tender({ stage, bond: 10000, 'bond-paid-on': '2026-10-01', 'bond-back-on': back, 'opening-on': opening });
  assert.equal(bondOverdue(bond('lost', '2026-11-20'), TODAY), true);
  assert.equal(bondOverdue(bond('lost', '2026-11-21'), TODAY), false, 'exactly 30 days is not yet');
  assert.equal(bondOverdue(bond('lost', '2026-10-01', '2026-11-01'), TODAY), false, 'already back');
  assert.equal(bondOverdue(bond('submitted', '2026-10-01'), TODAY), false, 'still waiting for the result');
  assert.equal(bondOut(tender({ bond: 10000 })), false, 'not paid yet is not out');
});

test('win rate counts results opened in the last 12 months, by count and by our price', () => {
  const rate = winRate(rows, TODAY);
  assert.deepEqual([rate.won, rate.decided, rate.wonMoney, rate.decidedMoney], [3, 8, 6216000, 16348000]);
  assert.deepEqual(rate.reasons, { price: 3, delivery: 1, 'past-projects': 1 });
  assert.equal(winRate([tender({ stage: 'won', 'opening-on': '2025-12-01', 'our-price': 1 })], TODAY).decided, 0, 'older than 12 months');
});

test('overview: 6 in hand, 2 due within a week and neither ready, ¥260,200 of bonds out', () => {
  const m = overviewMetrics(rows, TODAY);
  assert.deepEqual([m.inHand, m.budget, m.preparing, m.deciding, m.dueSoon, m.atRisk], [6, 13740000, 3, 2, 2, 2]);
  assert.deepEqual([m.bondsOut, m.bondsOverdue, m.overdueCount], [260200, 70000, 2]);
  assert.equal(m.next.fields.title, named('Shoreline').fields.title);
  assert.equal(m.nextMissing, 3);
  assert.equal(inHand(rows)[0].fields.title, named('Library').fields.title, 'a submitted bid sorts by its opening');
});

test('attention: at-risk bids by deadline, late sections, unmet requirements, then bonds by money', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['risk', 'risk', 'late', 'requirement', 'requirement', 'requirement', 'bond', 'bond']);
  assert.deepEqual(items.filter((item) => item.reason === 'bond').map((item) => item.record.fields.bond), [48000, 22000]);
  assert.ok(!items.some((item) => item.record.fields.requirement && /Rural/.test(item.record.fields.requirement)), 'a dropped tender is no longer chased');
  const shoreline = readiness(rows, named('Shoreline'));
  assert.deepEqual([shoreline.done, shoreline.sections.length, shoreline.met, shoreline.requirements.length], [1, 4, 4, 5]);
});

test('the latest weekly review agrees with the board', () => {
  const m = overviewMetrics(rows, TODAY);
  const review = latestReview(rows);
  assert.deepEqual([review.fields['in-hand'], review.fields['bonds-out']], [m.inHand, m.bondsOut]);
  for (const money of [m.budget, m.bondsOut, 48000, 22000]) assert.ok(review.fields.body.includes(`¥${money.toLocaleString('en-US')}`), money);
  assert.ok(review.fields.body.includes(`${m.rate.decided} results, ${m.rate.won} won`));
});

test('both languages hold the same rows and the same message keys', () => {
  const en = demoRecordsFor('en'), zh = demoRecordsFor('zh-CN');
  for (const key of Object.keys(en)) {
    assert.deepEqual(en[key].map((row) => row.key), zh[key].map((row) => row.key));
    for (const [index, row] of en[key].entries()) assert.deepEqual(Object.keys(row.fields), Object.keys(zh[key][index].fields), row.key);
  }
  assert.ok(Object.values(en).flat().every((row) => !/[一-鿿]/.test(JSON.stringify(row.fields))), 'no Chinese in the English rows');
  assert.match(demoRecords.tenders[0].fields.title, /[一-鿿]/, 'a fresh install opens in Chinese');
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages['zh-CN']).sort());
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'requirements');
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
