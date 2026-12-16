// Behavior on Bases that do not fit on one page. The app runs against a fake
// Busabase REST server through its real provider and its real vendored SDK, so
// what is counted here is what the browser would send.
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { appConfig } from "../app/js/config.js";
import { createPagination } from "../app/js/pagination.js";

const metadata = (resourceKey) => ({ appId: appConfig.appId, resourceKey, schemaVersion: appConfig.schemaVersion });
const folder = {
  node: { id: "folder-1", type: "folder", slug: appConfig.folder.slug, metadata: metadata("app-root") },
  children: appConfig.bases.map((base) => ({
    id: `node-${base.key}`,
    type: "base",
    slug: base.slug,
    baseId: `base-${base.key}`,
    metadata: metadata(base.key),
  })),
};

const server = { bases: new Map(), requests: [], writes: [], nextId: 1, listPage: true, find: true, hold: null };
const recordRequests = () => server.requests.filter((request) => request.includes("/records"));

// Rows are given newest first, which is Busabase's default order.
function seed(key, rows) {
  server.bases.set(
    `base-${key}`,
    rows.map((fields) => {
      const id = `rec-${server.nextId++}`;
      return { id, baseId: `base-${key}`, headCommitId: `commit-${id}`, headCommit: { id: `commit-${id}`, payload: fields } };
    }),
  );
}

function stored(key, slug, value) {
  return server.bases.get(`base-${key}`).find((record) => record.headCommit.payload[slug] === value)?.headCommit.payload;
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function handle(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^.*\/api\/v1/, "");
  const query = url.searchParams;
  server.requests.push(`${request.method} ${path}${url.search}`);
  const rows = server.bases.get(query.get("baseId")) || [];

  if (request.method === "GET" && path === "/nodes") return json([{ ...folder.node, children: folder.children }]);
  if (request.method === "GET" && path === "/nodes/folder-1") return json({ type: "folder", ...folder });
  if (request.method === "GET" && path === "/records") {
    const limit = Number(query.get("limit") || 50);
    const offset = Number(query.get("cursor") || 0);
    const next = offset + limit;
    return json({ records: rows.slice(offset, next), nextCursor: next < rows.length ? String(next) : null });
  }
  if (request.method === "GET" && path === "/records/count") return json({ total: rows.length });
  if (request.method === "GET" && path === "/records/page" && server.listPage) {
    // A server older than `find` drops the parameter and answers with every record.
    const needle = server.find ? (query.get("find[query]") || "").toLowerCase() : "";
    if (server.hold) await server.hold(needle);
    const matching = needle
      ? rows.filter((record) => Object.values(record.headCommit.payload).some((value) => String(value).toLowerCase().includes(needle)))
      : rows;
    const pageSize = Number(query.get("pageSize") || 50);
    const totalPages = Math.ceil(matching.length / pageSize);
    const page = Math.min(Number(query.get("page") || 1), Math.max(1, totalPages));
    return json({ records: matching.slice((page - 1) * pageSize, page * pageSize), total: matching.length, totalPages, page, pageSize });
  }
  if (request.method === "GET" && path === "/records/get") {
    const found = rows.find((record) => record.headCommit.payload[query.get("fieldSlug")] === query.get("valueText"));
    return found ? json(found) : json({ code: "NOT_FOUND", status: 404, message: "Record not found" }, 404);
  }

  const update = path.match(/^\/records\/([^/]+)\/change-requests$/);
  if (request.method === "POST" && update) {
    const body = await request.json();
    server.writes.push(body);
    const record = [...server.bases.values()].flat().find((item) => item.id === decodeURIComponent(update[1]));
    record.headCommit.payload = { ...record.headCommit.payload, ...body.fields };
    return json({ id: `cr-${server.writes.length}`, status: "merged", materialized: true });
  }
  const create = path.match(/^\/bases\/([^/]+)\/change-requests$/);
  if (request.method === "POST" && create) {
    const body = await request.json();
    server.writes.push(body);
    const id = `rec-${server.nextId++}`;
    server.bases.get(decodeURIComponent(create[1])).unshift({
      id,
      baseId: decodeURIComponent(create[1]),
      headCommitId: `commit-${id}`,
      headCommit: { id: `commit-${id}`, payload: body.fields },
    });
    return json({ id: `cr-${server.writes.length}`, status: "merged", materialized: true });
  }
  return new Response("404 Not Found", { status: 404, headers: { "content-type": "text/plain" } });
}

globalThis.window = { location: { origin: "http://busabase.test", search: "" } };
globalThis.fetch = (input, init) => handle(input instanceof Request ? input : new Request(input, init));

const { busabaseProvider: provider } = await import("../app/js/providers/busabase-provider.js");

const filler = (count, make) => Array.from({ length: count }, (_, index) => make(index));

describe("rows that are not on the first page", () => {
  beforeEach(() => {
    Object.assign(server, { requests: [], writes: [], listPage: true, find: true, hold: null });
    seed("settings", []);
    seed("drafts", [
      ...filler(120, (index) => ({ "draft-id": `draft-new-${index}`, title: `Newer ${index}`, status: "needs_review" })),
      { "draft-id": "draft-old", title: "An older draft, three pages down", status: "needs_review" },
    ]);
  });

  test("a decision on a draft that is not on page 1 updates that draft", async () => {
    await provider.applyDecision("draft-old", { action: "approve", comment: "Good to go" });
    assert.equal(stored("drafts", "draft-id", "draft-old").status, "approved");
    assert.equal(stored("drafts", "draft-id", "draft-old")["decision-note"], "Good to go");
    assert.equal(server.bases.get("base-drafts").length, 121, "no duplicate draft was created");
    assert.ok(server.writes.length > 0 && server.writes.every((body) => !("autoMerge" in body)));
  });

  test("a decision on a draft that does not exist is refused and nothing is created", async () => {
    await assert.rejects(provider.applyDecision("draft-gone", { action: "approve" }), /not_found/);
    assert.equal(server.writes.length, 0);
  });

  test("the agent lock and the profile are read even when their rows are not on page 1", async () => {
    seed("settings", [
      ...filler(25, (index) => ({ "record-id": `other-${index}`, kind: "other" })),
      { "record-id": "busa-writer-profile", kind: "profile", payload: JSON.stringify({ audience: "operators" }) },
      { "record-id": "busa-writer-lock", kind: "lock", payload: JSON.stringify({ locked: true, message: "Drafting" }) },
    ]);
    const data = await provider.getState();
    assert.equal(data.lock.locked, true);
    assert.equal(data.lock.message, "Drafting");
    assert.equal(data.onboarding.completed, true);
    assert.equal(data.config_summary.audience, "operators");
  });
});

describe("a Base with 50,000 records", () => {
  const key = "drafts";
  const idSlug = "draft-id";
  const idOf = (row) => row.draft_id;
  const make = (index) => ({ "draft-id": `draft-${index}`, title: `Update number ${index}`, status: "needs_review" });
  const rows = filler(50_000, make);
  rows[4321] = { ...rows[4321], title: "The quarterly needle report" };
  rows[30001] = { ...rows[30001], title: "A haystack retrospective" };

  let loaded;
  let pagination;

  const listed = (query) =>
    pagination.rows(key, loaded, {
      id: idOf,
      matches: (row) => !query || String(row.title).toLowerCase().includes(query.toLowerCase()),
    });
  async function until(condition) {
    for (let waited = 0; !condition(); waited += 20) {
      if (waited > 5000) throw new Error("timed out");
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }

  async function open() {
    seed(key, rows);
    for (const base of appConfig.bases) if (base.key !== key) seed(base.key, []);
    pagination = createPagination({
      getProvider: async () => provider,
      pageSizes: Object.fromEntries(appConfig.bases.map((base) => [base.key, base.readLimit])),
      applyPage: (pageKey, pageRows) => {
        if (pageKey === key) loaded = pageRows;
      },
      render: () => {},
      label: (name) => name,
    });
    const data = await provider.getState();
    loaded = data.snapshot[key];
    await pagination.reset(data.pagination, data.totals);
    server.requests = [];
  }

  beforeEach(() => {
    Object.assign(server, { listPage: true, find: true, hold: null });
  });

  test("jumping to the last page is one request", async () => {
    await open();
    assert.match(pagination.control(key), /data-goto-page="drafts:1000"/);
    await pagination.goToPage(key, 1000);
    assert.equal(server.requests.length, 1, server.requests.join("\n"));
    assert.match(server.requests[0], /^GET \/records\/page\?/);
    assert.match(server.requests[0], /page=1000/);
    assert.deepEqual(
      loaded.map(idOf).sort(),
      filler(50, (index) => `draft-${49_950 + index}`).sort(),
    );
    assert.match(pagination.control(key), /Page 1000 of 1000/);
  });

  test("page N holds the records the cursor would have reached on page N", async () => {
    await open();
    const second = await provider.fetchPage(key, "50");
    server.requests = [];
    await pagination.goToPage(key, 2);
    assert.equal(recordRequests().length, 1);
    assert.deepEqual(loaded, second.rows);
  });

  test("without records.listPage there are no page numbers and no walking", async () => {
    server.listPage = false;
    await open();
    const pager = pagination.control(key);
    assert.doesNotMatch(pager, /pager-page/);
    assert.match(pager, /Next/);

    await pagination.goToPage(key, 1000);
    assert.deepEqual(recordRequests(), [], "a distant page must not be reached by following cursors");

    await pagination.goToPage(key, 2);
    assert.equal(recordRequests().length, 1);
    assert.match(recordRequests()[0], /^GET \/records\?.*cursor=50/);
    assert.ok(loaded.some((row) => idOf(row) === "draft-50"));

    server.requests = [];
    await pagination.goToPage(key, 1);
    assert.equal(recordRequests().length, 1);
    assert.ok(loaded.some((row) => idOf(row) === "draft-0"));
  });

  test("search finds a record that is not on page 1, and clearing it restores the list", async () => {
    await open();
    assert.ok(!loaded.some((row) => idOf(row) === "draft-4321"));
    pagination.sync(key, "quarterly needle");
    assert.ok(pagination.searching(key));
    await until(() => !pagination.searching(key));
    assert.ok(pagination.answered(key));
    assert.deepEqual(listed("quarterly needle").map(idOf), ["draft-4321"]);
    assert.equal(pagination.count(key), 1);

    pagination.sync(key, "");
    assert.ok(!pagination.answered(key));
    assert.deepEqual(listed(""), loaded);
    assert.equal(pagination.count(key), 50_000);
    // A draft opened from the results stays open after the box is cleared.
    assert.equal(pagination.found(key, (row) => idOf(row) === "draft-4321")?.title, "The quarterly needle report");
  });

  test("search results are paged by the server", async () => {
    await open();
    pagination.sync(key, "update number 1");
    await until(() => !pagination.searching(key));
    const expected = rows.filter((row) => row.title.toLowerCase().includes("update number 1"));
    assert.equal(pagination.count(key), expected.length);
    assert.match(pagination.control(key), /pager-page/);
    server.requests = [];
    await pagination.goToPage(key, 3);
    assert.equal(server.requests.length, 1);
    assert.match(server.requests[0], /find%5Bquery%5D=update\+number\+1|find\[query\]=update/);
    assert.deepEqual(
      listed("update number 1").map(idOf),
      expected.slice(100, 150).map((row) => row[idSlug]),
    );
  });

  test("typing is debounced", async () => {
    await open();
    for (const query of ["h", "ha", "hay", "haystack"]) pagination.sync(key, query);
    await until(() => !pagination.searching(key));
    const searched = server.requests.map((request) => new URL(request.split(" ")[1], "http://x").searchParams.get("find[query]"));
    assert.ok(searched.includes("haystack"));
    assert.ok(!searched.some((query) => ["h", "ha", "hay"].includes(query)));
  });

  test("a slow answer to an older query is discarded", async () => {
    await open();
    pagination.sync(key, "haystack");
    await until(() => !pagination.searching(key));

    let release;
    let arrived = false;
    server.hold = (needle) => {
      if (needle !== "quarterly needle") return null;
      arrived = true;
      return new Promise((resolve) => {
        release = resolve;
      });
    };
    pagination.sync(key, "quarterly needle");
    await until(() => arrived);
    pagination.sync(key, "haystack retro");
    await until(() => !pagination.searching(key));
    assert.deepEqual(listed("haystack retro").map(idOf), ["draft-30001"]);

    release();
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.deepEqual(listed("haystack retro").map(idOf), ["draft-30001"]);
    assert.equal(pagination.count(key), 1);
  });

  test("a server that ignores `find` keeps the loaded-rows search", async () => {
    server.find = false;
    await open();
    pagination.sync(key, "update number 7");
    await until(() => !pagination.searching(key));
    assert.ok(!pagination.answered(key));
    const shown = listed("update number 7");
    assert.ok(shown.length > 0 && shown.length < loaded.length);
    assert.deepEqual(shown, loaded.filter((row) => row.title.toLowerCase().includes("update number 7")));
    assert.match(pagination.control(key), /Searching the loaded rows only/);
  });
});
