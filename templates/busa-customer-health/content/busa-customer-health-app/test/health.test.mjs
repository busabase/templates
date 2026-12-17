import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { loadedShortOf,
  attentionItems, healthFor, healthParts, healthScore, overviewMetrics, relationIds, safeDisplay, weakestPart,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');

const rows = demoRows();
const accounts = rows.filter((row) => row.baseKey === 'accounts');
const byName = (prefix) => accounts.find((row) => String(row.fields.name).startsWith(prefix));
const account = (fields) => ({ id: 'x', baseKey: 'accounts', fields });
const WINDOW = appConfig.renewalWindowDays;

test('each part of the score follows its bands', () => {
  const full = account({ 'seats-licensed': 10, 'seats-active': 7, 'seats-active-prior': 7, 'urgent-tickets': 0, nps: 9, 'days-overdue': 0 });
  assert.equal(healthScore(full), 100);
  const harbor = Object.fromEntries(healthParts(byName('Harbor Point')).map((part) => [part.key, part.points]));
  assert.deepEqual(harbor, { usage: 6, trend: 0, support: 6, sentiment: 0, billing: 20 });
  assert.equal(weakestPart(byName('Harbor Point')).key, 'trend');
});

test('a signal with no reading counts half, not zero', () => {
  const unknown = account({});
  assert.equal(healthScore(unknown), 50);
  assert.equal(healthFor(healthScore(unknown)), 'watch');
  const fairway = healthParts(byName('Fairway')).find((part) => part.key === 'sentiment');
  assert.equal(fairway.reading, null);
  assert.equal(fairway.points, 10);
});

test('the light boundaries are 70 and 50', () => {
  assert.equal(healthFor(70), 'healthy');
  assert.equal(healthFor(69), 'watch');
  assert.equal(healthFor(50), 'watch');
  assert.equal(healthFor(49), 'at-risk');
  assert.equal(healthFor(null), null);
});

test('every sample score and light follows the rule', () => {
  for (const row of accounts) {
    assert.equal(row.fields['health-score'], healthScore(row), row.fields.name);
    assert.equal(row.fields.health, healthFor(healthScore(row)), row.fields.name);
  }
});

test('each account field holds its latest numeric signal', () => {
  const FIELD = { support: 'urgent-tickets', sentiment: 'nps', billing: 'days-overdue', usage: 'seats-active' };
  for (const row of accounts) {
    const signals = rows.filter((item) => item.baseKey === 'signals' && relationIds(item.fields.account).includes(row.id) && FIELD[item.fields.kind]);
    for (const kind of Object.keys(FIELD)) {
      const latest = signals.filter((item) => item.fields.kind === kind).sort((a, b) => b.fields['recorded-on'].localeCompare(a.fields['recorded-on']))[0];
      if (latest) assert.equal(row.fields[FIELD[kind]], latest.fields['new-value'], `${row.fields.name} ${kind}`);
    }
  }
});

test('overview: revenue at risk, counts and attention order', () => {
  const metrics = overviewMetrics(rows, appConfig.asOf, WINDOW);
  assert.deepEqual([metrics.healthy, metrics.watch, metrics.atRisk, metrics.total], [8, 3, 3, 14]);
  assert.equal(metrics.arrAtRisk, 184000);
  assert.equal(metrics.totalArr, 754000);
  assert.equal(metrics.renewing, 5);
  const items = attentionItems(rows, appConfig.asOf, WINDOW);
  assert.deepEqual(items.slice(0, 3).map((item) => item.record.fields.name), ['Harbor Point Logistics', 'Cedar & Pine Property Group', 'Brightline HVAC'], 'at risk, soonest renewal first');
  assert.ok(items.some((item) => item.reason === 'renewal' && item.record.fields.name === 'Summit Dental Partners'));
  assert.ok(!items.some((item) => item.record.fields.name === 'Northgate Facilities'), 'watch but renewing in May');
  assert.ok(items.some((item) => item.reason === 'overdue'), 'the Brightline invoice call is overdue');
  assert.equal(items.at(-1).reason, 'draft');
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'signals');
  const page = demoPage(rows, { ...source, limit: 5 }, appConfig.asOf);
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

// Past the first page, the overview asks the server to count and sum the whole table.
{
  globalThis.window ||= { location: { search: '' } };
  const { appConfig: config } = await import('../app/js/config.js');
  const { overviewMetrics: metricsFor } = await import('../app/js/model.js');
  const { createLiveProvider: liveProvider } = await import('../app/js/providers/busabase-provider.js');
  const today = config.asOf;
  const loadedRows = {"accounts":[{"name":"Loaded","health":"at-risk","arr":10}]};
  const answers = {"accounts":[{"value":"at-risk","count":7,"sums":{"arr":700}},{"value":"healthy","count":200,"sums":{"arr":5000}},{"value":"watch","count":40,"sums":{"arr":900}},{"value":null,"count":3,"sums":{"arr":null}}]};
  const expected = {"total":250,"healthy":200,"watch":40,"atRisk":7,"totalArr":6600,"arrAtRisk":700};
  const metricsOf = (state) => metricsFor(state.records, today, config.renewalWindowDays, state.tables);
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
  const rows = [{ baseKey: 'accounts', fields: {} }, { baseKey: 'accounts', fields: {} }, { baseKey: 'another', fields: {} }];
  const holding = (count) => ({ 'accounts': [{ value: 'a', count: count - 1, sums: {} }, { value: 'b', count: 1, sums: {} }] });
  assert.equal(loadedShortOf(rows, holding(230), 'accounts'), 2);
  assert.equal(loadedShortOf(rows, holding(2), 'accounts'), 0);
  assert.equal(loadedShortOf(rows, { 'accounts': null }, 'accounts'), 0);
  assert.equal(loadedShortOf(rows, {}, 'accounts'), 0);
  assert.equal(loadedShortOf(rows, undefined, 'accounts'), 0);
});
