import { createAirAppConnectGate } from "../vendor/busabase-airapp-gate.js";
import { appConfig } from "./config.js";
import { buildLoopView, decisionCount } from "./loop-model.js";
import { messages } from "./messages.js";
import { getProvider } from "./providers/index.js";
import { connectionHintKey, getRuntime, shouldUseLocalGateway } from "./runtime.js";

// The console renders records; it never edits them. Every value that came
// from a record is inserted with textContent, so a field can contain anything
// without becoming markup. Locale comes from `?lang=` (zh-CN, else en).

const byId = (id) => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};

const localeFromUrl = () =>
  new URLSearchParams(window.location.search).get("lang") === "zh-CN" ? "zh-CN" : "en";

const state = { runtime: null, provider: null, payload: null, locale: localeFromUrl() };
const t = () => messages[state.locale];

const isDemo = () => new URLSearchParams(window.location.search).get("demo") === "1";

// The Bases are created by installing the template; a read-only console must
// not grow write powers by being opened, so provisioning is refused.
const gate = createAirAppConnectGate({
  appName: appConfig.appName,
  demoHref: "?demo=1",
  shouldGate: () => !isDemo() && shouldUseLocalGateway(state.runtime),
  onProvision: () => {
    throw new Error(
      "This console does not create the SEO loop's Bases; they are installed with the Self-Improving SEO Agent template.",
    );
  },
});

const LOCALE_OPTIONS = { en: ["English", "Simplified Chinese"], "zh-CN": ["英文", "简体中文"] };

function applyStaticText() {
  const copy = t();
  document.documentElement.lang = state.locale;
  byId("brandName").textContent = copy.appName;
  document.title = copy.appName;
  byId("brandSub").textContent = copy.brandSub;
  byId("readOnlyBadge").textContent = copy.readOnlyBadge;
  for (const key of ["decisionsTitle", "approvedTitle", "waitingTitle", "resultsTitle", "learnedTitle", "snapshotTitle", "goalsTitle"]) {
    byId(key).textContent = copy[key];
  }
  const select = byId("localeSelect");
  select.setAttribute("aria-label", copy.language);
  select.replaceChildren(
    ...["en", "zh-CN"].map((value, i) => {
      const option = el("option", null, LOCALE_OPTIONS[state.locale][i]);
      option.value = value;
      return option;
    }),
  );
  select.value = state.locale;
}

function renderMetrics(view) {
  const decisions = decisionCount(view);
  const metrics = [
    [String(decisions), t().metricDecisions, decisions > 0],
    [String(view.waiting.length), t().metricWaiting, false],
    [String(view.adopted.length), t().metricLearned, false],
  ];
  byId("metrics").replaceChildren(
    ...metrics.map(([value, label, alert]) => {
      const card = el("div", `metric${alert ? " alert" : ""}`);
      card.append(el("strong", null, value), el("span", null, label));
      return card;
    }),
  );
}

const row = (title, meta, extra = []) => {
  const item = el("div", "row-item");
  const main = el("div", "queue-main");
  main.append(el("span", "row-title", title));
  for (const node of extra) main.append(node);
  item.append(main);
  if (meta) item.append(el("div", "meta", meta));
  return item;
};

const pill = (text, tone = "") => el("span", `pill${tone ? ` ${tone}` : ""}`, text);

const listOrEmpty = (container, items, emptyText) => {
  container.replaceChildren(...(items.length ? items : [el("p", "empty", emptyText)]));
};

function renderDecisions(view) {
  const { reports, issues, keywords, lessons } = view.decisions;
  const total = decisionCount(view);
  byId("decisionsCount").textContent = total ? String(total) : "";
  byId("decisionsEmpty").hidden = total > 0;
  byId("decisionsEmpty").textContent = t().decisionsEmpty;

  const groups = [];
  const group = (heading, items) => {
    if (!items.length) return;
    const wrap = el("div", "group");
    wrap.append(el("h3", "subhead", `${heading} · ${items.length}`), ...items);
    groups.push(wrap);
  };
  group(
    t().reportsHead,
    reports.map((r) => {
      const item = row(r.title, r.summary);
      if (r.recommendations) item.append(el("pre", "detail-text", r.recommendations));
      return item;
    }),
  );
  group(
    t().issuesHead,
    issues.map((i) =>
      row(i.title, [i.target, i.evidence].filter(Boolean).join(" · "), [
        pill(t().seenTimes(i.occurrences), i.occurrences > 1 ? "high" : ""),
        ...(i.priority ? [pill(t().priority[i.priority] ?? i.priority, i.priority)] : []),
      ]),
    ),
  );
  group(
    t().keywordsHead,
    keywords.map((k) => row(k.keyword, k.note)),
  );
  group(
    t().lessonsHead,
    lessons.map((l) => {
      const item = row(l.title, l.sources.length ? `${t().from}: ${l.sources.join(", ")}` : "");
      if (l.quote) item.append(el("blockquote", "quote", l.quote));
      return item;
    }),
  );
  byId("decisionsList").replaceChildren(...groups);
}

function renderWork(view) {
  listOrEmpty(
    byId("approvedList"),
    view.approved.map((i) => row(i.title, i.action || i.target)),
    t().approvedEmpty,
  );
  listOrEmpty(
    byId("waitingList"),
    view.waiting.map((i) => row(i.title, [t().shippedOn(i.shippedAt || "—"), i.output || i.target].filter(Boolean).join(" · "))),
    t().waitingEmpty,
  );
  listOrEmpty(
    byId("resultsList"),
    view.results.map((i) =>
      row(i.title, i.result, [pill(t().status[i.status] ?? i.status, i.status === "worked" ? "good" : "muted")]),
    ),
    t().resultsEmpty,
  );
}

function renderLearned(view) {
  byId("learnedCount").textContent = view.adopted.length ? String(view.adopted.length) : "";
  listOrEmpty(
    byId("learnedList"),
    view.adopted.map((l) => {
      const meta = [l.scope, l.limits ? `${t().limits}: ${l.limits}` : ""].filter(Boolean).join(" · ");
      const item = row(l.title, meta);
      if (l.quote) item.append(el("blockquote", "quote", l.quote));
      return item;
    }),
    t().learnedEmpty,
  );
}

const formatNumber = (value, key) => {
  if (value === null) return "—";
  if (key === "ctr") return `${(value * 100).toFixed(1)}%`;
  if (key === "position") return value.toFixed(1);
  return new Intl.NumberFormat(state.locale).format(value);
};

function renderSnapshot(view) {
  const snap = view.snapshot;
  byId("snapshotDate").textContent = snap?.dataThrough ? t().dataThrough(snap.dataThrough) : "";
  if (!snap) {
    byId("snapshotStats").replaceChildren(el("p", "empty", t().snapshotEmpty));
    return;
  }
  byId("snapshotStats").replaceChildren(
    ...["clicks", "impressions", "ctr", "position"].map((key) => {
      const { value, delta } = snap[key];
      const card = el("div", "metric");
      card.append(el("strong", null, formatNumber(value, key)), el("span", null, t()[key]));
      if (delta !== null) {
        // For position, lower is better.
        const better = key === "position" ? delta < 0 : delta > 0;
        const sign = delta > 0 ? "+" : "";
        const tag = el("em", better ? "up" : "down", `${sign}${(delta * 100).toFixed(1)}%`);
        tag.title = t().vsPrevious;
        card.append(tag);
      }
      return card;
    }),
  );
}

function renderGoals(view) {
  listOrEmpty(
    byId("goalsList"),
    view.goals.map((g) =>
      row(
        g.title,
        [g.baseline ? `${t().baseline}: ${g.baseline}` : "", g.target ? `${t().target}: ${g.target}` : ""]
          .filter(Boolean)
          .join(" · "),
      ),
    ),
    t().goalsEmpty,
  );
}

function render() {
  const view = buildLoopView(state.payload.records);
  renderMetrics(view);
  renderDecisions(view);
  renderWork(view);
  renderLearned(view);
  renderSnapshot(view);
  renderGoals(view);
  const hasMore = Object.values(state.payload.pageInfo || {}).some((p) => p?.nextCursor);
  byId("pageNote").hidden = !hasMore;
  byId("pageNote").textContent = hasMore ? t().showingFirstPage : "";
  byId("readOnlyNote").textContent = t().readOnlyNote;
  byId("overviewPage").hidden = false;
}

async function load() {
  applyStaticText();
  byId("loadingState").textContent = t().loading;
  byId("errorState").hidden = true;
  // Where this app runs decides what to TELL the user, never what to attempt.
  state.runtime = await getRuntime();
  try {
    const ready = await gate.pass({ onReady: load });
    if (!ready) {
      byId("loadingState").textContent = "";
      return;
    }
    state.provider = await getProvider();
    state.payload = await state.provider.getState();
    byId("loadingState").textContent = "";
    render();
  } catch (error) {
    byId("loadingState").textContent = "";
    byId("errorState").hidden = false;
    const reason = error instanceof Error ? error.message : String(error);
    byId("errorState").textContent = reason.startsWith("SETUP_REQUIRED")
      ? t().setupRequired
      : `${reason} ${t()[connectionHintKey(state.runtime)]}`;
  }
}

byId("localeSelect").addEventListener("change", (event) => {
  state.locale = event.target.value === "zh-CN" ? "zh-CN" : "en";
  const url = new URL(window.location.href);
  url.searchParams.set("lang", state.locale);
  history.replaceState(history.state, "", url);
  applyStaticText();
  if (state.payload) render();
});

load();
