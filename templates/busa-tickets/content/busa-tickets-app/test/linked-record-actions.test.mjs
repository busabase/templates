// A link can open a record that is not on the loaded page. Its buttons have to work like
// any other record's. The app's real screen code, provider and vendored SDK run against a
// fake Busabase and a DOM stub.
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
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

const bases = new Map();
function seed(key, rows) {
  bases.set(
    `base-${key}`,
    rows.map((fields, index) => {
      const id = `rec-${key}-${index}`;
      return { id, baseId: `base-${key}`, headCommitId: `commit-${id}`, headCommit: { id: `commit-${id}`, payload: fields } };
    }),
  );
}

// 60 rows per list, 50 to a page: row 55 is only reachable by its link.
const many = (row) => Array.from({ length: 60 }, (_, index) => row(String(index).padStart(3, "0")));
seed("intake", many((n) => ({ "intake-id": `IN-${n}`, reporter: `Tenant ${n}`, channel: "email", "triage-state": "new" })));
seed("tickets", many((n) => ({ "ticket-id": `T-${n}`, title: `Leak ${n}`, status: "open", category: "other", urgency: "normal" })));
seed("proposals", many((n) => ({ "proposal-id": `P-${n}`, "ticket-id": `T-${n}`, title: `Send a plumber ${n}`, status: "needs_review" })));
seed("crews", []);
seed("sync-log", []);
seed("settings", []);

const writes = [];
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function handle(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^.*\/api\/v1/, "");
  const query = url.searchParams;
  const rows = bases.get(query.get("baseId")) || [];

  if (path === "/__airapp/runtime") return json({ runtime: "hosted", hosted: true });
  if (request.method === "GET" && path === "/nodes") return json([{ ...folder.node, children: folder.children }]);
  if (request.method === "GET" && path === "/nodes/folder-1") return json({ type: "folder", ...folder });
  if (request.method === "GET" && path === "/records") {
    const limit = Number(query.get("limit") || 50);
    const offset = Number(query.get("cursor") || 0);
    const next = offset + limit;
    return json({ records: rows.slice(offset, next), nextCursor: next < rows.length ? String(next) : null });
  }
  if (request.method === "GET" && path === "/records/count") return json({ total: rows.length });
  if (request.method === "GET" && path === "/records/get") {
    const found = rows.find((record) => record.headCommit.payload[query.get("fieldSlug")] === query.get("valueText"));
    return found ? json(found) : json({ code: "NOT_FOUND", status: 404, message: "Record not found" }, 404);
  }
  const update = path.match(/^\/records\/([^/]+)\/change-requests$/);
  if (request.method === "POST" && update) {
    const body = await request.json();
    const id = decodeURIComponent(update[1]);
    writes.push({ id, fields: body.fields });
    const record = [...bases.values()].flat().find((item) => item.id === id);
    record.headCommit.payload = { ...record.headCommit.payload, ...body.fields };
    return json({ id: `cr-${writes.length}`, status: "merged", materialized: true });
  }
  return new Response("404 Not Found", { status: 404, headers: { "content-type": "text/plain" } });
}

// Just enough browser for app.js to boot into.
const element = () =>
  new Proxy(
    { dataset: {}, options: [], value: "" },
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
const listeners = {};
const location = { origin: "http://busabase.test", search: "", hash: "", pathname: "/" };
Object.assign(globalThis, {
  location,
  history: { state: null, replaceState() {}, back() {} },
  localStorage: { getItem: () => "en", setItem() {} },
  window: {
    location,
    addEventListener: (type, listener) => {
      listeners[type] = listener;
    },
    dispatchEvent() {},
    matchMedia: () => ({ matches: false }),
  },
  document: {
    body: element(),
    documentElement: element(),
    getElementById: (id) => nodes.get(id) || nodes.set(id, element()).get(id),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
  },
  fetch: (input, init) =>
    handle(input instanceof Request ? input : new Request(new URL(String(input), "http://busabase.test"), init)),
});

async function until(condition, what) {
  for (let waited = 0; !condition(); waited += 20) {
    if (waited > 5000) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

describe("acting on a record opened by link", () => {
  let state;
  let submitDecision;

  before(async () => {
    ({ state } = await import("../app/app.js"));
    ({ submitDecision } = await import("../app/js/ticket-views.js"));
    await until(() => state.snapshot, "the desk to load");
  });

  async function open(hash, view, id) {
    location.hash = hash;
    listeners.hashchange();
    await until(() => state.extra[view].get(id), `${id} to be read by its id`);
    writes.length = 0;
  }

  test("a dispatch proposal can be approved", async () => {
    assert.ok(!state.snapshot.dispatch_proposals.some((item) => item.id === "P-055"), "it must not be on the loaded page");
    await open("#/dispatch?peek=P-055", "dispatch", "P-055");
    await submitDecision("P-055", "approve");
    assert.doesNotMatch(state.notice, /Unknown item id/);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].id, "rec-proposals-55");
    assert.equal(writes[0].fields.status, "approved");
  });

  test("an intake item can be ignored", async () => {
    assert.ok(!state.snapshot.intake.some((item) => item.id === "IN-055"), "it must not be on the loaded page");
    await open("#/intake/IN-055", "intake", "IN-055");
    await submitDecision("IN-055", "ignore");
    assert.doesNotMatch(state.notice, /Unknown item id/);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].id, "rec-intake-55");
    assert.equal(writes[0].fields["decision-action"], "ignore");
  });

  test("a ticket's resolution note can be saved", async () => {
    assert.ok(!state.snapshot.tickets.some((item) => item.id === "T-055"), "it must not be on the loaded page");
    await open("#/board/T-055", "board", "T-055");
    await submitDecision("T-055", "revise");
    assert.doesNotMatch(state.notice, /Unknown item id/);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].id, "rec-tickets-55");
    assert.match(writes[0].fields.history, /resolution_note/);
  });

  test("an id that exists nowhere is still refused", async () => {
    writes.length = 0;
    await submitDecision("T-999", "revise");
    assert.equal(state.notice, "Unknown item id: T-999");
    assert.equal(writes.length, 0);
  });
});
