import { localDay } from "../dates.js";
import { connectionFacts, createRuntimeClient, currentSpaceId, resolveRuntimeResources } from "../busabase-client.js";
import { appConfig } from "../config.js";
import { analyze, LIVE_STATUS } from "../content-model.js";
import { diffSchema, schemaIsClean } from "../schema-health.js";
import { createAirAppRecords } from "../../vendor/busabase-sdk.js";

/**
 * The real workspace, read over `/api/v1` on this app's own origin.
 *
 * Both providers return the same shape, and the analysis that turns rows into
 * what a screen shows runs once, here — so demo and live cannot drift into two
 * implementations of "what counts as published".
 */

const allowedReads = new Set(appConfig.permissions.read_procedures);
const allowedWrites = new Set(appConfig.permissions.change_request_procedures);

const requireRead = (procedure) => {
  if (!allowedReads.has(procedure)) throw new Error(`PROCEDURE_DENIED: ${procedure}`);
};

const requireWrite = (procedure) => {
  if (!allowedWrites.has(procedure)) throw new Error(`PROCEDURE_DENIED: ${procedure}`);
};

const recordFields = (record) =>
  record.fields || record.headCommit?.payload?.fields || record.headCommit?.payload || {};

let client;

const baseFor = (key) => {
  const base = appConfig.schema.bases.find((candidate) => candidate.key === key);
  if (!client || !base?.baseId) throw new Error(`SCHEMA_INCOMPLETE: ${key}`);
  return base;
};

const toRaw = (record) => ({
  id: record.id,
  headCommit: record.headCommit,
  updatedAt: record.updatedAt,
  fields: recordFields(record),
});

/**
 * One page of one Base. The cursor is kept so "Load more" can fetch exactly the
 * next page when someone asks for it — never a loop to the end.
 */
const listRecords = async (base, cursor) => {
  requireRead("records.listPaged");
  // The blueprint capability is records.listPaged; the SDK names the same
  // cursor-paged operation records.list.
  const page = await createAirAppRecords(client).readPage({
    baseId: base.baseId,
    limit: base.readLimit,
    cursor,
  });
  return { records: (page.records || []).map(toRaw), nextCursor: page.nextCursor || null };
};

/**
 * An exact server-side total, or null. A side read the actor may not make (or a
 * server without the endpoint) must not fail the whole screen — the UI falls back
 * to the loaded count and marks it as partial.
 */
const countRecords = async (base, filters) => {
  if (!allowedReads.has("records.count")) return null;
  try {
    const result = await client.records.count({ baseId: base.baseId, ...(filters ? { filters } : {}) });
    return typeof result?.total === "number" ? result.total : null;
  } catch {
    return null;
  }
};

const LIVE_FILTER = [{ fieldSlug: "status", operator: "equals", value: LIVE_STATUS }];

const countTotals = async () => {
  const [posts, pages, categories, tags, livePosts, livePages] = await Promise.all([
    countRecords(baseFor("posts")),
    countRecords(baseFor("pages")),
    countRecords(baseFor("categories")),
    countRecords(baseFor("tags")),
    countRecords(baseFor("posts"), LIVE_FILTER),
    countRecords(baseFor("pages"), LIVE_FILTER),
  ]);
  return { posts, pages, categories, tags, livePosts, livePages };
};

/**
 * The Bases as they exist right now, not as the template declared them, so a Base
 * someone edited by hand shows up as the drift it is instead of passing on the
 * manifest's word.
 */
const describeBases = async () => {
  requireRead("bases.get");
  const described = [];
  for (const base of appConfig.schema.bases) {
    if (!base.baseId) {
      described.push({ key: base.key, slug: base.slug, name: base.name, fields: null });
      continue;
    }
    const live = await client.bases.get({ baseId: base.baseId }).catch(() => null);
    described.push({
      key: base.key,
      slug: live?.slug ?? base.slug,
      name: live?.name ?? base.name,
      fields: live?.fields ?? null,
    });
  }
  return described;
};

const onboardingState = (input) => {
  if (input.basesFound < input.basesExpected || !input.schemaOk) {
    return { configured: false, state: "needs_resources", publishedCount: input.publishedCount };
  }
  if (input.publishedCount === 0) return { configured: false, state: "needs_content", publishedCount: 0 };
  return { configured: true, state: "ready", publishedCount: input.publishedCount };
};

export const busabaseProvider = {
  name: "busabase",

  async getState() {
    client = createRuntimeClient();
    const resources = await resolveRuntimeResources(client);
    const connection = { ...connectionFacts(await currentSpaceId()), folderId: resources.folderId };

    if (resources.basesFound < resources.basesExpected) {
      return {
        records: {},
        connection,
        schemaHealth: null,
        provider_status: { ok: true, provider: "busabase", mode: "busabase" },
        setup: {
          connection: { ...resources, baseUrl: connection.baseUrl, schemaOk: false },
          onboarding: { configured: false, state: "needs_resources", publishedCount: 0 },
        },
      };
    }

    const [categoryPage, tagPage, postPage, pagePage, described, totals] = await Promise.all([
      listRecords(baseFor("categories")),
      listRecords(baseFor("tags")),
      listRecords(baseFor("posts")),
      listRecords(baseFor("pages")),
      describeBases(),
      countTotals(),
    ]);
    const categories = categoryPage.records;
    const tags = tagPage.records;
    const posts = postPage.records;
    const pages = pagePage.records;

    const schemaHealth = diffSchema(described);
    const schemaOk = schemaIsClean(schemaHealth);
    const analysis = analyze({ categories, tags, posts, pages });
    const publishedCount = analysis.items.filter((item) => item.status === LIVE_STATUS).length;

    return {
      records: { categories, tags, posts, pages },
      cursors: {
        categories: categoryPage.nextCursor,
        tags: tagPage.nextCursor,
        posts: postPage.nextCursor,
        pages: pagePage.nextCursor,
      },
      totals,
      connection,
      schemaHealth,
      provider_status: { ok: true, provider: "busabase", mode: "busabase" },
      setup: {
        connection: { ...resources, baseUrl: connection.baseUrl, schemaOk },
        onboarding: onboardingState({ ...resources, schemaOk, publishedCount }),
      },
    };
  },

  /** The next page of one Base — one request per click on "Load more". */
  async loadMore(key, cursor) {
    return listRecords(baseFor(key), cursor);
  },

  /** One record named by the URL that is not on the loaded page. */
  async getRecord(recordId) {
    requireRead("records.get");
    if (!client) return null;
    const record = await client.records.get({ recordId }).catch(() => null);
    return record?.id ? toRaw(record) : null;
  },

  /**
   * Saving is a save. No `autoMerge` is passed either way, so Busabase's own
   * permission-aware default decides: with write access the change lands, without
   * it the same change becomes a ChangeRequest for someone who has it. The app
   * reports what came back rather than announcing an outcome in advance.
   */
  async save({ kind, recordId, baseCommitId, fields }) {
    const payload = { ...fields, "schema-version": 1 };
    if (recordId) {
      requireWrite("records.changeRequest");
      return client.records.changeRequest({
        recordId,
        operation: "update",
        fields: payload,
        message: `Update: ${payload.title ?? recordId}`,
        author: "airapp",
        ...(baseCommitId ? { baseCommitId } : {}),
      });
    }
    requireWrite("bases.createChangeRequest");
    const base = baseFor(kind === "pages" ? "pages" : "posts");
    return client.bases.createChangeRequest({
      baseId: base.baseId,
      fields: { status: "draft", ...payload },
      message: `New ${kind === "pages" ? "page" : "post"}: ${payload.title || "Untitled"}`,
      submittedBy: "airapp",
      idempotencyKey: crypto.randomUUID(),
    });
  },

  async setStatus({ recordId, baseCommitId, status, title, publishedAt }) {
    requireWrite("records.changeRequest");
    return client.records.changeRequest({
      recordId,
      operation: "update",
      fields: {
        status,
        // A first publish gets today's date; re-publishing keeps the original, so
        // a typo fix does not move the post to the top of the blog index.
        ...(status === "published"
          ? { "published-at": publishedAt || localDay() }
          : {}),
      },
      message: status === "published" ? `Publish: ${title}` : `Unpublish: ${title}`,
      author: "airapp",
      ...(baseCommitId ? { baseCommitId } : {}),
    });
  },
};
