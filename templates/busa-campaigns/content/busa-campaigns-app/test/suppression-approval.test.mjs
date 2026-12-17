// A send that targets an address on the suppression list must not get past approval or the
// hand-off, however far down that list the address is. The app's real provider, screen and
// vendored SDK (and the real hand-off script) run against a fake Busabase.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import http from "node:http";
import { beforeEach, describe, test } from "node:test";
import { promisify } from "node:util";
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

// `filters`: how this Busabase treats a `contains` filter. `broken`: the suppression list cannot be read.
const server = { bases: new Map(), suppressionReads: [], writes: [], filters: "applied", broken: false };

function seed(key, rows) {
  server.bases.set(
    `base-${key}`,
    rows.map((fields, index) => {
      const id = `rec-${key}-${index}`;
      return { id, baseId: `base-${key}`, headCommitId: `commit-${id}`, headCommit: { id: `commit-${id}`, payload: fields } };
    }),
  );
}

const statusOf = (sendId) =>
  server.bases.get("base-sends").find((record) => record.headCommit.payload["send-id"] === sendId).headCommit.payload.status;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

async function handle(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^.*\/api\/v1/, "");
  const query = url.searchParams;
  const baseId = query.get("baseId");
  const rows = server.bases.get(baseId) || [];

  if (path === "/__airapp/runtime") return json({ runtime: "hosted", hosted: true });
  if (request.method === "GET" && path === "/nodes") return json([{ ...folder.node, children: folder.children }]);
  if (request.method === "GET" && path === "/nodes/folder-1") return json({ type: "folder", ...folder });
  if (request.method === "GET" && path === "/records") {
    const needle = query.get("filters[0][value]");
    if (baseId === "base-suppression") {
      server.suppressionReads.push(needle);
      if (server.broken) return json({ code: "INTERNAL_SERVER_ERROR", message: "boom" }, 500);
      if (needle !== null && server.filters === "rejected") return json({ code: "BAD_REQUEST", message: "Invalid input" }, 400);
    }
    const matching =
      needle !== null && server.filters === "applied"
        ? rows.filter((record) =>
            String(record.headCommit.payload[query.get("filters[0][fieldSlug]")] ?? "")
              .toLowerCase()
              .includes(needle.toLowerCase()),
          )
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

const unsubscribed = (count) =>
  Array.from({ length: count }, (_, index) => ({
    "entry-id": `sup-${index}`,
    address: `gone-${index}@example.org`,
    reason: "unsubscribe",
  }));
const dana = { "entry-id": "sup-dana", address: "Dana@Example.com", reason: "unsubscribe" };
const send = (id, addresses) => ({
  "send-id": id,
  subject: "Autumn launch",
  status: "needs_review",
  "target-addresses": typeof addresses === "string" ? addresses : JSON.stringify(addresses),
});

function reset() {
  Object.assign(server, { suppressionReads: [], writes: [], filters: "applied", broken: false });
  seed("settings", []);
  seed("segments", []);
  seed("suppression", [...unsubscribed(120), dana]);
  seed("sends", [
    send("send-dana", ["sam@example.net", "dana@example.com"]),
    send("send-clean", ["sam@example.net"]),
    send("send-garbled", "dana@example.com, sam@example.net"),
  ]);
}

describe("approving a send", () => {
  beforeEach(reset);
  const approve = (id) => provider.applyDecision(id, { action: "approve" });

  test("is refused when a recipient unsubscribed further down the list than the loaded page", async () => {
    const loaded = (await provider.getState()).suppression.entries;
    assert.ok(!loaded.some((entry) => entry.address === dana.address), "the fixture must put her past page 1");
    await assert.rejects(approve("send-dana"), { code: "RECIPIENT_SUPPRESSED", addresses: ["dana@example.com"] });
    assert.equal(statusOf("send-dana"), "needs_review");
    assert.equal(server.writes.length, 0);
  });

  test("asks about the send's own addresses instead of reading the list", async () => {
    server.suppressionReads = [];
    await approve("send-clean");
    assert.deepEqual(server.suppressionReads, ["sam@example.net"]);
  });

  test("is refused on a Busabase that ignores the filter", async () => {
    server.filters = "ignored";
    await assert.rejects(approve("send-dana"), { code: "RECIPIENT_SUPPRESSED" });
    assert.equal(server.writes.length, 0);
  });

  test("is refused on a Busabase that rejects the filter", async () => {
    server.filters = "rejected";
    await assert.rejects(approve("send-dana"), { code: "RECIPIENT_SUPPRESSED" });
    assert.equal(server.writes.length, 0);
  });

  test("is refused when the suppression list cannot be read", async () => {
    server.broken = true;
    await assert.rejects(approve("send-clean"), { code: "SUPPRESSION_UNCHECKED" });
    assert.equal(statusOf("send-clean"), "needs_review");
    assert.equal(server.writes.length, 0);
  });

  test("is refused when the send's recipients cannot be read", async () => {
    await assert.rejects(approve("send-garbled"), { code: "RECIPIENTS_UNREADABLE" });
    assert.equal(server.writes.length, 0);
  });

  test("goes through when no recipient is suppressed", async () => {
    await approve("send-clean");
    assert.equal(statusOf("send-clean"), "approved");
  });

  test("request changes and block do not wait for the list", async () => {
    server.broken = true;
    await provider.applyDecision("send-dana", { action: "request_changes" });
    assert.equal(statusOf("send-dana"), "changes_requested");
    await provider.applyDecision("send-dana", { action: "block" });
    assert.equal(statusOf("send-dana"), "blocked");
  });
});

describe("the approval screen", () => {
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

  test("says why the send was not approved, in the operator's language", async () => {
    reset();
    const nodes = new Map();
    const byId = (id) => nodes.get(id) || nodes.set(id, element()).get(id);
    globalThis.document = {
      body: element(),
      documentElement: element(),
      getElementById: byId,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
    };
    Object.assign(globalThis.window, {
      addEventListener() {},
      dispatchEvent() {},
      matchMedia: () => ({ matches: false }),
    });
    Object.assign(globalThis.window.location, { hash: "", pathname: "/" });
    globalThis.location = globalThis.window.location;
    globalThis.history = { state: null, replaceState() {}, back() {} };
    globalThis.localStorage = { getItem: () => "en", setItem() {} };

    const { state } = await import("../app/app.js");
    for (let waited = 0; !state.snapshot; waited += 20) {
      if (waited > 5000) throw new Error("the desk did not load");
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    const { submitDecision } = await import("../app/js/campaign-views.js");
    const card = { querySelector: () => null };

    state.lang = "en";
    await submitDecision("send-dana", "approve", card);
    assert.match(state.notice, /^Not approved: dana@example\.com is on the suppression list/);

    state.lang = "zh";
    await submitDecision("send-dana", "approve", card);
    assert.match(state.notice, /^未批准：dana@example\.com 在抑制名单上/);

    server.broken = true;
    await submitDecision("send-clean", "approve", card);
    assert.match(state.notice, /^未批准：暂时无法核对抑制名单/);
    assert.equal(server.writes.length, 0);
  });
});

describe("the hand-off script", () => {
  test("blocks an approved send whose recipient is past row 1,000 of the suppression list", async () => {
    reset();
    seed("suppression", [...unsubscribed(1100), dana]);
    seed("sends", [{ ...send("send-dana", ["dana@example.com"]), status: "approved", deliverability: JSON.stringify({ spf_pass: true, dkim_pass: true, dmarc_pass: true, spam_score: 1, inbox_readiness: 0.95 }) }]);

    const listener = http.createServer(async (req, res) => {
      const response = await handle(new Request(`http://127.0.0.1${req.url}`));
      res.writeHead(response.status, { "content-type": response.headers.get("content-type") });
      res.end(await response.text());
    });
    await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
    try {
      const script = new URL("../../../scripts/execute_decisions.mjs", import.meta.url).pathname;
      const { stdout } = await promisify(execFile)(process.execPath, [script], {
        env: { PATH: process.env.PATH, BUSABASE_BASE_URL: `http://127.0.0.1:${listener.address().port}` },
      });
      const report = JSON.parse(stdout.slice(stdout.indexOf("{"), stdout.lastIndexOf("}") + 1));
      assert.deepEqual(
        report.results.map(({ send_id, status }) => ({ send_id, status })),
        [{ send_id: "send-dana", status: "blocked" }],
      );
    } finally {
      listener.close();
    }
  });
});

describe("sends that have been waiting since they were approved", () => {
  const daysAgo = (days) => new Date(Date.now() - days * 86_400_000).toISOString();
  const approved = (id, decidedAt) => ({
    ...send(id, ["sam@example.net"]),
    status: "approved",
    deliverability: JSON.stringify({ spf_pass: true, dkim_pass: true, dmarc_pass: true, spam_score: 1, inbox_readiness: 0.95 }),
    ...(decidedAt ? { "decided-at": decidedAt } : {}),
  });

  async function handOff(...args) {
    const listener = http.createServer(async (req, res) => {
      let body = "";
      for await (const chunk of req) body += chunk;
      const response = await handle(
        new Request(`http://127.0.0.1${req.url}`, {
          method: req.method,
          ...(body ? { body, headers: { "content-type": "application/json" } } : {}),
        }),
      );
      res.writeHead(response.status, { "content-type": response.headers.get("content-type") });
      res.end(await response.text());
    });
    await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
    try {
      const script = new URL("../../../scripts/execute_decisions.mjs", import.meta.url).pathname;
      const { stdout, stderr } = await promisify(execFile)(process.execPath, [script, "--apply", ...args], {
        env: { PATH: process.env.PATH, BUSABASE_BASE_URL: `http://127.0.0.1:${listener.address().port}` },
      });
      const report = JSON.parse(stdout.slice(stdout.indexOf("{"), stdout.lastIndexOf("}") + 1));
      return { stderr, waiting: (report.needs_confirmation || []).map((entry) => entry.send_id) };
    } finally {
      listener.close();
    }
  }

  beforeEach(() => {
    reset();
    seed("suppression", [dana]);
    seed("sends", [approved("send-new", daysAgo(0)), approved("send-old", daysAgo(40)), approved("send-undated"), approved("send-week", daysAgo(6))]);
  });

  test("only the recent ones are handed off; the rest are listed", async () => {
    const result = await handOff();
    assert.deepEqual(result.waiting.sort(), ["send-old", "send-undated"]);
    assert.match(result.stderr, /--confirm-old/);
    assert.deepEqual(
      ["send-new", "send-week", "send-old", "send-undated"].map(statusOf),
      ["done", "done", "approved", "approved"],
    );
  });

  test("--confirm-old releases only the ones it names", async () => {
    const result = await handOff("--confirm-old=send-old");
    assert.deepEqual(result.waiting, ["send-undated"]);
    assert.deepEqual(["send-old", "send-undated"].map(statusOf), ["done", "approved"]);
  });
});
