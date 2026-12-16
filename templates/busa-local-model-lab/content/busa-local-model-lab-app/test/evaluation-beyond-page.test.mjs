// Promote / Hold has to work on an evaluation run that is not on the loaded page. The app's
// real screen code, provider and vendored SDK run against a fake Busabase and a DOM stub.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { before, beforeEach, describe, test } from "node:test";
import { appConfig } from "../app/js/config.js";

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

// 60 runs, each a baseline and an adapter row, 50 rows to a page: RUN-055 is on the third.
const runId = (index) => `RUN-${String(index).padStart(3, "0")}`;
const evaluations = Array.from({ length: 120 }, (_, row) => {
  const run = runId(Math.floor(row / 2));
  const role = row % 2 ? "adapter" : "baseline";
  const id = `rec-${run}-${role}`;
  return {
    id,
    baseId: "base-evaluations",
    headCommitId: `commit-${id}`,
    headCommit: {
      id: `commit-${id}`,
      payload: { "evaluation-id": `${run}-${role}`, "run-id": run, "model-role": role, "schema-valid-pct": role === "adapter" ? 93 : 41, verdict: "" },
    },
  };
});

const server = { writes: [], valueFilters: "applied" };
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function handle(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^.*\/api\/v1/, "");
  const query = url.searchParams;
  const all = query.get("baseId") === "base-evaluations" ? evaluations : [];

  if (path === "/__airapp/runtime") return json({ runtime: "hosted", hosted: true });
  if (path.startsWith("/i18n/")) return json(JSON.parse(await readFile(new URL(`../app${path}`, import.meta.url), "utf8")));
  if (request.method === "GET" && path === "/nodes") return json([{ ...folder.node, children: folder.children }]);
  if (request.method === "GET" && path === "/nodes/folder-1") return json({ type: "folder", ...folder });
  if (request.method === "GET" && path === "/records") {
    const field = query.get("valueFilters[0][fieldSlug]");
    if (field && server.valueFilters === "rejected") return json({ code: "BAD_REQUEST", status: 400, message: "Input validation failed" }, 400);
    let rows = all;
    if (field && server.valueFilters === "applied") rows = rows.filter((record) => record.headCommit.payload[field] === query.get("valueFilters[0][value]"));
    const contains = query.get("filters[0][fieldSlug]");
    if (contains) rows = rows.filter((record) => String(record.headCommit.payload[contains] ?? "").includes(query.get("filters[0][value]")));
    const limit = Number(query.get("limit") || 50);
    const offset = Number(query.get("cursor") || 0);
    const next = offset + limit;
    return json({ records: rows.slice(offset, next), nextCursor: next < rows.length ? String(next) : null });
  }
  if (request.method === "GET" && path === "/records/count") return json({ total: all.length });
  const update = path.match(/^\/records\/([^/]+)\/change-requests$/);
  if (request.method === "POST" && update) {
    const body = await request.json();
    const id = decodeURIComponent(update[1]);
    server.writes.push({ id, verdict: body.fields.verdict });
    const record = evaluations.find((item) => item.id === id);
    record.headCommit.payload = { ...record.headCommit.payload, ...body.fields };
    return json({ id: `cr-${server.writes.length}`, status: "merged", materialized: true });
  }
  return new Response("404 Not Found", { status: 404, headers: { "content-type": "text/plain" } });
}

// Just enough browser for app.js to boot into. Elements remember what is assigned to them.
const element = () =>
  new Proxy(
    { dataset: {}, value: "" },
    {
      get(target, key) {
        if (key in target || typeof key !== "string") return target[key];
        if (key === "classList") return { add() {}, remove() {}, toggle() {}, contains: () => false };
        if (key === "querySelector") return () => element();
        if (key === "querySelectorAll") return () => [];
        return () => {};
      },
    },
  );
const nodes = new Map();
const find = (selector) => nodes.get(selector) || nodes.set(selector, element()).get(selector);
const listeners = {};
const location = { origin: "http://busabase.test", search: "", hash: "", pathname: "/" };
Object.assign(globalThis, {
  location,
  history: { state: null, replaceState() {}, back() {} },
  localStorage: { getItem: () => "en", setItem() {} },
  CSS: { escape: (value) => value },
  window: {
    location,
    addEventListener: (type, listener) => {
      listeners[type] = listener;
    },
    matchMedia: () => ({ matches: false }),
  },
  document: {
    body: element(),
    documentElement: element(),
    querySelector: find,
    querySelectorAll: () => [],
    addEventListener: (type, listener) => {
      listeners[type] = listener;
    },
  },
  fetch: (input, init) =>
    handle(input instanceof Request ? input : new Request(new URL(String(input), "http://busabase.test"), init)),
});

const list = () => String(find("#listPanel").innerHTML || "");
const detail = () => String(find("#detailBody").innerHTML || "");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(condition, what) {
  for (let waited = 0; !condition(); waited += 20) {
    if (waited > 5000) throw new Error(`timed out waiting for ${what}; the detail shows: ${detail().slice(0, 300)}`);
    await wait(20);
  }
}
function goTo(hash) {
  location.hash = hash;
  listeners.hashchange();
}
function click(selector, dataset) {
  listeners.click({
    target: { closest: (asked) => (asked === selector ? { dataset } : asked === "a, button" ? {} : null) },
  });
}
const decide = (evaluationId, verdict) => click("[data-evaluation-verdict]", { evaluationId, evaluationVerdict: verdict });
async function refresh() {
  goTo("#/overview");
  await find("#refresh").reload();
}

describe("deciding on an evaluation run that is not on the loaded page", () => {
  before(async () => {
    const refreshButton = find("#refresh");
    refreshButton.addEventListener = (type, listener) => {
      refreshButton.reload = listener;
    };
    await import("../app/app.js");
    await until(() => find("#loadState").hidden === true, "the lab to load");
  });

  beforeEach(async () => {
    Object.assign(server, { writes: [], valueFilters: "applied" });
    await refresh();
  });

  test("a link to it opens the comparison, with its buttons", async () => {
    goTo("#/evaluations");
    assert.ok(!list().includes("RUN-055"), "it must not be on the loaded page");
    goTo("#/evaluations?peek=RUN-055");
    await until(() => detail().includes('data-evaluation-verdict="promote"'), "the Promote button");
    assert.match(detail(), /data-evaluation-id="RUN-055-adapter"/);
    assert.match(detail(), /41%/, "the baseline it is compared against");
  });

  test("Promote saves the verdict, and the run is still on screen", async () => {
    goTo("#/evaluations?peek=RUN-055");
    await until(() => detail().includes('data-evaluation-verdict="promote"'), "the Promote button");
    decide("RUN-055-adapter", "promote");
    await until(() => server.writes.length, "the verdict to be written");
    assert.deepEqual(server.writes, [{ id: "rec-RUN-055-adapter", verdict: "promote" }]);
    await until(() => detail().includes("status-promote"), "the run with its new verdict");
  });

  test("Hold on a run reached with Load more leaves that run on screen", async () => {
    goTo("#/evaluations");
    click("[data-load-more]", { loadMore: "evaluations" });
    await until(() => list().includes("RUN-030"), "the second page");
    goTo("#/evaluations?peek=RUN-030");
    await until(() => detail().includes('data-evaluation-verdict="hold"'), "the Hold button");
    decide("RUN-030-adapter", "hold");
    await until(() => server.writes.length, "the verdict to be written");
    await until(() => !list().includes("RUN-030"), "the list to reload to its first page");
    await until(() => detail().includes("status-hold"), "the run with its new verdict");
  });

  for (const behaviour of ["ignored", "rejected"]) {
    test(`a link still opens it on a Busabase where valueFilters is ${behaviour}`, async () => {
      server.valueFilters = behaviour;
      goTo("#/evaluations?peek=RUN-057");
      await until(() => detail().includes('data-evaluation-id="RUN-057-adapter"'), "the comparison");
      assert.match(detail(), /41%/);
    });
  }

  test("a run that does not exist still says it could not be read", async () => {
    goTo("#/evaluations?peek=RUN-999");
    await until(() => detail().includes("could not be read"), "the missing-record message");
  });

  test("a verdict whose evaluation is gone says so instead of doing nothing", async () => {
    goTo("#/evaluations?peek=RUN-001");
    await until(() => detail().includes('data-evaluation-verdict="promote"'), "the Promote button");
    decide("RUN-001-adapter-deleted", "promote");
    await until(() => detail().includes('class="notice-banner"'), "a message");
    assert.match(detail(), /notice-banner" role="status">This record is not in the loaded pages and could not be read\./);
    assert.equal(server.writes.length, 0);
  });
});
