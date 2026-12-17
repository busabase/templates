/**
 * How much the desk reads, measured on the real app: `app.js`, the provider and the
 * vendored SDK run unmodified against a fake Busabase behind `fetch`, with just enough
 * of a browser to render into and click.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { appConfig } from "../app/js/config.js";

const ORIGIN = "http://sales-outreach.test";

// ── A Busabase with `companies` target accounts and one contact per account ──────────────
// Score falls with the index (100 for #0-99, 99 for #100-199, ...), so the best-first first
// page is #0-99. The last ten are sent and the ten before them queued, at the bottom of the table.
const fakeBusabase = ({ companies = 5000, valueFilters = "applied" } = {}) => {
  const record = (baseKey, id, fields) => ({
    id,
    baseId: `bse_${baseKey}`,
    headCommit: { id: `cmt_${id}`, fields },
  });
  const tables = {
    bse_profile: [
      record("profile", "rec_profile", {
        "offer-name": "Support QA",
        "offer-summary": "Reviews every support conversation.",
        "onboarding-version": 1,
      }),
    ],
    bse_companies: Array.from({ length: companies }, (_, index) => {
      const status = index >= companies - 10 ? "sent" : index >= companies - 20 ? "queued" : "draft";
      return record("companies", `rec_company_${index}`, {
        name: `Company ${index}`,
        key: `company-${index}`,
        "match-score": status === "draft" ? 100 - Math.floor(index / 100) : 1,
        "email-subject": `Subject ${index}`,
        "email-body": `Body ${index}`,
        status,
        "evidence-type": "first-party",
      });
    }),
    bse_leads: Array.from({ length: companies }, (_, index) =>
      record("leads", `rec_lead_${index}`, {
        email: `contact-${index}@example.com`,
        "company-key": `company-${index}`,
        "source-url": "https://example.com",
        confidence: index % 4 === 0 ? "high" : "medium",
      }),
    ),
  };

  const folder = {
    id: "nod_folder",
    type: "folder",
    slug: appConfig.folder.slug,
    metadata: { appId: appConfig.appId, resourceKey: "app-root", schemaVersion: appConfig.schemaVersion },
  };
  const children = appConfig.bases.map((base) => ({
    id: `nod_${base.key}`,
    baseId: `bse_${base.key}`,
    type: "base",
    slug: base.slug,
    metadata: { appId: appConfig.appId, resourceKey: base.key, schemaVersion: appConfig.schemaVersion },
  }));

  const parseQuery = (params) => {
    const query = {};
    for (const [rawKey, value] of params) {
      const path = rawKey.replaceAll("]", "").split("[");
      let node = query;
      path.forEach((part, index) => {
        if (index === path.length - 1) node[part] = value;
        else node = node[part] ??= /^\d+$/.test(path[index + 1]) ? [] : {};
      });
    }
    return query;
  };
  const matches = (fields, condition) => {
    if (condition.any) return condition.any.some((leaf) => matches(fields, leaf));
    const stored = fields[condition.fieldSlug];
    if (stored === undefined) return false;
    return condition.operator === "ne" ? String(stored) !== condition.value : String(stored) === condition.value;
  };
  const select = (query) => {
    let rows = tables[query.baseId] || [];
    if (query.valueFilters && valueFilters === "applied") {
      rows = rows.filter((row) => query.valueFilters.every((condition) => matches(row.headCommit.fields, condition)));
    }
    for (const filter of query.filters || []) {
      rows = rows.filter((row) => String(row.headCommit.fields[filter.fieldSlug]) === filter.value);
    }
    if (query.sort) {
      const slug = query.sort.fieldSlug;
      const sign = query.sort.direction === "desc" ? -1 : 1;
      rows = [...rows].sort((a, b) => sign * (Number(a.headCommit.fields[slug]) - Number(b.headCommit.fields[slug])));
    }
    return rows;
  };

  const calls = [];
  const respond = (status, payload) =>
    new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
  const handle = (method, url, body) => {
    const path = url.pathname.replace(/^\/api\/v1/, "");
    const query = parseQuery(url.searchParams);
    calls.push({ method, path, query, body });
    // The two ways a server from before value filters answers them.
    if (query.valueFilters && valueFilters === "rejected") return respond(400, { code: "BAD_REQUEST" });
    if (method === "GET" && path === "/nodes") {
      return respond(200, [{ id: "nod_system_root", type: "folder", slug: "root", children: [folder] }]);
    }
    if (method === "GET" && path === "/nodes/nod_folder") return respond(200, { node: folder, children });
    if (method === "GET" && path === "/records") {
      const rows = select(query);
      const from = Number(query.cursor || 0);
      const to = from + Math.min(Number(query.limit || 50), 100);
      return respond(200, { records: rows.slice(from, to), nextCursor: to < rows.length ? String(to) : null });
    }
    if (method === "GET" && path === "/records/count") return respond(200, { total: select(query).length });
    if (method === "GET" && path === "/records/group-by") {
      const rows = select(query);
      const aggregates = Object.fromEntries(
        (query.aggregates || []).map(({ fn, fieldSlug }) => [
          `${fn}:${fieldSlug}`,
          rows.reduce((sum, row) => sum + (Number(row.headCommit.fields[fieldSlug]) || 0), 0),
        ]),
      );
      return respond(200, {
        groups: rows.length ? [{ value: null, count: rows.length, aggregates }] : [],
        total: rows.length,
      });
    }
    const everyRecord = () => Object.values(tables).flat();
    if (method === "GET" && path === "/records/get") {
      const found = everyRecord().find((row) => row.id === query.recordId);
      return found ? respond(200, found) : respond(404, { code: "NOT_FOUND" });
    }
    const change = /^\/records\/([^/]+)\/change-requests$/.exec(path);
    if (method === "POST" && change) {
      const found = everyRecord().find((row) => row.id === decodeURIComponent(change[1]));
      if (!found) return respond(404, { code: "NOT_FOUND" });
      Object.assign(found.headCommit.fields, body.fields);
      return respond(200, { id: "crq_1", status: "merged", materialized: true });
    }
    return respond(404, { code: "NOT_FOUND" });
  };

  return {
    calls,
    handle,
    company: (index) => tables.bse_companies.find((row) => row.id === `rec_company_${index}`)?.headCommit.fields,
  };
};

// ── Just enough browser ──────────────────────────────────────────────────────────────────
const unescapeHtml = (value) =>
  String(value)
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#039;", "'")
    .replaceAll("&amp;", "&");

let boots = 0;

const openDesk = async (server, { hash = "", search = "" } = {}) => {
  const windowListeners = new Map();
  const documentListeners = new Map();
  const elementListeners = new Map();
  const typed = new Map();
  const intervals = [];
  let html = "";
  let inflight = 0;

  const has = (attribute) => new RegExp(`\\s${attribute}(?=[\\s=>])`).test(html);
  const element = (selector) => {
    const node = {
      dataset: {},
      disabled: false,
      hidden: false,
      textContent: "",
      value: "",
      addEventListener: (type, handler) => elementListeners.set(`${selector} ${type}`, handler),
    };
    if (selector === "[data-subject]") node.value = unescapeHtml(/data-subject value="([^"]*)"/.exec(html)?.[1] ?? "");
    if (selector === "[data-body]") {
      node.value = unescapeHtml(/<textarea data-body[^>]*>([\s\S]*?)<\/textarea>/.exec(html)?.[1] ?? "");
    }
    if (selector === "[data-lead]") {
      node.disabled = /data-lead disabled/.test(html);
      node.value = unescapeHtml(/<option value="([^"]*)"/.exec(html)?.[1] ?? "");
    }
    if (typed.has(selector)) node.value = typed.get(selector);
    return node;
  };
  const root = {
    get innerHTML() {
      return html;
    },
    set innerHTML(value) {
      html = String(value);
      elementListeners.clear();
      typed.clear();
    },
    querySelector(selector) {
      const attribute = /^\[([a-z-]+)\]$/.exec(selector)?.[1];
      return attribute && has(attribute) ? element(selector) : null;
    },
    querySelectorAll(selector) {
      return selector
        .split(",")
        .map((part) => this.querySelector(part.trim()))
        .filter(Boolean);
    },
  };
  const classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  const location = {
    origin: ORIGIN,
    search,
    current: hash,
    get hash() {
      return this.current;
    },
    set hash(value) {
      this.current = String(value);
      queueMicrotask(() => windowListeners.get("hashchange")?.());
    },
  };
  globalThis.window = {
    location,
    history: {
      state: null,
      replaceState(state, _title, url) {
        this.state = state;
        if (url != null) location.current = String(url);
      },
      back() {},
    },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener: (type, handler) => windowListeners.set(type, handler),
    setInterval: (handler, ms) => intervals.push({ handler, ms }),
    setTimeout: () => 0,
    clearTimeout() {},
  };
  globalThis.document = {
    hidden: false,
    activeElement: null,
    body: { classList },
    documentElement: { classList },
    querySelector: (selector) =>
      selector === "#app" ? root : selector === ".toast" ? { textContent: "", hidden: true } : null,
    addEventListener: (type, handler) => documentListeners.set(type, handler),
  };
  globalThis.fetch = async (input, init) => {
    if (typeof input === "string" && input.includes("__airapp/runtime")) {
      return new Response(JSON.stringify({ runtime: "local", hosted: true }), {
        headers: { "content-type": "application/json" },
      });
    }
    inflight += 1;
    try {
      const request = input instanceof Request ? input : new Request(input, init);
      const text = request.method === "GET" ? "" : await request.text();
      await new Promise((resolve) => setImmediate(resolve));
      return server.handle(request.method, new URL(request.url), text ? JSON.parse(text) : null);
    } finally {
      inflight -= 1;
    }
  };

  // Everything the app started has finished once no request has been open or made for a while.
  const settle = async () => {
    let quiet = 0;
    let seen = -1;
    const deadline = Date.now() + 60_000;
    while (quiet < 6) {
      await new Promise((resolve) => setTimeout(resolve, 15));
      quiet = inflight === 0 && server.calls.length === seen ? quiet + 1 : 0;
      seen = server.calls.length;
      if (Date.now() > deadline) throw new Error("the desk never stopped reading");
    }
  };

  boots += 1;
  await import(`../app/js/app.js?desk=${boots}`);
  await settle();

  return {
    settle,
    html: () => html,
    hash: () => location.current,
    visit: async (next) => {
      location.hash = next;
      await settle();
    },
    click: async (selector) => {
      const handler = elementListeners.get(`${selector} click`);
      assert.ok(handler, `${selector} is on screen`);
      await handler({ preventDefault() {} });
      await settle();
    },
    type: (selector, value) => {
      typed.set(selector, value);
      elementListeners.get(`${selector} input`)();
    },
    setFocused: (focused) => {
      globalThis.document.activeElement = focused ? { tagName: "INPUT" } : null;
    },
    everyMinute: async () => {
      for (const timer of intervals.filter((item) => item.ms === 60_000)) timer.handler();
      await settle();
    },
    setHidden: async (hidden) => {
      globalThis.document.hidden = hidden;
      documentListeners.get("visibilitychange")?.();
      await settle();
    },
  };
};

const measure = async (companies) => {
  const server = fakeBusabase({ companies });
  const desk = await openDesk(server, { hash: "#/to-send" });
  const open = server.calls.length;
  assert.match(desk.html(), /Company 0/, "the review queue is on screen");

  await desk.click("[data-approve]");
  assert.equal(server.company(0).status, "queued", "the approval was written");
  const write = server.calls.length - open;
  return { open, write, calls: server.calls };
};

test("opening the desk and approving a company read a small amount, whatever the table size", async () => {
  const large = await measure(5000);
  assert.ok(large.open <= 25, `opening a desk with 5,000 companies took ${large.open} requests`);
  assert.ok(large.write <= 15, `approving one company out of 5,000 took ${large.write} requests`);

  const small = await measure(300);
  assert.equal(large.open, small.open, "opening takes as many requests for 5,000 companies as for 300");
  assert.equal(large.write, small.write, "approving takes as many requests for 5,000 companies as for 300");

  for (const call of [...large.calls, ...small.calls]) {
    if (call.method === "GET") continue;
    assert.equal("autoMerge" in (call.body || {}), false, "a person's own write leaves autoMerge unset");
  }
});

test("contacts are read for the companies on the page, not for the whole Base", async () => {
  const server = fakeBusabase();
  await openDesk(server, { hash: "#/to-send" });
  const reads = server.calls.filter((call) => call.path === "/records" && call.query.baseId === "bse_leads");
  assert.ok(reads.length > 0 && reads.length <= 4, `${reads.length} contact requests`);
  const keys = reads.flatMap((call) => call.query.valueFilters[0].any.map((condition) => condition.value));
  assert.deepEqual(new Set(keys), new Set(Array.from({ length: 100 }, (_, index) => `company-${index}`)));
});

test("each list is filtered by the server, so rows that are all past the first page still show", async () => {
  const desk = await openDesk(fakeBusabase(), { hash: "#/sent" });
  for (let index = 4990; index < 5000; index += 1) assert.match(desk.html(), new RegExp(`Company ${index}<`));
  assert.doesNotMatch(desk.html(), /data-load-more/);
});

test("headline numbers come from the server, and the one that needs a join says it covers loaded rows", async () => {
  const desk = await openDesk(fakeBusabase(), { hash: "#/overview" });
  const html = desk.html();
  // Page 1 alone would say 100, 0 and 25 here.
  assert.match(html, /<span>平均匹配度<\/span><strong>75<\/strong>/);
  assert.match(html, /<span>已批准待发送<\/span><strong>10<\/strong>/);
  assert.match(html, /<span>高置信度联系人<\/span><strong>1250<\/strong>/);
  assert.match(html, /<span>待审核<\/span><span>4980<\/span>/);
  assert.match(html, /<span>全部客户<\/span><span>5000<\/span>/);
  assert.match(html, /<span>已触达<\/span><span>10<\/span>/);
  assert.match(html, /<span>被阻塞（已加载）<\/span>/);
});

test("on a desk that fits in one page, the blocked count is exact and unlabelled", async () => {
  const desk = await openDesk(fakeBusabase({ companies: 60 }), { hash: "#/to-send" });
  assert.match(desk.html(), /<span>被阻塞<\/span>/);
  assert.doesNotMatch(desk.html(), /已加载/);
});

test("a company stored without a status is still counted for review, and the list says where it is", async () => {
  const server = fakeBusabase({ companies: 300 });
  delete server.company(7).status;
  const desk = await openDesk(server, { hash: "#/to-send" });
  assert.match(desk.html(), /<span>待审核<\/span><span>280<\/span>/);
  assert.match(desk.html(), /另有 1 家没填状态或状态写法不同/);
  assert.doesNotMatch(desk.html(), /Company 7</);
  await desk.visit("#/all?peek=rec_company_7");
  assert.match(desk.html(), /<h2>Company 7<\/h2>/);
  assert.match(desk.html(), /data-approve/);
});

test("a link to a company past the first page opens it, and approving it writes that company", async () => {
  const server = fakeBusabase();
  const desk = await openDesk(server, { hash: "#/to-send?peek=rec_company_4500" });
  assert.match(desk.html(), /<h2>Company 4500<\/h2>/);
  assert.match(desk.html(), /contact-4500@example\.com/);
  assert.ok(server.calls.length <= 25, `the link took ${server.calls.length} requests`);

  await desk.click("[data-approve]");
  assert.equal(server.company(4500).status, "queued");
  assert.equal(server.company(4500)["sent-to"], "contact-4500@example.com");
  assert.equal(server.company(0).status, "draft", "the first row was not written");
  assert.match(desk.html(), /<span>待审核<\/span><span>4979<\/span>/);
});

test("a draft can be saved on a company that is not on the first page", async () => {
  const server = fakeBusabase();
  const desk = await openDesk(server, { hash: "#/to-send/rec_company_3300" });
  desk.type("[data-subject]", "A sharper subject");
  await desk.click("[data-save-draft]");
  assert.equal(server.company(3300)["email-subject"], "A sharper subject");
  assert.equal(server.company(3300).status, "draft");
  assert.match(desk.html(), /data-subject value="A sharper subject"/);
});

test("a link to a company that does not exist says so instead of offering another one to approve", async () => {
  const desk = await openDesk(fakeBusabase({ companies: 300 }), { hash: "#/to-send?peek=rec_company_999999" });
  assert.match(desk.html(), /这家公司不存在，或者已经被删除/);
  assert.doesNotMatch(desk.html(), /data-approve/);
});

test("加载更多 adds one page, and neither a write nor the refresh timer takes it away", async () => {
  const server = fakeBusabase();
  const desk = await openDesk(server, { hash: "#/to-send" });
  assert.doesNotMatch(desk.html(), /Company 150</);
  assert.match(desk.html(), /已加载 100 \/ 4980 家/);

  let before = server.calls.length;
  await desk.click("[data-load-more]");
  assert.equal(server.calls.slice(before).filter((call) => call.query.baseId === "bse_companies").length, 1);
  assert.match(desk.html(), /Company 150</);
  assert.match(desk.html(), /已加载 200 \/ 4980 家/);

  await desk.click("[data-approve]");
  assert.equal(server.company(0).status, "queued");
  assert.match(desk.html(), /Company 150</);
  assert.match(desk.html(), /已加载 199 \/ 4979 家/);

  before = server.calls.length;
  await desk.everyMinute();
  const tick = server.calls.slice(before);
  assert.ok(tick.some((call) => call.path === "/records/count"), "the headline numbers are refreshed");
  assert.equal(tick.filter((call) => call.path === "/records" && call.query.baseId === "bse_companies").length, 0);
  assert.match(desk.html(), /Company 150</);
});

test("the refresh timer reads nothing while the tab is hidden, and catches up once when it is shown", async () => {
  const server = fakeBusabase({ companies: 300 });
  const desk = await openDesk(server, { hash: "#/to-send" });
  const opened = server.calls.length;

  await desk.setHidden(true);
  await desk.everyMinute();
  await desk.everyMinute();
  assert.equal(server.calls.length, opened);

  server.company(0).name = "Renamed while away";
  await desk.setHidden(false);
  assert.match(desk.html(), /Renamed while away/);
  const catchUp = server.calls.slice(opened);
  assert.equal(catchUp.filter((call) => call.path === "/records" && call.query.baseId === "bse_companies").length, 1);
  assert.ok(catchUp.length <= 25, `catching up took ${catchUp.length} requests`);
});

test("an unsaved draft survives a re-render and holds off the refresh timer", async () => {
  const server = fakeBusabase({ companies: 300 });
  const desk = await openDesk(server, { hash: "#/to-send" });
  desk.type("[data-subject]", "My own subject line");

  const before = server.calls.length;
  await desk.everyMinute();
  assert.equal(server.calls.length, before, "nothing is re-read under an unsaved draft");

  await desk.click("[data-load-more]");
  assert.match(desk.html(), /data-subject value="My own subject line"/);
  await desk.click("[data-approve]");
  assert.equal(server.company(0)["email-subject"], "My own subject line");
});

test("an approval goes to the company on screen, even when fresher rows arrived while a field had focus", async () => {
  const server = fakeBusabase({ companies: 300 });
  const desk = await openDesk(server, { hash: "#/to-send" });
  await desk.visit("#/all");
  await desk.everyMinute();
  // Someone's agent adds a better match; the review list is re-read when it is opened next.
  Object.assign(server.company(299), { status: "draft", "match-score": 200 });
  desk.setFocused(true);
  await desk.visit("#/to-send");
  assert.match(desk.html(), /<h2>Company 0<\/h2>/, "nothing was re-rendered under the focused field");
  desk.setFocused(false);
  await desk.click("[data-approve]");
  assert.equal(server.company(0).status, "queued");
  assert.equal(server.company(299).status, "draft");
});

test("a server that drops value filters gets no exact-looking numbers and no false empty list", async () => {
  const desk = await openDesk(fakeBusabase({ valueFilters: "dropped" }), { hash: "#/sent" });
  assert.match(desk.html(), /还不能按状态筛选/);
  assert.match(desk.html(), /data-load-more/);
  assert.doesNotMatch(desk.html(), /这里还没有目标客户/);
  assert.match(desk.html(), /<span>已触达<\/span><span>0\+<\/span>/);
  await desk.visit("#/overview");
  assert.match(desk.html(), /已批准待发送（已加载）/);
  assert.match(desk.html(), /高置信度联系人（已加载）/);
  assert.match(desk.html(), /100\+ 家已入库/);
});

test("a server that rejects value filters still lists companies and approves them", async () => {
  const server = fakeBusabase({ companies: 80, valueFilters: "rejected" });
  const desk = await openDesk(server, { hash: "#/to-send" });
  assert.match(desk.html(), /Company 0</);
  assert.doesNotMatch(desk.html(), /Company 79</, "queued and sent rows stay out of the review list");
  await desk.click("[data-approve]");
  assert.equal(server.company(0).status, "queued");
  assert.equal(server.company(0)["sent-to"], "contact-0@example.com");
});

test("the demo opens without asking Busabase for anything", async () => {
  const server = fakeBusabase({ companies: 300 });
  const desk = await openDesk(server, { hash: "#/overview", search: "?demo=1" });
  assert.match(desk.html(), /演示数据/);
  assert.match(desk.html(), /<span>已批准待发送<\/span><strong>1<\/strong>/);
  assert.match(desk.html(), /<span>全部客户<\/span><span>5<\/span>/);
  await desk.visit("#/to-send?peek=company-qingke");
  assert.match(desk.html(), /<h2>青课在线<\/h2>/);
  assert.match(desk.html(), /cx@qingke\.example\.com/);
  assert.equal(server.calls.length, 0);
});
