import { localDay } from '../dates.js';
import { inspectProvisionedResources, createAirAppRecords } from '../../vendor/busabase-airapp.js';
import { appConfig } from '../config.js';
import { createRuntimeClient } from '../busabase-client.js';
import { mergeById, normalizeRecord, resolveFilters } from '../model.js';
import { bindInstalledResources } from '../resource-binding.js';

/**
 * Reads the installed desk through the viewer's own session. Every source in
 * `appConfig.sources` is one bounded page with server-side filters and sort;
 * nothing here pages on its own. Failures are reported per source, never
 * replaced with demo rows.
 */
export function createLiveProvider(client = null, inspect = inspectProvisionedResources, today = () => localDay()) {
  let bases;
  async function resources() {
    if (bases) return bases;
    client ||= createRuntimeClient();
    const binding = await bindInstalledResources(client, appConfig);
    const resolution = await inspect(client, binding);
    if (!resolution.folder || resolution.missing.length || resolution.conflicts?.length || resolution.repairs?.length) {
      throw new Error('SCHEMA_INCOMPLETE: Install this template whole, in its own folder, and check that its tables still belong to it.');
    }
    bases = resolution.bases;
    return bases;
  }
  const baseOf = (key) => bases.find((base) => base.key === key);
  async function page(source, cursor) {
    const base = baseOf(source.base);
    const result = await createAirAppRecords(client).readPage({
      baseId: base.baseId,
      limit: Math.min(source.limit, base.readLimit),
      sort: source.sort,
      valueFilters: source.valueFilters ? resolveFilters(source.valueFilters, today()) : undefined,
      cursor,
    });
    return { records: (result.records || []).map((row) => normalizeRecord(row, base.key)), nextCursor: result.nextCursor || null };
  }
  // A whole table counted and summed by the server, one group per value of `spec.by`.
  // Null when the server cannot answer (an older one, a refused call): the overview
  // then keeps the figures of the loaded rows and says so.
  async function wholeTableGroups(spec) {
    try {
      const result = await client.records.groupBy({
        baseId: baseOf(spec.base).baseId,
        fieldSlug: spec.by,
        aggregates: spec.sums.map((fieldSlug) => ({ fn: 'sum', fieldSlug })),
      });
      const groups = result.groups.map((group) => ({
        value: group.value,
        count: group.count,
        sums: Object.fromEntries(spec.sums.map((slug) => [slug, group.aggregates[`sum:${slug}`]])),
      }));
      const exact = groups.length > 0 && groups.every((group) => Number.isSafeInteger(group.count)
        && Object.values(group.sums).every((value) => value === null || Number.isFinite(value)));
      return exact ? groups : null;
    } catch {
      return null;
    }
  }
  return {
    name: 'Busabase',
    async getState() {
      await resources();
      const [pages, counts] = await Promise.all([
        Promise.allSettled(appConfig.sources.map((source) => page(source))),
        Promise.allSettled(bases.map((base) => client.records.count({ baseId: base.baseId }))),
      ]);
      let records = [];
      const pageInfo = {}, failures = [];
      appConfig.sources.forEach((source, index) => {
        const result = pages[index];
        if (result.status === 'fulfilled') { records = mergeById(records, result.value.records); pageInfo[source.key] = { nextCursor: result.value.nextCursor }; }
        else failures.push(source.key);
      });
      if (failures.length === appConfig.sources.length) throw new Error('SESSION_REQUIRED: No table could be read. Check your Busabase session and permissions.');
      const totalCount = Object.fromEntries(bases.map((base, index) => [base.key, counts[index].status === 'fulfilled' ? counts[index].value.total : null]));
      const partial = (appConfig.totals || []).filter((spec) => appConfig.sources.some((source) => source.base === spec.base && pageInfo[source.key]?.nextCursor));
      const answers = await Promise.all(partial.map(wholeTableGroups));
      const tables = Object.fromEntries(partial.map((spec, index) => [spec.base, answers[index]]));
      return { records, pageInfo, totalCount, tables, failures, refreshedAt: new Date().toISOString(), asOf: today() };
    },
    async loadMore(sourceKey, cursor) {
      await resources();
      const source = appConfig.sources.find((item) => item.key === sourceKey);
      if (!source) throw new Error('PROCEDURE_DENIED: Unconfigured source.');
      return page(source, cursor);
    },
  };
}
export const busabaseProvider = createLiveProvider();
