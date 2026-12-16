// scripts/execute_decisions.mjs has to post every approved review, including the ones that
// are not on the first page of the Base. It runs for real here, against a fake Busabase
// and with a stand-in `gh` on PATH that only records what it was asked to do.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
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

// 130 reviews, newest first. One approval is on the first page, one is far below it.
const APPROVED = new Set([3, 127]);
const daysAgo = (days) => new Date(Date.now() - days * 86_400_000).toISOString();
// Approved just now, unless a test says otherwise (`undefined`: the row carries no date).
const seed = (decidedAt = {}) =>
  Array.from({ length: 130 }, (_, index) => ({
    id: `rec-${index}`,
    baseId: "base-reviews",
    headCommitId: `commit-${index}`,
    headCommit: {
      id: `commit-${index}`,
      payload: {
        "item-id": `pr-${index}`,
        repo: "acme/widgets",
        number: index,
        "decision-action": "approve",
        status: APPROVED.has(index) ? "approved" : "needs_review",
        "decided-at": index in decidedAt ? decidedAt[index] : daysAgo(0),
      },
    },
  }));

// `valueFilters`: what this Busabase does with the parameter.
function fakeBusabase({ valueFilters = "applied", stuckCursor = false, decidedAt = {} }) {
  const records = seed(decidedAt);
  const lists = [];
  const listener = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://busabase.test");
    const route = url.pathname.replace(/^.*\/api\/v1/, "");
    const query = url.searchParams;
    const json = (body, status = 200) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    let raw = "";
    for await (const chunk of req) raw += chunk;

    if (req.method === "GET" && route === "/nodes") return json([{ ...folder.node, children: folder.children }]);
    if (req.method === "GET" && route === "/nodes/folder-1") return json({ type: "folder", ...folder });
    if (req.method === "GET" && route === "/records") {
      lists.push(query);
      const field = query.get("valueFilters[0][fieldSlug]");
      if (field && valueFilters === "rejected") return json({ code: "BAD_REQUEST", status: 400, message: "Input validation failed" }, 400);
      const matching =
        field && valueFilters === "applied"
          ? records.filter((record) => record.headCommit.payload[field] === query.get("valueFilters[0][value]"))
          : records;
      const limit = Number(query.get("limit") || 50);
      if (stuckCursor) return json({ records: matching.slice(0, 1), nextCursor: "again" });
      const offset = Number(query.get("cursor") || 0);
      return json({ records: matching.slice(offset, offset + limit), nextCursor: offset + limit < matching.length ? String(offset + limit) : null });
    }
    if (req.method === "GET" && route === "/records/get") {
      const found = records.find((record) => record.headCommit.payload[query.get("fieldSlug")] === query.get("valueText"));
      return found ? json(found) : json({ code: "NOT_FOUND", status: 404, message: "Record not found" }, 404);
    }
    const update = route.match(/^\/records\/([^/]+)\/change-requests$/);
    if (req.method === "POST" && update) {
      const record = records.find((item) => item.id === update[1]);
      record.headCommit.payload = { ...record.headCommit.payload, ...JSON.parse(raw).fields };
      return json({ id: `cr-${record.id}`, status: "merged", materialized: true });
    }
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("404 Not Found");
  });
  return { listener, records, lists };
}

async function run(options = {}) {
  const server = fakeBusabase(options);
  await new Promise((resolve) => server.listener.listen(0, "127.0.0.1", resolve));
  const bin = await mkdtemp(path.join(os.tmpdir(), "busa-pr-review-test-"));
  const calls = path.join(bin, "calls.txt");
  await writeFile(calls, "");
  await writeFile(path.join(bin, "gh"), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${calls}'\n`);
  await chmod(path.join(bin, "gh"), 0o755);
  try {
    const script = new URL("../../../scripts/execute_decisions.mjs", import.meta.url).pathname;
    const outcome = await promisify(execFile)(process.execPath, [script, "--apply", ...(options.args || [])], {
      env: { PATH: `${bin}:${process.env.PATH}`, BUSABASE_BASE_URL: `http://127.0.0.1:${server.listener.address().port}` },
      timeout: 30_000,
    }).then(
      (done) => ({ ...done, code: 0 }),
      (error) => ({ stdout: error.stdout, stderr: error.stderr, code: error.code }),
    );
    return {
      ...outcome,
      ...server,
      posted: (await readFile(calls, "utf8")).split("\n").filter(Boolean).map((line) => line.replace(/ --body-file .*/, "")),
      done: server.records.filter((record) => record.headCommit.payload.status === "done").map((record) => record.id),
    };
  } finally {
    server.listener.close();
    await rm(bin, { recursive: true, force: true });
  }
}

const both = ["pr review 3 --repo acme/widgets --approve", "pr review 127 --repo acme/widgets --approve"];

describe("posting approved reviews", () => {
  test("posts the ones past the first page, asking the server only for approved rows", async () => {
    const result = await run();
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.posted, both);
    assert.deepEqual(result.done, ["rec-3", "rec-127"]);
    assert.equal(result.lists.length, 1);
    assert.equal(result.lists[0].get("valueFilters[0][fieldSlug]"), "status");
    assert.equal(result.lists[0].get("valueFilters[0][value]"), "approved");
  });

  test("still posts them on a Busabase that ignores valueFilters", async () => {
    const result = await run({ valueFilters: "ignored" });
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.posted, both);
  });

  test("still posts them on a Busabase that rejects valueFilters", async () => {
    const result = await run({ valueFilters: "rejected" });
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.posted, both);
  });

  test("posts nothing when the server keeps handing back the same cursor", async () => {
    const result = await run({ stuckCursor: true });
    assert.equal(result.code, 1);
    assert.match(result.stderr, /same page cursor twice/);
    assert.deepEqual(result.posted, []);
  });
});

describe("approvals that have been waiting", () => {
  const waiting = (result) => (JSON.parse(result.stdout).needs_confirmation || []).map((entry) => entry.item_id);
  const review = (number) => `pr review ${number} --repo acme/widgets --approve`;

  test("one from weeks ago is listed for the user and never reaches gh", async () => {
    const result = await run({ decidedAt: { 127: daysAgo(40) } });
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.posted, [review(3)]);
    assert.deepEqual(result.done, ["rec-3"]);
    assert.deepEqual(waiting(result), ["pr-127"]);
    assert.equal(JSON.parse(result.stdout).needs_confirmation[0].days_ago, 40);
    assert.match(result.stderr, /--confirm-old/);
  });

  test("so is one with no approval date", async () => {
    const result = await run({ decidedAt: { 127: undefined } });
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.posted, [review(3)]);
    assert.deepEqual(waiting(result), ["pr-127"]);
  });

  test("one from six days ago does not wait", async () => {
    const result = await run({ decidedAt: { 127: daysAgo(6) } });
    assert.deepEqual(result.posted, both);
    assert.deepEqual(waiting(result), []);
  });

  test("--confirm-old releases only the ones it names", async () => {
    const result = await run({ decidedAt: { 3: daysAgo(40), 127: daysAgo(40) }, args: ["--confirm-old=pr-127"] });
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.posted, [review(127)]);
    assert.deepEqual(waiting(result), ["pr-3"]);
  });
});
