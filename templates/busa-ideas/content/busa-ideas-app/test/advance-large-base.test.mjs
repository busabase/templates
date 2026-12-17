// Advancing an Idea asks two things: which Idea, and is any of its questions still open.
// Neither answer may depend on what happens to be on the first page of a Base. The app's
// real provider and vendored SDK run against a fake Busabase.
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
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

const server = { bases: new Map(), writes: [], valueFilters: "applied" };

function seed(key, rows) {
  server.bases.set(
    `base-${key}`,
    rows.map((fields, index) => {
      const id = `rec-${key}-${index}`;
      return { id, baseId: `base-${key}`, headCommitId: `commit-${id}`, headCommit: { id: `commit-${id}`, payload: fields } };
    }),
  );
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function handle(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^.*\/api\/v1/, "");
  const query = url.searchParams;
  const rows = server.bases.get(query.get("baseId")) || [];

  if (path === "/__airapp/runtime") return json({ runtime: "hosted", hosted: true });
  if (request.method === "GET" && path === "/nodes") return json([{ ...folder.node, children: folder.children }]);
  if (request.method === "GET" && path === "/nodes/folder-1") return json({ type: "folder", ...folder });
  if (request.method === "GET" && path === "/change-requests") return json({ changeRequests: [], nextCursor: null });
  if (request.method === "GET" && path === "/records") {
    const field = query.get("valueFilters[0][fieldSlug]");
    if (field && server.valueFilters === "rejected") return json({ code: "BAD_REQUEST", status: 400, message: "Input validation failed" }, 400);
    const matching =
      field && server.valueFilters === "applied"
        ? rows.filter((record) => record.headCommit.payload[field] === query.get("valueFilters[0][value]"))
        : rows;
    const limit = Number(query.get("limit") || 50);
    const offset = Number(query.get("cursor") || 0);
    const next = offset + limit;
    return json({ records: matching.slice(offset, next), nextCursor: next < matching.length ? String(next) : null });
  }
  if (request.method === "GET" && path === "/records/count") return json({ total: rows.length });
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
  return new Response("404 Not Found", { status: 404, headers: { "content-type": "text/plain" } });
}

globalThis.window = { location: { origin: "http://busabase.test", search: "" } };
globalThis.fetch = (input, init) =>
  handle(input instanceof Request ? input : new Request(new URL(String(input), "http://busabase.test"), init));

const { busabaseProvider: provider } = await import("../app/js/providers/busabase-provider.js");

// Both Bases hold 120 rows, more than two pages. Idea 5 is on the first page and Idea 110 on the third.
const idea = (index) => ({
  "record-id": `idea-${index}`,
  title: `Idea ${index}`,
  stage: "idea",
  "one-liner": "A desk for invoices",
  who: "Finance leads",
});
const question = (index, fields = {}) => ({
  "record-id": `q-${index}`,
  "idea-id": "idea-0",
  stage: "idea",
  question: `Question ${index}`,
  answer: "Yes",
  status: "answered",
  ...fields,
});
const stageOf = (id) =>
  server.bases.get("base-ideas").find((record) => record.headCommit.payload["record-id"] === id).headCommit.payload.stage;
const advance = (id) => provider.applyDecision({ action: "advance", idea_id: id });

describe("advancing an idea", () => {
  beforeEach(async () => {
    Object.assign(server, { writes: [], valueFilters: "applied" });
    seed("settings", []);
    seed("documents", []);
    seed("ideas", Array.from({ length: 120 }, (_, index) => idea(index)));
    seed(
      "questions",
      Array.from({ length: 120 }, (_, index) =>
        index === 115 ? question(index, { "idea-id": "idea-5", answer: "", status: "open" }) : question(index),
      ),
    );
    // The app loads before anyone can press Advance.
    await provider.getState();
  });

  test("works for an idea past the first page", async () => {
    const result = await advance("idea-110");
    assert.equal(result.stage, "brd");
    assert.equal(stageOf("idea-110"), "brd");
  });

  test("is blocked by an open question past the first page", async () => {
    await assert.rejects(advance("idea-5"), /1 unanswered question/);
    assert.equal(stageOf("idea-5"), "idea");
    assert.equal(server.writes.length, 0);
  });

  for (const behaviour of ["ignored", "rejected"]) {
    test(`is still blocked by it on a Busabase where valueFilters is ${behaviour}`, async () => {
      server.valueFilters = behaviour;
      await assert.rejects(advance("idea-5"), /1 unanswered question/);
      assert.equal(server.writes.length, 0);
    });

    test(`still works for the far idea on a Busabase where valueFilters is ${behaviour}`, async () => {
      server.valueFilters = behaviour;
      assert.equal((await advance("idea-110")).stage, "brd");
    });
  }

  test("goes through once that question is answered", async () => {
    const open = server.bases.get("base-questions")[115].headCommit.payload;
    Object.assign(open, { answer: "Two pilot customers", status: "answered" });
    assert.equal((await advance("idea-5")).stage, "brd");
  });

  test("still refuses an idea that does not exist", async () => {
    await assert.rejects(advance("idea-gone"), /Unknown idea: idea-gone/);
    assert.equal(server.writes.length, 0);
  });
});
