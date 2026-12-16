import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { loadedShortOf,
  attentionItems, byRevenue, commissionFor, expectedTier, isDormant, isLatePayout, isStuck, lastReferral, overviewMetrics,
  owedTo, relationIds, safeDisplay, tierChange, wonRevenue,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');

const rows = demoRows();
const partners = rows.filter((row) => row.baseKey === 'partners');
const referrals = rows.filter((row) => row.baseKey === 'referrals');
const byName = (name) => partners.find((row) => row.fields.name === name);
const byTitle = (title) => referrals.find((row) => row.fields.title === title);
const partner = (fields) => ({ id: 'x', baseKey: 'partners', fields: { status: 'active', ...fields } });
const TODAY = appConfig.asOf;

test('commission is the first-year value times the partner’s rate, and every won referral agrees', () => {
  assert.equal(commissionFor(24000, 20), 4800);
  assert.equal(commissionFor(3600, 30), 1080);
  for (const row of referrals.filter((item) => item.fields.stage === 'won')) {
    const owner = partners.find((item) => relationIds(row.fields.partner).includes(item.id));
    assert.equal(row.fields.commission, commissionFor(row.fields['deal-value'], owner.fields['commission-rate']), row.fields.title);
  }
  for (const row of referrals.filter((item) => item.fields.stage !== 'won')) assert.equal(row.fields.commission, undefined, `${row.fields.title} earns nothing yet`);
});

test('each partner’s last referral, 90-day revenue and commission owed follow from its referrals', () => {
  for (const row of partners) {
    assert.equal(row.fields['last-referral'] ?? null, lastReferral(rows, row), `${row.fields.name} last referral`);
    assert.equal(row.fields['revenue-90d'], wonRevenue(rows, row, TODAY), `${row.fields.name} revenue`);
    assert.equal(row.fields['commission-owed'], owedTo(rows, row), `${row.fields.name} owed`);
  }
});

test('tiers follow 90-day revenue: silver from $15K, gold from $40K', () => {
  assert.equal(expectedTier(14999), 'registered');
  assert.equal(expectedTier(15000), 'silver');
  assert.equal(expectedTier(40000), 'gold');
  assert.equal(tierChange(byName('Brightpath Agency')), 'up');
  assert.equal(tierChange(byName('Orbit Resellers')), 'down');
  assert.equal(tierChange(byName('Northlane Digital')), null, '$42,000 is gold');
  assert.equal(tierChange(partner({ status: 'onboarding', 'revenue-90d': 90000 })), null, 'only active partners are reviewed');
});

test('late payout, dormant and stuck', () => {
  assert.equal(isLatePayout(byTitle('Foxglove Studio'), TODAY), true, '40 days after close');
  assert.equal(isLatePayout(byTitle('Umber Coffee'), TODAY), false, '29 days');
  assert.equal(isLatePayout(byTitle('Kestrel Legal'), TODAY), false, 'approved, not owed');
  assert.equal(isDormant(byName('Pixel & Pine'), TODAY), true, '73 days');
  assert.equal(isDormant(byName('Fairway Partners'), TODAY), false, 'an ended partner is not dormant');
  assert.equal(isStuck(byName('Stackcraft'), TODAY), true, '53 days, no referral');
  assert.equal(isStuck(byName('Kindred CX'), TODAY), false, 'already referred a lead');
});

test('overview: revenue, pipeline, owed, active', () => {
  const metrics = overviewMetrics(rows, TODAY);
  assert.deepEqual([metrics.total, metrics.active, metrics.dormant], [12, 9, 2]);
  assert.deepEqual([metrics.revenue, metrics.pipeline, metrics.openReferrals], [143600, 83400, 9]);
  assert.deepEqual([metrics.owed, metrics.late, metrics.lateAmount, metrics.tierChanges], [17880, 3, 4920, 3]);
});

test('attention: late payouts first, then tiers (up before down), dormant, stuck, the draft', () => {
  const items = attentionItems(rows, TODAY);
  assert.deepEqual(items.map((item) => item.reason), ['late-payout', 'late-payout', 'late-payout', 'tier-up', 'tier-up', 'tier-down', 'dormant', 'dormant', 'stuck', 'draft']);
  assert.equal(items[0].record.fields.title, 'Foxglove Studio', 'the oldest late commission first');
  assert.equal(items[3].record.fields.name, 'Brightpath Agency', 'the larger promotion first');
  assert.equal(items[6].record.fields.name, 'Loopwise Media', 'the longest quiet first');
});

test('the list puts active partners first, top revenue first', () => {
  const ordered = [...partners].sort(byRevenue).map((row) => row.fields.name);
  assert.equal(ordered[0], 'Northlane Digital');
  assert.equal(ordered.at(-1), 'Fairway Partners');
});

test('the latest review agrees with the program', () => {
  const metrics = overviewMetrics(rows, TODAY);
  const latest = rows.filter((row) => row.baseKey === 'reviews').sort((a, b) => b.fields['period-end'].localeCompare(a.fields['period-end']))[0];
  assert.equal(latest.fields.status, 'draft');
  assert.deepEqual([latest.fields['revenue-90d'], latest.fields.pipeline, latest.fields['commission-owed']], [metrics.revenue, metrics.pipeline, metrics.owed]);
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'referrals');
  const page = demoPage(rows, { ...source, limit: 5 }, TODAY);
  assert.equal(page.records.length, 5);
  assert.equal(page.nextCursor, 'demo');
  const dates = page.records.map((row) => row.fields['referred-on']);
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
  const loadedRows = {"partners":[{"name":"Loaded","status":"active","revenue-90d":10,"commission-owed":1}],"referrals":[{"title":"Loaded","stage":"lead","deal-value":5}]};
  const answers = {"partners":[{"value":"active","count":120,"sums":{"revenue-90d":9000,"commission-owed":400}},{"value":null,"count":30,"sums":{"revenue-90d":1000,"commission-owed":100}}],"referrals":[{"value":"lead","count":80,"sums":{"deal-value":3000}},{"value":"qualified","count":20,"sums":{"deal-value":2000}},{"value":"won","count":40,"sums":{"deal-value":7000}}]};
  const expected = {"total":150,"active":120,"revenue":10000,"owed":500,"pipeline":5000,"openReferrals":100};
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
  const rows = [{ baseKey: 'partners', fields: {} }, { baseKey: 'partners', fields: {} }, { baseKey: 'another', fields: {} }];
  const holding = (count) => ({ 'partners': [{ value: 'a', count: count - 1, sums: {} }, { value: 'b', count: 1, sums: {} }] });
  assert.equal(loadedShortOf(rows, holding(230), 'partners'), 2);
  assert.equal(loadedShortOf(rows, holding(2), 'partners'), 0);
  assert.equal(loadedShortOf(rows, { 'partners': null }, 'partners'), 0);
  assert.equal(loadedShortOf(rows, {}, 'partners'), 0);
  assert.equal(loadedShortOf(rows, undefined, 'partners'), 0);
});
