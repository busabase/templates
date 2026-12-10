import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import {
  attentionItems, byConcern, isFailing, isOverPace, isReviewDue, isUnapproved, overviewMetrics, relationIds, reviewWindow,
  safeDisplay, spendPace,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');

const rows = demoRows();
const agents = rows.filter((row) => row.baseKey === 'agents');
const byName = (name) => agents.find((row) => row.fields.name === name);
const agent = (fields) => ({ id: 'x', baseKey: 'agents', fields: { status: 'active', ...fields } });
const TODAY = appConfig.asOf;
const linked = (baseKey, id) => rows.filter((row) => row.baseKey === baseKey && relationIds(row.fields.agent).includes(id));

test('each agent’s model, access, budget and status is its latest change of that kind', () => {
  const FIELD = { model: 'model', access: 'access-level', budget: 'monthly-budget', status: 'status' };
  for (const row of agents) {
    const changes = linked('changes', row.id).sort((a, b) => b.fields['changed-on'].localeCompare(a.fields['changed-on']));
    for (const [kind, slug] of Object.entries(FIELD)) {
      const latest = changes.find((item) => item.fields.kind === kind);
      if (latest) assert.equal(String(row.fields[slug]), latest.fields.after, `${row.fields.name} ${kind}`);
    }
  }
});

test('open-incidents counts the agent’s open and investigating incidents', () => {
  for (const row of agents) {
    const open = linked('incidents', row.id).filter((item) => ['open', 'investigating'].includes(item.fields.status)).length;
    assert.equal(row.fields['open-incidents'], open, row.fields.name);
  }
});

test('failing means under 90% over seven days, for a running agent only', () => {
  assert.equal(isFailing(byName('CI fixer')), true, '81%');
  assert.equal(isFailing(byName('Invoice matcher')), false, '93%');
  assert.equal(isFailing(agent({ 'success-rate': 90 })), false, 'the floor itself passes');
  assert.equal(isFailing(agent({})), false, 'no runs, no verdict');
  assert.equal(isFailing(agent({ status: 'paused', 'success-rate': 10 })), false, 'a paused agent raises nothing');
});

test('budget pace carries this month’s spend to month end', () => {
  assert.equal(spendPace(byName('Inbound lead researcher'), TODAY), Math.round((1130 / 23) * 30));
  assert.equal(isOverPace(byName('Inbound lead researcher'), TODAY), true, '~$1,474 against $1,200');
  assert.equal(isOverPace(byName('Meeting notes agent'), TODAY), false, '~$391 against $400');
  assert.equal(spendPace(agent({ 'spend-mtd': 100, 'spend-as-of': '2026-02-14' }), '2026-02-14'), 200, 'February has 28 days');
});

test('budget pace is measured to the day the spend was counted, and only within that month', () => {
  const row = agent({ status: 'active', 'monthly-budget': 3000, 'spend-mtd': 2050, 'spend-as-of': '2026-11-23' });
  assert.equal(spendPace(row, '2026-11-27'), Math.round((2050 / 23) * 30), 'a late sync does not lower the rate');
  assert.equal(spendPace(row, '2026-12-10'), null, 'November spend says nothing about December');
  assert.equal(isOverPace(row, '2026-12-10'), false);
  assert.equal(spendPace(agent({ 'spend-mtd': 2050 }), '2026-12-10'), null, 'undated spend is not projected');
});

test('reviews are due every 30 days, every 14 for agents that act outside, and never-reviewed is due', () => {
  assert.equal(reviewWindow(byName('Refund agent')), 14);
  assert.equal(reviewWindow(byName('SEO monitor')), 30);
  assert.equal(isReviewDue(byName('Refund agent'), TODAY), true, '26 days, acts outside');
  assert.equal(isReviewDue(byName('Inbound lead researcher'), TODAY), false, '20 days, internal');
  assert.equal(isReviewDue(byName('Collections reminder'), TODAY), true, 'never reviewed');
  assert.equal(isReviewDue(byName('Access reviewer'), TODAY), false, 'paused');
});

test('overview: running, spend, weighted success and issues', () => {
  const metrics = overviewMetrics(rows, TODAY);
  assert.deepEqual([metrics.total, metrics.live, metrics.external], [14, 12, 2]);
  assert.deepEqual([metrics.spend, metrics.budget, metrics.runs], [7000, 9950, 4256]);
  assert.equal(metrics.successRate, 95.6);
  assert.deepEqual([metrics.failing, metrics.overPace, metrics.reviewDue, metrics.openIncidents, metrics.unapproved], [2, 2, 4, 3, 1]);
});

test('success is weighted by runs', () => {
  const metrics = overviewMetrics([agent({ 'runs-7d': 900, 'success-rate': 100 }), agent({ 'runs-7d': 100, 'success-rate': 50 })], TODAY);
  assert.equal(metrics.successRate, 95);
});

test('attention: incidents by severity, then failing, over pace, reviews due, unapproved changes, the draft', () => {
  const items = attentionItems(rows, TODAY);
  const label = (item) => item.record.fields.name || item.record.fields.title;
  assert.deepEqual(items.map((item) => item.reason), ['incident', 'incident', 'incident', 'failing', 'failing', 'over-pace', 'review-due', 'review-due', 'unapproved', 'draft']);
  assert.deepEqual(items.filter((item) => item.reason === 'incident').map((item) => item.record.fields.severity), ['high', 'medium', 'low']);
  assert.deepEqual(items.filter((item) => item.reason === 'failing').map(label), ['CI fixer', 'Refund agent'], 'lowest success first');
  assert.deepEqual(items.filter((item) => item.reason === 'review-due').map(label), ['Collections reminder', 'SEO monitor'], 'never reviewed first');
  const agentIds = items.filter((item) => item.record.baseKey === 'agents').map((item) => item.record.id);
  assert.equal(new Set(agentIds).size, agentIds.length, 'an agent is listed once');
});

test('the one change nobody approved is the collections agent’s send access', () => {
  const unapproved = rows.filter((row) => row.baseKey === 'changes' && isUnapproved(row));
  assert.equal(unapproved.length, 1);
  assert.equal(unapproved[0].fields.kind, 'access');
  assert.equal(unapproved[0].fields.after, 'acts-external');
});

test('the roster puts problems first and retired agents last', () => {
  const ordered = [...agents].sort(byConcern(TODAY)).map((row) => row.fields.name);
  assert.deepEqual(ordered.slice(0, 2), ['CI fixer', 'Refund agent'], 'the failing agents, larger spend first');
  assert.equal(ordered.at(-1), 'Churn predictor');
});

test('the latest review agrees with the roster', () => {
  const metrics = overviewMetrics(rows, TODAY);
  const latest = rows.filter((row) => row.baseKey === 'reviews').sort((a, b) => b.fields['period-end'].localeCompare(a.fields['period-end']))[0];
  assert.equal(latest.fields.status, 'draft');
  assert.deepEqual(
    [latest.fields['spend-mtd-total'], latest.fields['budget-total'], latest.fields['live-count'], latest.fields['failing-count'], latest.fields['over-pace-count'], latest.fields['review-due-count'], latest.fields['open-incident-count']],
    [metrics.spend, metrics.budget, metrics.live, metrics.failing, metrics.overPace, metrics.reviewDue, metrics.openIncidents],
  );
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'changes');
  const page = demoPage(rows, { ...source, limit: 5 }, TODAY);
  assert.equal(page.records.length, 5);
  assert.equal(page.nextCursor, 'demo');
  const dates = page.records.map((row) => row.fields['changed-on']);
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
