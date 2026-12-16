// scripts/execute_ui_decisions.ts has to execute every decision in the review batch, not
// only those on the first page of it. It runs for real here, against a fake Busabase and
// with stand-ins for IMAP and SMTP that only record what they were asked to do.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { appConfig } from "../app/js/config.js";

const metadata = (resourceKey) => ({ appId: appConfig.appId, resourceKey, schemaVersion: appConfig.schemaVersion });
const folder = {
  node: { id: "folder-1", type: "folder", slug: appConfig.folder.slug, metadata: metadata("app-root") },
  children: [
    ...appConfig.bases.map((base) => ({
      id: `node-${base.key}`,
      type: "base",
      slug: base.slug,
      baseId: `base-${base.key}`,
      metadata: metadata(base.key),
    })),
    { id: "node-drive", type: "drive", slug: appConfig.drive.slug, metadata: metadata(appConfig.drive.resourceKey) },
  ],
};

const config = {
  mailboxes: [
    {
      mailbox_id: "work",
      imap: { host: "imap.example.test", username: "me@example.test", vault_ref: "TEST_IMAP" },
      smtp: { host: "smtp.example.test", username: "me@example.test", vault_ref: "TEST_SMTP" },
      send_identities: ["me"],
    },
  ],
  identities: [{ identity_id: "me", mailbox_id: "work", send_as_email: "me@example.test" }],
};

// One batch of 130 emails, newest first: a "mark read" near the top and an approved
// reply on what is the third page.
const daysAgo = (days) => new Date(Date.now() - days * 86_400_000).toISOString();
const decided = {
  2: { "decision-action": "mark_read" },
  120: { "decision-action": "send_reply", "draft-text": "Friday works for me.", sender: "client@example.test", subject: "Lunch" },
};
function seed(decidedAt = {}) {
  const record = (baseKey, id, payload) => ({
    id,
    baseId: `base-${baseKey}`,
    headCommitId: `commit-${id}`,
    headCommit: { id: `commit-${id}`, payload },
  });
  return [
    record("settings", "rec-config", { "record-id": "busa-email-config", kind: "config", payload: JSON.stringify(config) }),
    ...Array.from({ length: 130 }, (_, index) =>
      record("reviews", `rec-${index}`, {
        "record-id": `email-item-m${index}`,
        kind: "review_item",
        "batch-id": "batch-1",
        "item-id": `m${index}`,
        "email-uid": String(index + 1),
        "source-account": "work",
        folder: "INBOX",
        sender: `person${index}@example.test`,
        subject: `Mail ${index}`,
        status: "needs_review",
        "updated-at": new Date(Date.UTC(2026, 11, 16) - index * 60_000).toISOString(),
        ...decided[index],
        // Approved just now, unless a test says otherwise (`undefined`: the row carries no date).
        ...(decided[index] ? { "decided-at": index in decidedAt ? decidedAt[index] : daysAgo(0) } : {}),
      }),
    ),
  ];
}

function fakeBusabase({ stuckCursor = false, decidedAt = {} }) {
  const records = seed(decidedAt);
  const updated = [];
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

    const rows = records.filter((record) => {
      if (record.baseId !== query.get("baseId")) return false;
      for (let index = 0; query.has(`filters[${index}][fieldSlug]`); index += 1) {
        const value = String(record.headCommit.payload[query.get(`filters[${index}][fieldSlug]`)] ?? "");
        if (value !== query.get(`filters[${index}][value]`)) return false;
      }
      return true;
    });

    if (req.method === "GET" && route === "/nodes") return json([{ ...folder.node, children: folder.children }]);
    if (req.method === "GET" && route === "/nodes/folder-1") return json({ type: "folder", ...folder });
    const base = route.match(/^\/bases\/base-([^/]+)$/);
    if (req.method === "GET" && base) {
      const declared = appConfig.bases.find((candidate) => candidate.key === base[1]);
      return json({ id: `base-${declared.key}`, slug: declared.slug, name: declared.name, fields: declared.fields });
    }
    if (req.method === "GET" && route === "/records") {
      const limit = Number(query.get("limit") || 50);
      if (stuckCursor && query.get("baseId") === "base-reviews") return json({ records: rows.slice(0, 1), nextCursor: "again" });
      const offset = Number(query.get("cursor") || 0);
      return json({ records: rows.slice(offset, offset + limit), nextCursor: offset + limit < rows.length ? String(offset + limit) : null });
    }
    if (req.method === "GET" && route === "/records/count") return json({ total: rows.length });
    if (req.method === "GET" && route === "/records/get") {
      const found = rows.find((record) => record.headCommit.payload[query.get("fieldSlug")] === query.get("valueText"));
      return found ? json(found) : json({ code: "NOT_FOUND", status: 404, message: "Record not found" }, 404);
    }
    const create = route.match(/^\/bases\/(base-[^/]+)\/change-requests$/);
    if (req.method === "POST" && create) {
      const id = `rec-new-${records.length}`;
      records.push({ id, baseId: create[1], headCommitId: `commit-${id}`, headCommit: { id: `commit-${id}`, payload: JSON.parse(raw).fields } });
      return json({ id: `cr-${id}`, status: "merged", materialized: true });
    }
    const update = route.match(/^\/records\/([^/]+)\/change-requests$/);
    if (req.method === "POST" && update) {
      const record = records.find((item) => item.id === update[1]);
      record.headCommit.payload = { ...record.headCommit.payload, ...JSON.parse(raw).fields };
      if (record.baseId === "base-reviews") updated.push(record.headCommit.payload["item-id"]);
      return json({ id: `cr-${record.id}`, status: "merged", materialized: true });
    }
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("404 Not Found");
  });
  return { listener, records, updated };
}

// Registered with --import: `imapflow` and `nodemailer` resolve to these.
const standIns = (log) => `
import { appendFileSync } from "node:fs";
import { registerHooks } from "node:module";
globalThis.mailLog = (line) => appendFileSync(${JSON.stringify(log)}, line + "\\n");
const sources = {
  imapflow: \`export class ImapFlow {
    async connect() {}
    async logout() {}
    async getMailboxLock() { return { release() {} }; }
    async messageFlagsAdd(uid) { globalThis.mailLog("mark read " + uid); }
    async messageMove(uid, folder) { globalThis.mailLog("move " + uid + " to " + folder); }
  }\`,
  nodemailer: \`export default {
    createTransport: () => ({ sendMail: async (mail) => globalThis.mailLog("send to " + mail.to + ": " + mail.text) }),
  };\`,
};
registerHooks({
  resolve: (specifier, context, next) =>
    Object.hasOwn(sources, specifier) ? { url: "stand-in:" + specifier, shortCircuit: true } : next(specifier, context),
  load: (url, context, next) =>
    url.startsWith("stand-in:") ? { format: "module", source: sources[url.slice(9)], shortCircuit: true } : next(url, context),
});
`;

async function run(args = [], options = {}) {
  const server = fakeBusabase(options);
  await new Promise((resolve) => server.listener.listen(0, "127.0.0.1", resolve));
  const dir = await mkdtemp(path.join(os.tmpdir(), "busa-email-test-"));
  const log = path.join(dir, "mail.txt");
  const hooks = path.join(dir, "stand-ins.mjs");
  await writeFile(log, "");
  await writeFile(hooks, standIns(log));
  try {
    const script = new URL("../../../scripts/execute_ui_decisions.ts", import.meta.url).pathname;
    const outcome = await promisify(execFile)(process.execPath, ["--import", pathToFileURL(hooks).href, script, ...args], {
      env: {
        PATH: process.env.PATH,
        BUSABASE_BASE_URL: `http://127.0.0.1:${server.listener.address().port}`,
        TEST_IMAP: "imap-password",
        TEST_SMTP: "smtp-password",
      },
      timeout: 60_000,
    }).then(
      (done) => ({ ...done, code: 0 }),
      (error) => ({ stdout: error.stdout, stderr: error.stderr, code: error.code }),
    );
    return {
      ...outcome,
      ...server,
      mail: (await readFile(log, "utf8")).split("\n").filter(Boolean),
      row: (itemId) => server.records.find((record) => record.headCommit.payload["item-id"] === itemId).headCommit.payload,
    };
  } finally {
    server.listener.close();
    await rm(dir, { recursive: true, force: true });
  }
}

describe("executing the decisions of a review batch", () => {
  test("sends the approved reply that is past the first page", async () => {
    const result = await run();
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.mail, ["mark read 3", "send to client@example.test: Friday works for me."]);
    assert.equal(JSON.parse(result.stdout).executed, 2);
    assert.equal(result.row("m2").status, "executed");
    assert.equal(result.row("m120").status, "executed");
  });

  test("writes back only the emails it acted on", async () => {
    const result = await run();
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.updated.sort(), ["m120", "m2"]);
  });

  test("writes back only the people on the emails it acted on", async () => {
    const result = await run();
    assert.equal(result.code, 0, result.stderr);
    const contacts = result.records
      .filter((record) => record.baseId === "base-contacts")
      .map((record) => record.headCommit.payload.email);
    assert.deepEqual(contacts.sort(), ["client@example.test", "person2@example.test"]);
  });

  test("a dry run plans both and touches no mailbox", async () => {
    const result = await run(["--dry-run"]);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).dry_run_count, 2);
    assert.deepEqual(result.mail, []);
  });

  test("touches no mailbox when the server keeps handing back the same cursor", async () => {
    const result = await run([], { stuckCursor: true });
    assert.notEqual(result.code, 0);
    assert.match(result.stderr, /same page cursor twice/);
    assert.deepEqual(result.mail, []);
  });
});

describe("approvals that have been waiting", () => {
  const waiting = (result) => (JSON.parse(result.stdout).needs_confirmation || []).map((entry) => entry.id);

  test("a reply approved weeks ago is shown to the user and not sent", async () => {
    const result = await run([], { decidedAt: { 120: daysAgo(40) } });
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.mail, ["mark read 3"]);
    assert.deepEqual(result.updated, ["m2"]);
    assert.equal(result.row("m120").status, "needs_review");
    assert.deepEqual(JSON.parse(result.stdout).needs_confirmation, [
      {
        id: "m120",
        action: "send_reply",
        from: "client@example.test",
        subject: "Lunch",
        draft: "Friday works for me.",
        approved_at: result.row("m120")["decided-at"],
        days_ago: 40,
      },
    ]);
    assert.match(result.stderr, /--confirm-old/);
  });

  test("so is one with no approval date", async () => {
    const result = await run([], { decidedAt: { 120: undefined } });
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.mail, ["mark read 3"]);
    assert.deepEqual(waiting(result), ["m120"]);
  });

  test("moving or marking mail waits too", async () => {
    const result = await run([], { decidedAt: { 2: daysAgo(40) } });
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.mail, ["send to client@example.test: Friday works for me."]);
    assert.deepEqual(waiting(result), ["m2"]);
  });

  test("one from six days ago does not wait", async () => {
    const result = await run([], { decidedAt: { 120: daysAgo(6) } });
    assert.deepEqual(result.mail, ["mark read 3", "send to client@example.test: Friday works for me."]);
    assert.deepEqual(waiting(result), []);
  });

  test("--confirm-old releases only the ones it names", async () => {
    const result = await run(["--confirm-old=m120"], { decidedAt: { 2: daysAgo(40), 120: daysAgo(40) } });
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(result.mail, ["send to client@example.test: Friday works for me."]);
    assert.deepEqual(waiting(result), ["m2"]);
  });

  test("a dry run lists them as waiting too", async () => {
    const result = await run(["--dry-run"], { decidedAt: { 120: daysAgo(40) } });
    assert.equal(result.code, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).dry_run_count, 1);
    assert.deepEqual(waiting(result), ["m120"]);
    assert.deepEqual(result.mail, []);
  });
});
