import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import { resolveSmtpSettings } from "../scripts/lib.mjs";

const smtp = { SMTP_HOST: "smtp.example.test", SMTP_PORT: "587", SMTP_USER: "sender@example.test", SMTP_PASS: "fixture-pass" };
const envNames = ["BUSABASE_BASE_URL", "BUSABASE_API_KEY", "BUSABASE_SPACE_ID", ...Object.keys(smtp)];
const NOT_FOUND =
  "The requested secret or variable does not exist or cannot be read with this API key. Check it in Account Settings > Vault.";

// `server` is one of the three Busabase shapes a trusted script can meet:
// - "named":  current Cloud. POST with `names` returns all or none; GET is 405.
// - "legacy": older Cloud. GET returns every permitted value; POST is unknown.
// - "none":   no runtime route at all (the open-source server).
async function withVault({ server = "named", stored = smtp, metadataStatus = 200, namedStatus, environment = {} }, run) {
  const saved = new Map(envNames.map((key) => [key, process.env[key]]));
  const requests = [];
  const httpServer = http.createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    requests.push({ method: request.method, url: request.url, names: body ? JSON.parse(body).names : undefined });
    const send = (status, payload) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(payload));
    };
    if (request.url !== "/api/v1/vault/runtime") {
      return metadataStatus === 200 ? send(200, { items: [] }) : send(metadataStatus, { message: "private-response-marker" });
    }
    if (server === "none") return send(404, { error: "Not Found", code: "NOT_FOUND" });
    if (server === "legacy") {
      if (request.method === "GET") return send(200, stored);
      return send(404, { error: "Not Found", code: "NOT_FOUND" });
    }
    if (request.method === "GET") return send(405, { error: "Method Not Allowed" });
    if (namedStatus) return send(namedStatus, { error: "private-response-marker" });
    const names = JSON.parse(body).names;
    if (!names.every((name) => name in stored)) return send(404, { error: NOT_FOUND, code: "NOT_FOUND" });
    return send(200, { values: Object.fromEntries(names.map((name) => [name, stored[name]])), sources: {}, kinds: {} });
  });
  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  try {
    for (const key of envNames) delete process.env[key];
    process.env.BUSABASE_BASE_URL = `http://127.0.0.1:${httpServer.address().port}`;
    process.env.BUSABASE_API_KEY = "fixture-key";
    process.env.BUSABASE_SPACE_ID = "fixture-space";
    Object.assign(process.env, environment);
    await run(requests);
  } finally {
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await new Promise((resolve) => httpServer.close(resolve));
  }
}

const runtimeCalls = (requests) => requests.filter((request) => request.url === "/api/v1/vault/runtime");

test("a named read resolves SMTP without exposing values in readiness", async () => {
  await withVault({}, async (requests) => {
    const result = await resolveSmtpSettings();
    assert.equal(result.ready, true);
    assert.deepEqual(result.values, smtp);
    assert.equal(JSON.stringify(result.status).includes(smtp.SMTP_PASS), false);
    assert.ok(result.status.every((item) => item.ready && item.source === "vault-runtime"));
    assert.deepEqual(runtimeCalls(requests), [{ method: "POST", url: "/api/v1/vault/runtime", names: Object.keys(smtp) }]);
  });
});

test("only the names still missing are asked for", async () => {
  await withVault({ environment: { SMTP_HOST: "smtp.override.test" } }, async (requests) => {
    const result = await resolveSmtpSettings();
    assert.equal(result.values.SMTP_HOST, "smtp.override.test");
    assert.deepEqual(runtimeCalls(requests)[0].names, ["SMTP_PORT", "SMTP_USER", "SMTP_PASS"]);
  });
});

test("a name the Vault does not hold is reported missing after one request, never probed name by name", async () => {
  const { SMTP_PASS, ...withoutPassword } = smtp;
  void SMTP_PASS;
  await withVault({ stored: withoutPassword }, async (requests) => {
    const result = await resolveSmtpSettings();
    assert.equal(result.ready, false);
    assert.deepEqual(result.missing, Object.keys(smtp));
    assert.equal(runtimeCalls(requests).length, 1);
  });
});

test("a paused key and a denied key are errors that do not echo the server body", async () => {
  for (const [status, code] of [
    [429, "VAULT_RUNTIME_PAUSED"],
    [403, "VAULT_RUNTIME_FORBIDDEN"],
  ]) {
    await withVault({ namedStatus: status }, async (requests) => {
      await assert.rejects(resolveSmtpSettings(), (error) => {
        assert.match(error.message, new RegExp(`^VAULT_RUNTIME_HTTP_${status}`));
        assert.equal(error.code, code);
        assert.equal(error.status, status);
        assert.equal(error.message.includes("private-response-marker"), false);
        return true;
      });
      assert.equal(runtimeCalls(requests).length, 1);
    });
  }
});

test("a server from before named reads is read through its GET form", async () => {
  await withVault({ server: "legacy" }, async (requests) => {
    const result = await resolveSmtpSettings();
    assert.equal(result.ready, true);
    assert.deepEqual(result.values, smtp);
    assert.deepEqual(
      runtimeCalls(requests).map((request) => request.method),
      ["POST", "GET"],
    );
  });
});

test("a server without a runtime route keeps missing readiness and the environment fallback", async () => {
  await withVault({ server: "none", metadataStatus: 404 }, async () => {
    const result = await resolveSmtpSettings();
    assert.equal(result.ready, false);
    assert.deepEqual(result.missing, Object.keys(smtp));
  });
  await withVault({ metadataStatus: 403, environment: smtp }, async (requests) => {
    const result = await resolveSmtpSettings();
    assert.equal(result.ready, true);
    assert.deepEqual(result.values, smtp);
    assert.deepEqual(requests, []);
  });
});

test("a refused management read does not prevent the named runtime read", async () => {
  await withVault({ metadataStatus: 403 }, async (requests) => {
    const result = await resolveSmtpSettings();
    assert.equal(result.ready, true);
    assert.deepEqual(result.values, smtp);
    assert.equal(runtimeCalls(requests).length, 1);
  });
});
