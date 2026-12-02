import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import {
  ACTIVE_STAGES, STAGES, attentionItems, byPipeline, goneQuiet, latestUpdate, nextStepOverdue, overviewMetrics, relationIds,
  safeDisplay, stageCounts,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');

const rows = demoRows();
const investors = rows.filter((row) => row.baseKey === 'investors');
const byName = (name) => investors.find((row) => row.fields.name === name);
const investor = (fields) => ({ id: 'x', baseKey: 'investors', fields });
const WINDOW = appConfig.quietWindowDays;
const TODAY = appConfig.asOf;
const linked = (baseKey, id) => rows.filter((row) => row.baseKey === baseKey && relationIds(row.fields.investor).includes(id));

test('the stage choices match the process order the app uses', () => {
  const declared = appConfig.bases.find((base) => base.key === 'investors').fields.find((field) => field.slug === 'stage').options.choices.map((choice) => choice.id);
  assert.deepEqual(declared, [...STAGES, 'passed']);
  for (const stage of ACTIVE_STAGES) assert.ok(STAGES.includes(stage));
});

test('each investor’s stage is its latest move, and last contact its latest touchpoint that is not a note', () => {
  for (const row of investors) {
    const touchpoints = linked('touchpoints', row.id).sort((a, b) => b.fields['occurred-on'].localeCompare(a.fields['occurred-on']));
    const moved = touchpoints.find((item) => item.fields['moved-to']);
    if (moved) assert.equal(row.fields.stage, moved.fields['moved-to'], `${row.fields.name} stage`);
    else assert.equal(row.fields.stage, 'target', `${row.fields.name} has never been contacted`);
    const contact = touchpoints.find((item) => item.fields.kind !== 'note');
    assert.equal(row.fields['last-contact'], contact?.fields['occurred-on'], `${row.fields.name} last contact`);
  }
});

test('open-requests counts the investor’s open and in-progress requests only', () => {
  for (const row of investors) {
    const open = linked('requests', row.id).filter((item) => ['open', 'in-progress'].includes(item.fields.status)).length;
    assert.equal(row.fields['open-requests'], open, row.fields.name);
  }
});

test('committed investors carry the amount they committed; nobody else does', () => {
  for (const row of investors) {
    if (row.fields.stage === 'committed') assert.ok(row.fields['committed-amount'] > 0, row.fields.name);
    else assert.equal(row.fields['committed-amount'], undefined, row.fields.name);
  }
});

test('a next step is overdue only for a live conversation', () => {
  assert.equal(nextStepOverdue(byName('Saltmarsh Ventures'), TODAY), true, 'due Nov 26');
  assert.equal(nextStepOverdue(byName('Quillfield Capital'), TODAY), false, 'due Dec 1');
  assert.equal(nextStepOverdue(investor({ stage: 'passed', 'next-step-due': '2026-01-01' }), TODAY), false, 'a pass is not chased');
  assert.equal(nextStepOverdue(investor({ stage: 'committed', 'next-step-due': '2026-01-01' }), TODAY), false);
});

test('an active investor goes quiet after 14 days without contact, or with none at all', () => {
  assert.equal(goneQuiet(byName('Arclight Software Ventures'), TODAY, WINDOW), true, '24 days');
  assert.equal(goneQuiet(byName('Mapleridge Growth'), TODAY, WINDOW), true, '18 days');
  assert.equal(goneQuiet(byName('Saltmarsh Ventures'), TODAY, WINDOW), false, '10 days');
  assert.equal(goneQuiet(byName('Bramblecrest Ventures'), TODAY, WINDOW), false, 'a target is not quiet');
  assert.equal(goneQuiet(investor({ stage: 'intro' }), TODAY, WINDOW), true, 'never contacted');
});

test('overview: committed, late stage, active and follow-ups', () => {
  const metrics = overviewMetrics(rows, TODAY, WINDOW);
  assert.deepEqual([metrics.total, metrics.active, metrics.committedCount, metrics.lateCount, metrics.passed], [16, 9, 3, 3, 2]);
  assert.deepEqual([metrics.committed, metrics.late, metrics.target], [2250000, 17000000, 12000000]);
  assert.deepEqual([metrics.overdue, metrics.quiet, metrics.followUps], [3, 2, 5]);
});

test('committed counts commitments, not hoped-for checks', () => {
  const rowsWith = [investor({ stage: 'committed', 'check-size': 900, 'committed-amount': 500 }), investor({ stage: 'term-sheet', 'check-size': 8000 })];
  const metrics = overviewMetrics(rowsWith, TODAY, WINDOW);
  assert.equal(metrics.committed, 500);
  assert.equal(metrics.late, 8000);
  assert.equal(metrics.target, null, 'no update, no target');
});

test('attention: overdue next steps first, then quiet investors, late requests, the draft update', () => {
  const items = attentionItems(rows, TODAY, WINDOW);
  const names = (reason) => items.filter((item) => item.reason === reason).map((item) => item.record.fields.name || item.record.fields.title);
  assert.deepEqual(names('overdue'), ['Lanternfish Capital', 'Saltmarsh Ventures', 'Daniel Reyes'], 'most overdue first');
  assert.deepEqual(names('quiet'), ['Arclight Software Ventures', 'Mapleridge Growth'], 'longest silence first');
  assert.deepEqual(names('late-request'), ['Retention by firm size', 'Monthly cohort revenue retention']);
  assert.deepEqual(items.map((item) => item.rank), [...items.map((item) => item.rank)].sort());
  assert.equal(items.at(-1).reason, 'draft');
});

test('the pipeline puts the furthest along first and passes last', () => {
  const ordered = [...investors].sort(byPipeline).map((row) => row.fields.stage);
  assert.equal(ordered[0], 'term-sheet');
  assert.equal(ordered.at(-1), 'passed');
  const counts = Object.fromEntries(stageCounts(rows).map((entry) => [entry.stage, entry.count]));
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), investors.length);
});

test('the latest investor update agrees with the pipeline', () => {
  const metrics = overviewMetrics(rows, TODAY, WINDOW);
  const latest = latestUpdate(rows);
  assert.equal(latest.fields.status, 'draft');
  assert.equal(latest.fields['committed-total'], metrics.committed);
  assert.equal(latest.fields['late-stage-total'], metrics.late);
  assert.equal(latest.fields['runway-months'], Math.floor(latest.fields.cash / latest.fields['net-burn']));
  const previous = rows.find((row) => row.baseKey === 'updates' && row.id !== latest.id);
  assert.equal(latest.fields['mrr-growth-pct'], Math.round(((latest.fields.mrr - previous.fields.mrr) / previous.fields.mrr) * 100));
  assert.equal(latest.fields.cash, previous.fields.cash - latest.fields['net-burn'], 'cash falls by the month’s burn');
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'touchpoints');
  const page = demoPage(rows, { ...source, limit: 5 }, TODAY);
  assert.equal(page.records.length, 5);
  assert.equal(page.nextCursor, 'demo');
  const dates = page.records.map((row) => row.fields['occurred-on']);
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
