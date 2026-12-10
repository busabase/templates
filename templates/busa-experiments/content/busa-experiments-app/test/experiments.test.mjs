import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import {
  attentionItems, byBoard, iceScore, isOverrun, isReady, isStalled, missingLearning, outcomeOf, overviewMetrics, proposal,
  relationIds, safeDisplay, sampleProgress, testResult,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');

const rows = demoRows();
const experiments = rows.filter((row) => row.baseKey === 'experiments');
const byName = (prefix) => experiments.find((row) => row.fields.name.startsWith(prefix));
const experiment = (fields) => ({ id: 'x', baseKey: 'experiments', fields });
const TODAY = appConfig.asOf;
const COUNTS = ['control-visitors', 'control-conversions', 'variant-visitors', 'variant-conversions'];
const linked = (baseKey, id) => rows.filter((row) => row.baseKey === baseKey && relationIds(row.fields.experiment).includes(id));

test('the z-test matches a worked example', () => {
  // 200/1000 vs 250/1000: pooled 0.225, z ≈ 2.687, two-sided p ≈ 0.0072.
  const result = testResult(experiment({ 'control-visitors': 1000, 'control-conversions': 200, 'variant-visitors': 1000, 'variant-conversions': 250 }));
  assert.equal(result.lift.toFixed(2), '0.25');
  assert.ok(Math.abs(result.z - 2.687) < 0.01, `z ${result.z}`);
  assert.ok(Math.abs(result.p - 0.0072) < 0.0005, `p ${result.p}`);
  assert.equal(result.significant, true);
  assert.equal(testResult(experiment({ 'control-visitors': 1000, 'control-conversions': 200, 'variant-visitors': 1000, 'variant-conversions': 210 })).significant, false);
  assert.equal(testResult(experiment({})), null, 'no users, no result');
});

test('ICE is the average of impact, confidence and ease, and every sample agrees', () => {
  assert.equal(iceScore(experiment({ impact: 7, confidence: 6, ease: 7 })), 6.7);
  assert.equal(iceScore(experiment({ impact: 7 })), null);
  for (const row of experiments) assert.equal(row.fields.ice, iceScore(row), row.fields.name);
});

test('each experiment’s counts are its latest reading', () => {
  for (const row of experiments) {
    const latest = linked('readings', row.id).sort((a, b) => b.fields['recorded-on'].localeCompare(a.fields['recorded-on']))[0];
    if (!latest) continue;
    for (const slug of COUNTS) assert.equal(row.fields[slug], latest.fields[slug], `${row.fields.name} ${slug}`);
  }
});

test('each learning’s result matches the test, and decided experiments with a learning are the ones the board does not flag', () => {
  for (const learning of rows.filter((row) => row.baseKey === 'learnings')) {
    const target = experiments.find((row) => relationIds(learning.fields.experiment).includes(row.id));
    assert.equal(learning.fields.result, outcomeOf(target), learning.fields.title);
    assert.equal(target.fields.stage, 'decided');
  }
  assert.deepEqual(experiments.filter((row) => missingLearning(rows, row)).map((row) => row.fields.name), ['Template gallery on the empty state']);
});

test('shipped decisions are significant wins, killed ones are not wins', () => {
  for (const row of experiments.filter((item) => item.fields.decision)) {
    if (row.fields.decision === 'ship') assert.equal(outcomeOf(row), 'won', row.fields.name);
    else assert.notEqual(outcomeOf(row), 'won', row.fields.name);
  }
});

test('ready, overrun and stalled follow the sample and the dates', () => {
  assert.equal(isReady(byName('Three-step')), true);
  assert.equal(isReady(byName('Default the pricing')), false);
  assert.equal(isOverrun(byName('Day-3 email'), TODAY), true, 'ended Nov 26 at 85% of sample');
  assert.equal(isOverrun(byName('Default the pricing'), TODAY), false, 'ends Dec 4');
  assert.equal(isStalled(byName('14-day trial'), TODAY), true, 'ended Nov 9');
  assert.equal(isStalled(byName('AI summary paywall'), TODAY), false, 'ended Nov 23, inside 7 days');
  assert.equal(sampleProgress(byName('Day-3 email')), 5080 / 6000, 'the smaller arm counts');
});

test('the rule proposes wait, ship, iterate or kill', () => {
  assert.equal(proposal(byName('One-click Google')), 'wait', 'under sample, even if ahead');
  assert.equal(proposal(byName('Three-step')), 'ship');
  assert.equal(proposal(byName('Show the per-seat')), 'kill');
  assert.equal(proposal(byName('14-day trial')), 'iterate', 'flat but positive at full sample');
});

test('overview: running, ready, win rate and backlog', () => {
  const metrics = overviewMetrics(rows, TODAY);
  assert.deepEqual([metrics.total, metrics.running, metrics.ready, metrics.overrun, metrics.analyzing], [17, 5, 1, 1, 2]);
  assert.deepEqual([metrics.decided, metrics.shipped, metrics.winRate, metrics.backlog], [6, 3, 50, 4]);
  assert.equal(metrics.topIdea.fields.name, 'Chrome extension prompt after the first meeting');
});

test('attention: ready to call, past end, stalled, missing learning, the draft', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['ready', 'overrun', 'stalled', 'no-learning', 'draft']);
});

test('the board puts running experiments first, ready ones on top, decided last', () => {
  const ordered = [...experiments].sort(byBoard);
  assert.equal(ordered[0].fields.name, 'Three-step onboarding checklist');
  assert.equal(ordered.at(-1).fields.stage, 'decided');
});

test('the latest review agrees with the board', () => {
  const metrics = overviewMetrics(rows, TODAY);
  const latest = rows.filter((row) => row.baseKey === 'reviews').sort((a, b) => b.fields['period-end'].localeCompare(a.fields['period-end']))[0];
  assert.equal(latest.fields.status, 'draft');
  assert.deepEqual([latest.fields['running-count'], latest.fields['ready-count'], latest.fields['decided-count'], latest.fields['win-rate']], [metrics.running, metrics.ready, metrics.decided, metrics.winRate]);
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'readings');
  const page = demoPage(rows, { ...source, limit: 5 }, TODAY);
  assert.equal(page.records.length, 5);
  assert.equal(page.nextCursor, 'demo');
  const dates = page.records.map((row) => row.fields['recorded-on']);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('display never shows a raw id and markdown escapes HTML', () => {
  assert.equal(safeDisplay('see recabc123def456ghi'), 'see -');
  assert.doesNotMatch(renderMarkdown('<script>alert(1)</script> [x](javascript:alert(1))'), /<script|href="javascript/);
});

test('live provider refuses to guess when the install is incomplete', async () => {
  const client = { nodes: { list: async () => [] } };
  await assert.rejects(createLiveProvider(client).getState(), /SETUP_CONFLICT|SCHEMA/);
});
