import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { loadedShortOf,
  attentionItems, checkinOverdue, overviewMetrics, projectScore, relationIds, safeDisplay, scoreParts, statusFor, weakestPart,
} from '../app/js/model.js';

globalThis.window = { location: { search: '' } };
const { demoRows, demoPage } = await import('../app/js/providers/demo-provider.js');
const { createLiveProvider } = await import('../app/js/providers/busabase-provider.js');

const rows = demoRows();
const projects = rows.filter((row) => row.baseKey === 'projects');
const byName = (prefix) => projects.find((row) => String(row.fields.name).startsWith(prefix));
const project = (fields) => ({ id: 'x', baseKey: 'projects', fields });
const WINDOW = appConfig.checkinWindowDays;
const TODAY = appConfig.asOf;

test('each part of the score follows its bands', () => {
  const full = project({ 'burn-gap': 0, 'slip-days': 0, 'wip-days': 30, 'unsigned-changes': 0, 'client-pulse': 4.5 });
  assert.equal(projectScore(full), 100);
  const harlow = Object.fromEntries(scoreParts(byName('Harlow')).map((part) => [part.key, part.points]));
  assert.deepEqual(harlow, { budget: 0, schedule: 0, billing: 12, scope: 0, client: 0 });
  assert.equal(weakestPart(byName('Kestrel')).key, 'schedule');
  // Lower is better for burn gap, slip, unbilled age and unsigned changes; higher for client pulse.
  assert.equal(projectScore(project({ 'burn-gap': 11, 'slip-days': 11, 'wip-days': 61, 'unsigned-changes': 3, 'client-pulse': 3.4 })), 0);
  assert.equal(scoreParts(project({ 'burn-gap': -8 }))[0].points, 20, 'under budget scores full');
  assert.equal(scoreParts(project({ 'wip-days': 45 }))[2].points, 12);
});

test('a measure with no reading counts half, not zero', () => {
  assert.equal(projectScore(project({})), 50);
  assert.equal(statusFor(projectScore(project({}))), 'watch');
});

test('the status boundaries are 70 and 50', () => {
  assert.equal(statusFor(70), 'on-track');
  assert.equal(statusFor(69), 'watch');
  assert.equal(statusFor(50), 'watch');
  assert.equal(statusFor(49), 'at-risk');
  assert.equal(statusFor(null), null);
});

test('every sample score and status follows the rule, and burn gap is budget used minus work done', () => {
  for (const row of projects) {
    assert.equal(row.fields.score, projectScore(row), row.fields.name);
    assert.equal(row.fields.status, statusFor(projectScore(row)), row.fields.name);
    assert.equal(row.fields['burn-gap'], row.fields['budget-used-pct'] - row.fields['complete-pct'], row.fields.name);
  }
});

test('each project field holds its latest signal, and the check-in date is the latest client pulse', () => {
  const FIELD = { budget: 'burn-gap', schedule: 'slip-days', billing: 'wip-days', scope: 'unsigned-changes', client: 'client-pulse' };
  for (const row of projects) {
    const signals = rows.filter((item) => item.baseKey === 'signals' && relationIds(item.fields.project).includes(row.id) && FIELD[item.fields.kind]);
    for (const kind of Object.keys(FIELD)) {
      const latest = signals.filter((item) => item.fields.kind === kind).sort((a, b) => b.fields['recorded-on'].localeCompare(a.fields['recorded-on']))[0];
      if (latest) assert.equal(row.fields[FIELD[kind]], latest.fields['new-value'], `${row.fields.name} ${kind}`);
      if (latest && kind === 'client') assert.equal(row.fields['checked-in-on'], latest.fields['recorded-on'], `${row.fields.name} check-in date`);
    }
  }
});

test('a check-in is overdue after 14 days, or when there never was one', () => {
  assert.equal(checkinOverdue(byName('Elmstead'), TODAY, WINDOW), true, '25 days');
  assert.equal(checkinOverdue(byName('Juno'), TODAY, WINDOW), true, '18 days');
  assert.equal(checkinOverdue(byName('Granite'), TODAY, WINDOW), false, '11 days');
  assert.equal(checkinOverdue(project({}), TODAY, WINDOW), true);
});

test('overview: counts, contract value at risk, unbilled and attention order', () => {
  const metrics = overviewMetrics(rows, TODAY, WINDOW);
  assert.deepEqual([metrics.onTrack, metrics.watch, metrics.atRisk, metrics.total], [9, 4, 3, 16]);
  assert.deepEqual([metrics.valueAtRisk, metrics.value, metrics.unbilled], [1312000, 4102000, 560000]);
  assert.equal(metrics.checkinOverdue, 3);
  const items = attentionItems(rows, TODAY, WINDOW);
  assert.deepEqual(items.slice(0, 3).map((item) => item.record.fields.client), ['Harlow Hotels', 'Kestrel Air', 'Brightwater Credit Union'], 'at risk, lowest score first');
  assert.deepEqual(items.filter((item) => item.reason === 'checkin-overdue').map((item) => item.record.fields.client), ['Elmstead College', 'Juno Pet Care'], 'longest quiet first; Brightwater is listed as at risk');
  assert.ok(items.some((item) => item.reason === 'overdue'), 'the Brightwater change order is overdue');
  assert.equal(items.at(-1).reason, 'draft');
});

test('the latest review agrees with the projects', () => {
  const metrics = overviewMetrics(rows, TODAY, WINDOW);
  const latest = rows.filter((row) => row.baseKey === 'reviews').sort((a, b) => b.fields['period-end'].localeCompare(a.fields['period-end']))[0];
  assert.equal(latest.fields['on-track-count'], metrics.onTrack);
  assert.equal(latest.fields['at-risk-count'], metrics.atRisk);
  assert.equal(latest.fields['checkin-overdue-count'], metrics.checkinOverdue);
  assert.equal(latest.fields['value-at-risk'], metrics.valueAtRisk);
  assert.equal(latest.fields['unbilled-total'], metrics.unbilled);
});

test('demo pages honour sort and limit', () => {
  const source = appConfig.sources.find((item) => item.key === 'signals');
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

// Past the first page, the overview asks the server to count and sum the whole table.
{
  globalThis.window ||= { location: { search: '' } };
  const { appConfig: config } = await import('../app/js/config.js');
  const { overviewMetrics: metricsFor } = await import('../app/js/model.js');
  const { createLiveProvider: liveProvider } = await import('../app/js/providers/busabase-provider.js');
  const today = config.asOf;
  const loadedRows = {"projects":[{"name":"Loaded","status":"at-risk","contract-value":10,"unbilled":1}]};
  const answers = {"projects":[{"value":"at-risk","count":7,"sums":{"contract-value":700,"unbilled":70}},{"value":"on-track","count":200,"sums":{"contract-value":5000,"unbilled":500}},{"value":"watch","count":40,"sums":{"contract-value":900,"unbilled":90}},{"value":null,"count":3,"sums":{"contract-value":null,"unbilled":5}}]};
  const expected = {"total":250,"onTrack":200,"watch":40,"atRisk":7,"value":6600,"valueAtRisk":700,"unbilled":665};
  const metricsOf = (state) => metricsFor(state.records, today, config.checkinWindowDays, state.tables);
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
  const rows = [{ baseKey: 'projects', fields: {} }, { baseKey: 'projects', fields: {} }, { baseKey: 'another', fields: {} }];
  const holding = (count) => ({ 'projects': [{ value: 'a', count: count - 1, sums: {} }, { value: 'b', count: 1, sums: {} }] });
  assert.equal(loadedShortOf(rows, holding(230), 'projects'), 2);
  assert.equal(loadedShortOf(rows, holding(2), 'projects'), 0);
  assert.equal(loadedShortOf(rows, { 'projects': null }, 'projects'), 0);
  assert.equal(loadedShortOf(rows, {}, 'projects'), 0);
  assert.equal(loadedShortOf(rows, undefined, 'projects'), 0);
});
