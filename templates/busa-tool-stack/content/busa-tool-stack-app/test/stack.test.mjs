import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import {
  attentionItems, byCost, hasSettledDecision, idleCost, idleSeats, isIdle, isNoticeClosing, isOverBudget, isOverlapCandidate,
  isUnknownCharge, noticeBy, overlaps, overviewMetrics, relationIds, safeDisplay,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');

const rows = demoRows();
const tools = rows.filter((row) => row.baseKey === 'tools');
const byName = (name) => tools.find((row) => row.fields.name === name);
const tool = (fields) => ({ id: 'x', baseKey: 'tools', fields: { status: 'active', ...fields } });
const TODAY = appConfig.asOf;

test('each tool’s monthly cost is its latest charge, a yearly charge divided by twelve', () => {
  for (const row of tools) {
    const latest = rows.filter((item) => item.baseKey === 'charges' && relationIds(item.fields.tool).includes(row.id))
      .sort((a, b) => b.fields['charged-on'].localeCompare(a.fields['charged-on']))[0];
    assert.ok(latest, `${row.fields.name} has a charge`);
    assert.equal(row.fields['monthly-cost'], latest.fields.covers === 'year' ? latest.fields.amount / 12 : latest.fields.amount, row.fields.name);
  }
});

test('idle seats and what they cost', () => {
  assert.equal(idleSeats(byName('Pagewell')), 18);
  assert.equal(idleCost(byName('Pagewell')), 180, '$10 a seat × 18');
  assert.equal(idleSeats(tool({ 'seats-paid': 5, 'seats-active': 7 })), 0, 'more users than seats is not negative');
  assert.equal(isIdle(byName('Leafnote')), false, '80% idle but only $80 a month');
  assert.equal(isIdle(byName('Forgehub')), false, '6% idle');
  assert.equal(isIdle(byName('Pixelmint')), false, 'a cancelling tool raises nothing');
});

test('notice date and the notice window', () => {
  assert.equal(noticeBy(byName('Canvasly')), '2026-12-20', 'Jan 10 renewal, 21 days notice');
  assert.equal(noticeBy(byName('Cortex API')), null, 'does not auto-renew');
  assert.equal(isNoticeClosing(rows, byName('Leadhound'), TODAY), true, '8 days');
  assert.equal(isNoticeClosing(rows, byName('Tabline'), TODAY), false, 'renewal already approved');
  assert.equal(hasSettledDecision(rows, byName('Tabline')), true);
  assert.equal(isNoticeClosing(rows, byName('Forgehub'), TODAY), false, '21 days away');
  assert.equal(isNoticeClosing(rows, tool({ 'auto-renew': 'yes', 'renewal-date': '2026-12-01', 'notice-days': 0 }), TODAY), false, 'a notice date already passed is not closing');
});

test('usage-billed tools over budget, unknown charges, overlaps', () => {
  assert.equal(isOverBudget(byName('Cortex API')), true);
  assert.equal(isOverBudget(byName('Shipyard')), false, '$380 of $400');
  assert.equal(rows.filter((row) => row.baseKey === 'charges' && isUnknownCharge(row, TODAY)).length, 2);
  assert.equal(overlaps(rows).length, 2, 'AI chat and docs');
  assert.equal(isOverlapCandidate(rows, byName('Leafnote')), true, 'the cheaper of the two docs tools');
  assert.equal(isOverlapCandidate(rows, byName('Pagewell')), false);
});

test('overview: spend, idle cost, notices, savings', () => {
  const metrics = overviewMetrics(rows, TODAY);
  assert.deepEqual([metrics.total, metrics.live, metrics.spend], [19, 18, 14824]);
  assert.deepEqual([metrics.idleSeats, metrics.idleCost], [67, 1331]);
  assert.deepEqual([metrics.noticeClosing, metrics.overBudget, metrics.unknown, metrics.overlapGroups], [3, 1, 2, 2]);
  assert.equal(metrics.savings, 11280, 'proposed and approved decisions, not done ones');
});

test('attention: unknown charges, notices, over budget, idle, overlap, the draft', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['unknown', 'unknown', 'notice', 'notice', 'notice', 'over-budget', 'idle', 'idle', 'idle', 'overlap', 'draft']);
  assert.equal(items[2].record.fields.name, 'Leadhound', 'the soonest notice first');
  assert.equal(items[6].record.fields.name, 'Pagewell', 'the costliest idle seats first');
  const toolIds = items.filter((item) => item.record.baseKey === 'tools').map((item) => item.record.id);
  assert.equal(new Set(toolIds).size, toolIds.length, 'a tool is listed once');
});

test('the list puts live tools first, the most expensive first', () => {
  const ordered = [...tools].sort(byCost).map((row) => row.fields.name);
  assert.equal(ordered[0], 'Cortex API');
  assert.equal(ordered.at(-1), 'Pixelmint');
});

test('the latest review agrees with the stack', () => {
  const metrics = overviewMetrics(rows, TODAY);
  const latest = rows.filter((row) => row.baseKey === 'reviews').sort((a, b) => b.fields['period-end'].localeCompare(a.fields['period-end']))[0];
  assert.equal(latest.fields.status, 'draft');
  assert.deepEqual([latest.fields['monthly-spend'], latest.fields['idle-cost'], latest.fields['savings-proposed']], [metrics.spend, metrics.idleCost, metrics.savings]);
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'charges');
  const page = demoPage(rows, { ...source, limit: 5 }, TODAY);
  assert.equal(page.records.length, 5);
  assert.equal(page.nextCursor, 'demo');
  const dates = page.records.map((row) => row.fields['charged-on']);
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
