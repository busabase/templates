import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { loadedShortOf,
  attentionItems, overviewMetrics, ratingFor, relationIds, safeDisplay, scoreParts, supplierScore, weakestPart,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');

const rows = demoRows();
const suppliers = rows.filter((row) => row.baseKey === 'suppliers');
const byName = (prefix) => suppliers.find((row) => String(row.fields.name).startsWith(prefix));
const supplier = (fields) => ({ id: 'x', baseKey: 'suppliers', fields });
const WINDOW = appConfig.contractWindowDays;

test('each part of the score follows its bands', () => {
  const full = supplier({ 'on-time-pct': 95, 'defect-pct': 0.5, 'price-variance-pct': 0, 'invoice-match-pct': 95, 'response-days': 1 });
  assert.equal(supplierScore(full), 100);
  const pacific = Object.fromEntries(scoreParts(byName('Pacific Pulp')).map((part) => [part.key, part.points]));
  assert.deepEqual(pacific, { delivery: 0, quality: 0, price: 6, invoice: 12, response: 12 });
  assert.equal(weakestPart(byName('Pacific Pulp')).key, 'delivery');
  // Lower is better for rejects, price and response; higher for the two rates.
  assert.equal(supplierScore(supplier({ 'on-time-pct': 79, 'defect-pct': 2.1, 'price-variance-pct': 5.1, 'invoice-match-pct': 79, 'response-days': 8 })), 0);
});

test('a measure with no reading counts half, not zero', () => {
  const unknown = supplier({});
  assert.equal(supplierScore(unknown), 50);
  assert.equal(ratingFor(supplierScore(unknown)), 'watch');
  const ironleaf = scoreParts(byName('Ironleaf')).find((part) => part.key === 'invoice');
  assert.equal(ironleaf.reading, null);
  assert.equal(ironleaf.points, 10);
});

test('the rating boundaries are 70 and 50', () => {
  assert.equal(ratingFor(70), 'preferred');
  assert.equal(ratingFor(69), 'watch');
  assert.equal(ratingFor(50), 'watch');
  assert.equal(ratingFor(49), 'at-risk');
  assert.equal(ratingFor(null), null);
});

test('every sample score and rating follows the rule', () => {
  for (const row of suppliers) {
    assert.equal(row.fields.score, supplierScore(row), row.fields.name);
    assert.equal(row.fields.rating, ratingFor(supplierScore(row)), row.fields.name);
  }
});

test('each supplier field holds its latest signal', () => {
  const FIELD = { delivery: 'on-time-pct', quality: 'defect-pct', price: 'price-variance-pct', invoice: 'invoice-match-pct', response: 'response-days' };
  for (const row of suppliers) {
    const signals = rows.filter((item) => item.baseKey === 'signals' && relationIds(item.fields.supplier).includes(row.id) && FIELD[item.fields.kind]);
    for (const kind of Object.keys(FIELD)) {
      const latest = signals.filter((item) => item.fields.kind === kind).sort((a, b) => b.fields['recorded-on'].localeCompare(a.fields['recorded-on']))[0];
      if (latest) assert.equal(row.fields[FIELD[kind]], latest.fields['new-value'], `${row.fields.name} ${kind}`);
    }
  }
});

test('overview: spend at risk, counts and attention order', () => {
  const metrics = overviewMetrics(rows, appConfig.asOf, WINDOW);
  assert.deepEqual([metrics.preferred, metrics.watch, metrics.atRisk, metrics.total], [8, 3, 3, 14]);
  assert.equal(metrics.spendAtRisk, 2970000);
  assert.equal(metrics.totalSpend, 7150000);
  assert.equal(metrics.ending, 5);
  assert.equal(metrics.endingSpend, 2580000);
  const items = attentionItems(rows, appConfig.asOf, WINDOW);
  assert.deepEqual(items.slice(0, 3).map((item) => item.record.fields.name), ['Pacific Pulp Packaging', 'Northline Refrigerated Freight', 'Altura Green Coffee Importers'], 'at risk, soonest contract end first');
  assert.ok(items.some((item) => item.reason === 'contract' && item.record.fields.name === 'Valley Oat Co.'));
  assert.ok(!items.some((item) => item.record.fields.name === 'Bellweather Dairy'), 'watch but contract runs to June');
  assert.ok(items.some((item) => item.reason === 'overdue'), 'the lid credit is overdue');
  assert.equal(items.at(-1).reason, 'draft');
});

test('the latest review agrees with the suppliers', () => {
  const metrics = overviewMetrics(rows, appConfig.asOf, WINDOW);
  const latest = rows.filter((row) => row.baseKey === 'reviews').sort((a, b) => b.fields['period-end'].localeCompare(a.fields['period-end']))[0];
  assert.equal(latest.fields['spend-at-risk'], metrics.spendAtRisk);
  assert.equal(latest.fields['at-risk-count'], metrics.atRisk);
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
  const loadedRows = {"suppliers":[{"name":"Loaded","rating":"at-risk","annual-spend":10}]};
  const answers = {"suppliers":[{"value":"at-risk","count":7,"sums":{"annual-spend":700}},{"value":"preferred","count":200,"sums":{"annual-spend":5000}},{"value":"watch","count":40,"sums":{"annual-spend":900}},{"value":null,"count":3,"sums":{"annual-spend":null}}]};
  const expected = {"total":250,"preferred":200,"watch":40,"atRisk":7,"totalSpend":6600,"spendAtRisk":700};
  const metricsOf = (state) => metricsFor(state.records, today, config.contractWindowDays, state.tables);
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
  const rows = [{ baseKey: 'suppliers', fields: {} }, { baseKey: 'suppliers', fields: {} }, { baseKey: 'another', fields: {} }];
  const holding = (count) => ({ 'suppliers': [{ value: 'a', count: count - 1, sums: {} }, { value: 'b', count: 1, sums: {} }] });
  assert.equal(loadedShortOf(rows, holding(230), 'suppliers'), 2);
  assert.equal(loadedShortOf(rows, holding(2), 'suppliers'), 0);
  assert.equal(loadedShortOf(rows, { 'suppliers': null }, 'suppliers'), 0);
  assert.equal(loadedShortOf(rows, {}, 'suppliers'), 0);
  assert.equal(loadedShortOf(rows, undefined, 'suppliers'), 0);
});
