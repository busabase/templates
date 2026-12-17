import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appConfig } from '../app/js/config.js';
import { renderMarkdown } from '../app/js/markdown.js';
import { loadedShortOf,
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

// Past the first page, the overview asks the server to count and sum the whole table.
{
  globalThis.window ||= { location: { search: '' } };
  const { appConfig: config } = await import('../app/js/config.js');
  const { overviewMetrics: metricsFor } = await import('../app/js/model.js');
  const { createLiveProvider: liveProvider } = await import('../app/js/providers/busabase-provider.js');
  const today = config.asOf;
  const loadedRows = {"investors":[{"name":"Loaded","stage":"committed","committed-amount":10,"check-size":10}]};
  const answers = {"investors":[{"value":"committed","count":5,"sums":{"committed-amount":500,"check-size":600}},{"value":"diligence","count":3,"sums":{"committed-amount":null,"check-size":300}},{"value":"term-sheet","count":2,"sums":{"committed-amount":null,"check-size":250}},{"value":"intro","count":30,"sums":{"committed-amount":null,"check-size":900}},{"value":"passed","count":60,"sums":{"committed-amount":null,"check-size":50}},{"value":null,"count":4,"sums":{"committed-amount":null,"check-size":null}}]};
  const expected = {"total":104,"active":35,"passed":60,"committed":500,"committedCount":5,"late":550,"lateCount":5};
  const metricsOf = (state) => metricsFor(state.records, today, config.quietWindowDays, state.tables);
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
  const rows = [{ baseKey: 'investors', fields: {} }, { baseKey: 'investors', fields: {} }, { baseKey: 'another', fields: {} }];
  const holding = (count) => ({ 'investors': [{ value: 'a', count: count - 1, sums: {} }, { value: 'b', count: 1, sums: {} }] });
  assert.equal(loadedShortOf(rows, holding(230), 'investors'), 2);
  assert.equal(loadedShortOf(rows, holding(2), 'investors'), 0);
  assert.equal(loadedShortOf(rows, { 'investors': null }, 'investors'), 0);
  assert.equal(loadedShortOf(rows, {}, 'investors'), 0);
  assert.equal(loadedShortOf(rows, undefined, 'investors'), 0);
});

test('the stage strip counts the whole table once the server has answered', () => {
  const rows = [{ baseKey: 'investors', fields: { stage: 'committed', 'committed-amount': 5 } }];
  const tables = { investors: [{ value: 'committed', count: 40, sums: { 'committed-amount': 4000, 'check-size': 9 } }] };
  const at = (entries) => entries.find((entry) => entry.stage === 'committed');
  assert.deepEqual(at(stageCounts(rows, tables)), { stage: 'committed', count: 40, amount: 4000 });
  assert.deepEqual(at(stageCounts(rows)), { stage: 'committed', count: 1, amount: 5 });
  assert.deepEqual(at(stageCounts(rows, { investors: null })), { stage: 'committed', count: 1, amount: 5 });
});
