import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { loadedShortOf,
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

// Past the first page, the overview asks the server to count and sum the whole table.
{
  globalThis.window ||= { location: { search: '' } };
  const { appConfig: config } = await import('../app/js/config.js');
  const { overviewMetrics: metricsFor } = await import('../app/js/model.js');
  const { createLiveProvider: liveProvider } = await import('../app/js/providers/busabase-provider.js');
  const today = config.asOf;
  const loadedRows = {"tools":[{"name":"Loaded","status":"active","monthly-cost":10}],"decisions":[{"title":"Loaded","status":"proposed","saving-per-year":5}]};
  const answers = {"tools":[{"value":"active","count":90,"sums":{"monthly-cost":9000}},{"value":"trial","count":10,"sums":{"monthly-cost":400}},{"value":null,"count":50,"sums":{"monthly-cost":5000}}],"decisions":[{"value":"proposed","count":6,"sums":{"saving-per-year":1200}},{"value":"approved","count":4,"sums":{"saving-per-year":800}},{"value":null,"count":30,"sums":{"saving-per-year":9999}}]};
  const expected = {"total":150,"live":100,"spend":9400,"savings":2000};
  const metricsOf = (state) => metricsFor(state.records, today, state.tables);
  const baseId = (key) => `bse-${key}`;
  const keyOf = (id) => config.bases.find((base) => baseId(base.key) === id).key;
  const open = async (groupBy, more = true) => {
    const calls = [];
    const client = {
      nodes: {
        list: async () => [{ id: 'root', type: 'folder', metadata: { appId: config.appId, resourceKey: 'app-root' } }],
        get: async () => ({ node: { slug: 'desk' }, children: config.bases.map((base) => ({ type: 'base', baseId: baseId(base.key), slug: base.slug, metadata: { appId: config.appId, resourceKey: base.key } })) }),
      },
      records: {
        list: async (input) => {
          const rows = loadedRows[keyOf(input.baseId)] || [];
          return { records: rows.map((fields, index) => ({ id: `${input.baseId}-${index}`, headCommit: { payload: fields } })), nextCursor: more && rows.length ? 'next' : null };
        },
        count: async () => ({ total: 500 }),
        groupBy: async (input) => { calls.push(input); return groupBy(keyOf(input.baseId)); },
      },
    };
    const inspect = async () => ({ folder: {}, missing: [], bases: config.bases.map((base) => ({ ...base, baseId: baseId(base.key) })) });
    const state = await liveProvider(client, inspect).getState();
    return { state, calls };
  };
  const summed = (key) => ({ groups: answers[key].map(({ value, count, sums }) => ({ value, count, aggregates: Object.fromEntries(Object.entries(sums).map(([slug, sum]) => [`sum:${slug}`, sum])) })) });

  test('past the first page, the overview counts and sums the whole table on the server', async () => {
    const { state, calls } = await open(summed);
    assert.deepEqual(calls, config.totals.map((spec) => ({ baseId: baseId(spec.base), fieldSlug: spec.by, aggregates: spec.sums.map((fieldSlug) => ({ fn: 'sum', fieldSlug })) })));
    assert.ok(config.permissions.readProcedures.includes('records.groupBy'));
    const metrics = metricsOf(state);
    assert.deepEqual(Object.fromEntries(Object.keys(expected).map((key) => [key, metrics[key]])), expected);
  });

  test('a server that cannot sum leaves the figures of the loaded rows in place', async () => {
    const refused = () => { throw Object.assign(new Error('Bad request'), { code: 'BAD_REQUEST' }); };
    const countsOnly = (key) => ({ groups: answers[key].map(({ value, count }) => ({ value, count })) });
    for (const groupBy of [refused, countsOnly, () => ({ groups: [] })]) {
      const { state } = await open(groupBy);
      assert.deepEqual(state.tables, Object.fromEntries(config.totals.map((spec) => [spec.base, null])));
      assert.deepEqual(metricsOf(state), metricsOf({ records: state.records }));
    }
  });

  test('a table that fits in one page is not asked about', async () => {
    const { state, calls } = await open(summed, false);
    assert.deepEqual(state.tables, {});
    assert.deepEqual(calls, []);
  });
}

test('the overview knows when its row-by-row figures cover only part of the table', () => {
  const rows = [{ baseKey: 'tools', fields: {} }, { baseKey: 'tools', fields: {} }, { baseKey: 'another', fields: {} }];
  const holding = (count) => ({ 'tools': [{ value: 'a', count: count - 1, sums: {} }, { value: 'b', count: 1, sums: {} }] });
  assert.equal(loadedShortOf(rows, holding(230), 'tools'), 2);
  assert.equal(loadedShortOf(rows, holding(2), 'tools'), 0);
  assert.equal(loadedShortOf(rows, { 'tools': null }, 'tools'), 0);
  assert.equal(loadedShortOf(rows, {}, 'tools'), 0);
  assert.equal(loadedShortOf(rows, undefined, 'tools'), 0);
});
