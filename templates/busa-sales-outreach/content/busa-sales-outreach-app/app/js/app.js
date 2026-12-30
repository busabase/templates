import { localDay } from "./dates.js";
import { appConfig } from "./config.js?v=0.5.0";
import { closeConnectGate, connectGateStatus, passConnectGate, renderSetupRequired } from "./connect-gate.js?v=0.5.0";
import { getProvider } from "./providers/index.js?v=0.5.0";
import { airAppWriteMessage, detectAirAppRuntime, shouldUseLocalAirAppGateway } from "../vendor/busabase-airapp.js";
import {
  VIEW_ACCEPTS,
  buildApprovalFields,
  buildProfileFields,
  compareCompanies,
  confidenceLabel,
  createSalesOutreachDesk,
  evidenceAgeDays,
  evidenceLabel,
  missingProfileRequirements,
  nextStep,
  normalizeCompany,
  normalizeLead,
  statusLabel,
} from "./sales-outreach-model.js?v=0.5.0";

const root = document.querySelector("#app");

// Every record-list view (to-send / all / sent) is the same `companies` Base
// filtered to a different status, so the detail mode is declared once, per
// Base, in config.js `ui.detail_modes` — not once per filtered view.
const DETAIL_MODES = appConfig.ui.detail_modes;
const RECORD_VIEWS = ["to-send", "all", "sent"];

const viewMeta = {
  overview: { label: "总览" },
  profile: { label: "产品与 ICP", tooltip: "先说明你卖什么，Agent 据此推导目标客户画像" },
  all: { label: "全部客户", noun: "家公司", tooltip: "全部已入库的目标客户" },
  "to-send": { label: "待审核", noun: "家待审", tooltip: "等待你审核收件人、证据与文案的首触达" },
  sent: { label: "已触达", noun: "家已触达", tooltip: "已完成首触达的目标客户" },
};

let currentState;
let desk;
let onboarding = false;
// { view, id, presentation } — presentation is "page" | "split" | null.
// A `/record` path is always "page"; `?peek=` drives the split queue's
// selection. On a phone every mode renders as a page (base-ui.css handles
// that), so `presentation` only decides desktop layout.
let contentRoute = { view: "overview", id: null, presentation: null };
let lastContentHash = "#/overview";
let previousRouteWasList = false;
let sidebarCollapsed = false;
let helpTab = "commands";
let authStatus = null;
// Unsaved edits survive re-renders and the refresh timer, keyed by company id.
const draftEdits = new Map();
let profileEdited = false;

// What has been read so far. A list grows one page per 加载更多 and never by
// itself; contacts are read for the companies on a page or open in the detail.
const emptyList = () => ({ ids: [], next: null, pages: 0, mode: null, reading: null, stale: false, error: "" });
const emptyLists = () => ({ "to-send": emptyList(), all: emptyList(), sent: emptyList() });
let lists = emptyLists();
let profileRecords = [];
let stats = null;
// The newest copy read of each company, whichever list or link brought it.
const companyRecords = new Map();
// company key -> { records, state: "complete" | "partial" | "failed" }
const contacts = new Map();
// Ids a link named that are being read, do not exist, or could not be read.
const readingIds = new Set();
const missingIds = new Set();
const failedIds = new Set();
// Companies whose unfinished contacts were already asked for again on their own.
const contactsRetried = new Set();
// Bumped by a full load, so an answer to a request from before it is dropped.
let generation = 0;

const rebuildDesk = () => {
  const leadRecords = new Map();
  for (const entry of contacts.values()) for (const record of entry.records) leadRecords.set(record.id, record);
  desk = createSalesOutreachDesk([...profileRecords, ...companyRecords.values(), ...leadRecords.values()], {
    lists: Object.fromEntries(
      RECORD_VIEWS.map((view) => [
        view,
        { ids: lists[view].ids, loaded: lists[view].pages > 0, more: Boolean(lists[view].next), mode: lists[view].mode },
      ]),
    ),
    stats,
    contactsStateOf: (key) => contacts.get(key)?.state || "pending",
  });
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const today = () => localDay();

// `#/<view>[/<record>][?peek=<record>]`. A path record id always opens the
// full page; `?peek=` opens the view's declared drawer/split mode instead.
const parseHash = () => {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const [pathPart, queryPart = ""] = raw.split("?");
  const parts = pathPart.split("/").filter(Boolean);
  if (parts[0] === "settings") {
    return {
      view: "settings",
      tab: ["commands", "guide", "resources", "connection"].includes(parts[1]) ? parts[1] : "commands",
    };
  }
  const view = viewMeta[parts[0]] ? parts[0] : "overview";
  if (!RECORD_VIEWS.includes(view)) return { view, id: null, presentation: null };
  const params = new URLSearchParams(queryPart);
  if (parts[1]) return { view, id: decodeURIComponent(parts[1]), presentation: "page" };
  const peek = params.get("peek");
  if (peek) return { view, id: decodeURIComponent(peek), presentation: DETAIL_MODES.companies };
  return { view, id: null, presentation: null };
};

const listHash = (view) => `#/${view}`;
const peekHash = (view, id) => `#/${view}?peek=${encodeURIComponent(id)}`;
const pageHash = (view, id) => `#/${view}/${encodeURIComponent(id)}`;

// What a row opens: `?peek=` for the view's declared drawer/split mode.
const recordUrl = (id, view = contentRoute.view) => peekHash(view, id);
// Always the full page, whatever the view's declared mode — the escape hatch
// every drawer/split detail carries ("Open full page").
const detailUrl = (id, view = contentRoute.view) => pageHash(view, id);

const navigate = (route, { replace = false } = {}) => {
  const next =
    route.id == null ? listHash(route.view) : route.presentation === "page" ? pageHash(route.view, route.id) : peekHash(route.view, route.id);
  if (replace) window.history.replaceState(window.history.state, "", next);
  else window.location.hash = next;
  if (replace) applyRoute();
};

const closeDetail = () => {
  if (window.history.state?.fromList) window.history.back();
  else navigate({ view: contentRoute.view, id: null }, { replace: true });
};

const isMobileLayout = () => window.matchMedia("(max-width: 720px)").matches;

const setMobileSidebarOpen = (open) => {
  document.body.classList.toggle("sidebar-open", Boolean(open));
  const scrim = document.querySelector("#sidebarScrim");
  if (scrim) scrim.hidden = !open;
};

const showToast = (message) => {
  const toast = document.querySelector(".toast");
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  window.setTimeout(() => {
    toast.hidden = true;
  }, 3200);
};

const isEditing = () => ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);

const draftOf = (company) => ({
  subject: draftEdits.get(company.id)?.subject ?? company.emailSubject,
  body: draftEdits.get(company.id)?.body ?? company.emailBody,
  email: draftEdits.get(company.id)?.email ?? company.bestLead?.email ?? "",
});

const itemsForView = (view) => desk.buckets[view] || [];

// The company whose detail is on screen: the one the URL names, wherever it was
// read from, as long as it belongs in this list; otherwise the first row.
const selectedCompany = () => {
  if (!RECORD_VIEWS.includes(contentRoute.view)) return null;
  if (!contentRoute.id) return itemsForView(contentRoute.view)[0] || null;
  const company = desk.companies.find((item) => item.id === contentRoute.id);
  return company && VIEW_ACCEPTS[contentRoute.view](company) ? company : null;
};

// The company whose detail is in the DOM. Buttons and fields act on this one,
// even if fresher rows have been read since the last render.
let shownId = null;
const shownCompany = () => desk.companies.find((item) => item.id === shownId) || null;

const scoreClass = (score) => (score >= 85 ? "high" : score >= 70 ? "mid" : "low");

const statusPill = (company) =>
  `<span class="status-pill status-${company.status}">${statusLabel(company.status)}</span>`;

// Fresh evidence matters because company priorities and contact ownership move.
const freshness = (company) => {
  const days = evidenceAgeDays(company.evidenceDate);
  if (days === null) return company.evidenceDate ? "" : "未记日期";
  if (days === 0) return "今天";
  if (days === 1) return "昨天";
  return `${days} 天前`;
};

const evidencePill = (company) => {
  const stale = evidenceAgeDays(company.evidenceDate);
  const level = !company.evidenceType ? "unknown" : stale !== null && stale > 30 ? "stale" : company.evidenceType;
  const age = freshness(company);
  return `<span class="evidence-pill evidence-${level}">${evidenceLabel(company.evidenceType)}${age ? ` · ${age}` : ""}</span>`;
};

// `companies` is always a `split` queue (ui.detail_modes in config.js), never
// `page`/`drawer`, so columns past what the narrow split queue keeps visible
// would never actually render — base-ui.css always hides anything past the
// first two columns in split mode except what is marked `.ws-split-keep`.
// Three columns, one line, 40px tall: name (widest, names the record), status
// (always visible), and match score — the sort key, kept visible via
// `.ws-split-keep` so the queue's own ordering stays legible. Evidence,
// industry, and the contact/progress line are one click away in the detail,
// which already repeats them in full.
const companyRow = (company, active) => `<tr data-select-id="${escapeHtml(company.id)}"${active ? ' class="ws-selected"' : ""}>
    <td title="${escapeHtml(company.name)}"><strong>${escapeHtml(company.name)}</strong>${company.leads.length > 1 ? `<span class="lead-count">${company.leads.length} 个邮箱</span>` : ""}</td>
    <td>${statusPill(company)}</td>
    <td class="ws-col-num ws-split-keep">${company.matchScore}</td>
  </tr>`;

const companiesTable = (items, selectedId) => `<table class="ws-table">
    <thead><tr>
      <th>公司</th>
      <th>状态</th>
      <th class="ws-col-num ws-split-keep" title="ICP 匹配度">匹配</th>
    </tr></thead>
    <tbody>${items.map((item) => companyRow(item, item.id === selectedId)).join("")}</tbody>
  </table>`;

const renderListFooter = (view, shown) => {
  const list = lists[view];
  const parts = [];
  if (list.error) {
    parts.push(
      `<div class="load-more"><span>读取失败：${escapeHtml(list.error)}</span><button class="button" type="button" data-retry-list>重试</button></div>`,
    );
  } else if (list.next) {
    const total = desk.exact && list.mode !== "unfiltered" ? ` / ${desk.counts[view]}` : "";
    parts.push(
      `<div class="load-more"><span>已加载 ${shown}${total} 家</span><button class="button" type="button" data-load-more ${list.reading ? "disabled" : ""}>${list.reading ? "正在读取..." : "加载更多"}</button></div>`,
    );
  }
  if (list.mode === "unfiltered") {
    parts.push('<p class="list-note">这个 Busabase 版本还不能按状态筛选，这里只列出已加载的公司里符合的。</p>');
  }
  if (view === "to-send" && desk.unlabelled > 0) {
    parts.push(`<p class="list-note">另有 ${desk.unlabelled} 家没填状态或状态写法不同，请到「全部客户」里审核。</p>`);
  }
  return parts.join("");
};

const renderRows = (view, items, selectedId) => {
  const list = lists[view];
  if (items.length) return companiesTable(items, selectedId) + renderListFooter(view, items.length);
  if (!list.pages && !list.error) return '<div class="empty-state"><p>正在读取目标客户...</p></div>';
  // Nothing to show yet is not the same as nothing there.
  if (list.error || list.next || (view === "to-send" && desk.unlabelled > 0)) return renderListFooter(view, 0);
  return `<div class="empty-state"><p>这里还没有目标客户。</p><p class="empty-hint">运行研究命令，Agent 会推导 ICP 并把公司、业务信号和公开联系方式写回这里。</p>${commandChip("/busa-sales-outreach research")}</div>`;
};

const NO_CONTACT_LABEL = {
  complete: "未找到邮箱",
  partial: "联系人没有读全",
  failed: "联系人读取失败",
  pending: "正在读取联系人...",
};

const renderLeadOptions = (company, selectedEmail) => {
  if (!company.leads.length) {
    return `<select class="lead-select" data-lead disabled><option>${NO_CONTACT_LABEL[company.contactsState]}</option></select>`;
  }
  return `<select class="lead-select" data-lead>${company.leads
    .map(
      (lead) =>
        `<option value="${escapeHtml(lead.email)}" ${lead.email === selectedEmail ? "selected" : ""}>${escapeHtml(lead.email)} · ${escapeHtml(lead.role)} · 置信度${confidenceLabel(lead.confidence)}</option>`,
    )
    .join("")}</select>`;
};

const renderContactHint = (company) => {
  if (company.bestLead) return "";
  if (company.contactsState === "complete") {
    return `<div class="detail-hint warn"><p class="detail-note warn">这家公司还没有可核验的业务邮箱，审批按钮暂时锁定。回到对话框补一次线索：</p>${commandChip("/busa-sales-outreach research", "补线索，不覆盖已批准和已触达记录")}</div>`;
  }
  if (company.contactsState === "failed") {
    return '<div class="detail-hint warn"><p class="detail-note warn">这家公司的联系人没有读出来，审批按钮暂时锁定。点「刷新」再试一次。</p></div>';
  }
  if (company.contactsState === "partial") {
    return '<div class="detail-hint warn"><p class="detail-note warn">联系人太多，这一次没有读到这家公司的邮箱。请先到「业务联系人」Base 里确认。</p></div>';
  }
  return '<div class="detail-hint"><p class="detail-note">正在读取这家公司的联系人...</p></div>';
};

const renderTextField = (attribute, key, label, value, hint = "") =>
  `<label class="field"><span>${label}${hint ? `<small>${hint}</small>` : ""}</span><input type="text" ${attribute}="${key}" value="${escapeHtml(value)}" /></label>`;

const renderCompanyDetail = (company) => {
  const draft = draftOf(company);
  const editable = company.status === "draft";
  const attachment = desk.profile.collateralFile || "无附件";
  const sourceLine = company.sourceUrl
    ? `<a class="text-link" href="${escapeHtml(company.sourceUrl)}" target="_blank" rel="noreferrer noopener">来源页面</a>`
    : "来源未记录";
  return `<div class="detail-scroll">
    <div class="detail-heading">
      <div><p class="eyebrow">${escapeHtml(company.industry)}</p><h2>${escapeHtml(company.name)}</h2></div>
      ${statusPill(company)}
    </div>
    <div class="detail-facts">
      <div class="detail-fact"><span>ICP 匹配度</span><strong class="score-${scoreClass(company.matchScore)}">${company.matchScore}</strong></div>
      <div class="detail-fact"><span>官网</span><strong>${escapeHtml(company.website || "--")}</strong></div>
      <div class="detail-fact"><span>线索来源</span><strong>${sourceLine}</strong></div>
      <div class="detail-fact"><span>证据</span><strong>${evidencePill(company)}</strong></div>
    </div>
    ${
      editable
        ? `<section class="detail-section compose">
      <label class="field"><span>收件人${company.leads.length > 1 ? `（共 ${company.leads.length} 个候选邮箱）` : ""}</span>${renderLeadOptions(company, draft.email)}</label>
      <label class="field"><span>主题</span><input type="text" data-subject value="${escapeHtml(draft.subject)}" /></label>
      <label class="field"><span>正文</span><textarea data-body rows="8">${escapeHtml(draft.body)}</textarea></label>
      <div class="attachment-line"><span>销售资料</span><strong>${escapeHtml(attachment)}</strong></div>
    </section>
    ${renderContactHint(company)}
    <div class="detail-actions">
      <button class="primary-button" type="button" data-approve ${company.bestLead ? "" : "disabled"}>批准进入待发队列</button>
      <button class="ghost-button" type="button" data-save-draft>保存草稿</button>
    </div>`
        : `<section class="detail-section">
      <h3>触达记录</h3>
      <dl class="detail-list">
        <div><dt>收件人</dt><dd>${escapeHtml(company.sentTo || "--")}</dd></div>
        <div><dt>批准时间</dt><dd>${escapeHtml(company.approvedAt || "--")}</dd></div>
        <div><dt>发送时间</dt><dd>${escapeHtml(company.sentAt || "尚未发送")}</dd></div>
      </dl>
      ${
        company.status === "queued"
          ? `<div class="detail-hint"><p class="detail-note">你已经批准了，但信还没发——真正发信的是可信脚本，它拿得到授权码，这个页面拿不到。回到命令行：</p>${commandChip("node scripts/send_emails.mjs", "先预演看清单，确认后再加 --apply")}</div>`
          : ""
      }
    </section>
    <section class="detail-section"><h3>邮件主题</h3><p class="detail-copy">${escapeHtml(company.emailSubject)}</p></section>
    <section class="detail-section"><h3>邮件正文</h3><pre class="mail-body">${escapeHtml(company.emailBody)}</pre></section>`
    }
    <section class="detail-section"><h3>ICP 匹配理由</h3><p class="detail-copy">${escapeHtml(company.matchReason)}</p></section>
    <section class="detail-section"><h3>业务信号</h3><p class="detail-copy">${escapeHtml(company.painSignals)}</p></section>
    ${
      company.leads.length
        ? `<section class="detail-section"><h3>联系人池</h3><div class="lead-table">${company.leads
            .map(
              (lead) =>
                `<div class="lead-row"><span><strong>${escapeHtml(lead.email)}</strong><small>${escapeHtml([lead.contactName, lead.role].filter(Boolean).join(" · "))}</small></span><span class="confidence confidence-${lead.confidence}">${confidenceLabel(lead.confidence)}</span></div>`,
            )
            .join("")}</div></section>`
        : ""
    }
  </div>`;
};

const renderDetailBar = (selected) => {
  const phone = isMobileLayout();
  const backLabel = contentRoute.presentation === "page" || phone ? "← 返回列表" : "关闭";
  return `<div class="ws-detail-bar">
    <button class="button" type="button" data-back-to-list>${backLabel}</button>
    ${selected && contentRoute.presentation !== "page" ? `<a class="button" data-open-full href="${detailUrl(selected.id)}">查看全页</a>` : ""}
  </div>`;
};

const emptyDetailText = () => {
  const id = contentRoute.id;
  if (id && readingIds.has(id)) return "正在读取这家公司...";
  if (id && failedIds.has(id)) return "这家公司没有读出来，点「刷新」再试一次。";
  if (id && missingIds.has(id)) return "这家公司不存在，或者已经被删除。";
  return "从左侧选择一家目标客户查看详情";
};

const renderRecordView = () => {
  const view = contentRoute.view;
  const meta = viewMeta[view];
  const selected = selectedCompany();
  shownId = selected?.id ?? null;
  return `<section class="ws-view">
    <header class="ws-toolbar">
      <div class="ws-title"><h1 title="${escapeHtml(meta.tooltip || "")}">${meta.label}</h1></div>
      <div class="ws-actions"><button type="button" class="button" data-refresh>刷新</button></div>
    </header>
    <div class="ws-workspace">
      <div class="ws-list">${renderRows(view, itemsForView(view), selected?.id)}</div>
      <aside class="ws-detail">
        ${renderDetailBar(selected)}
        ${selected ? renderCompanyDetail(selected) : `<div class="ws-detail-empty">${emptyDetailText()}</div>`}
      </aside>
    </div>
  </section>`;
};

const renderProfile = () => {
  const profile = desk.profile;
  return `<section class="ws-view">
    <header class="ws-toolbar">
      <div class="ws-title"><h1 title="先说明你卖什么，Agent 会据此推导理想客户画像">产品与 ICP</h1></div>
      <div class="ws-actions">${profile.ready ? '<span class="status-pill status-sent">可开始研究</span>' : `<span class="status-pill status-draft">缺 ${profile.missing.length} 项</span>`}</div>
    </header>
    <div class="profile-pane"><div class="detail-scroll">
    <p class="detail-note">只要先说明你卖什么。Agent 会从产品价值、案例和市场信号中推导理想客户画像，再持续扩展客户池。</p>
    <div class="detail-hint">${commandChip("/busa-sales-outreach profile", "读取官网、产品说明或服务介绍，整理产品定位并提出 ICP")}</div>
    ${profile.ready ? "" : `<div class="setup-notice">还缺：${escapeHtml(profile.missing.join("、"))}</div>`}
    <section class="detail-section compose">
      ${renderTextField("data-profile", "sellerName", "你的名字或品牌", profile.sellerName)}
      ${renderTextField("data-profile", "offerName", "产品或服务名称", profile.offerName, "必填")}
      <label class="field"><span>产品或服务说明<small>必填：解决什么问题、怎么交付</small></span><textarea data-profile="offerSummary" rows="5">${escapeHtml(profile.offerSummary)}</textarea></label>
      <label class="field"><span>价值主张<small>客户为什么现在要行动</small></span><textarea data-profile="valueProposition" rows="4">${escapeHtml(profile.valueProposition)}</textarea></label>
      <label class="field"><span>案例与证据<small>客户结果、数据、资质或可验证案例</small></span><textarea data-profile="proofPoints" rows="4">${escapeHtml(profile.proofPoints)}</textarea></label>
      ${renderTextField("data-profile", "targetIndustries", "目标行业", profile.targetIndustries, "可留空，由 Agent 推导")}
      ${renderTextField("data-profile", "targetRegions", "目标地区", profile.targetRegions)}
      ${renderTextField("data-profile", "buyerRoles", "决策角色", profile.buyerRoles, "例如：创始人、销售负责人、IT 总监")}
      <label class="field"><span>理想客户画像<small>规模、阶段、痛点与购买信号</small></span><textarea data-profile="idealCustomer" rows="5">${escapeHtml(profile.idealCustomer)}</textarea></label>
      ${renderTextField("data-profile", "researchChannels", "研究渠道", profile.researchChannels, "官网、行业目录、新闻、展会名录等")}
      ${renderTextField("data-profile", "collateralFile", "销售资料附件", profile.collateralFile, "可选，放在 skill 的 collateral/ 目录")}
      ${renderTextField("data-profile", "fromEmail", "发件邮箱", profile.fromEmail, "发送脚本用这个邮箱发出")}
      <div class="attachment-line"><span>SMTP 凭据</span><strong>${
        profile.mailReady ? `已配置 · 存在 Vault（${escapeHtml(profile.smtpVaultKey)}）` : "未配置"
      }</strong></div>
    </section>
    ${profile.mailReady ? "" : `<div class="detail-hint">${commandChip("/busa-sales-outreach send", "配置发件邮箱，授权码写进 Vault")}</div>`}
    <p class="detail-note">授权码只存在 Busabase Vault 里，这个页面既读不到也不显示它。</p>
    <div class="detail-actions">
      <button class="primary-button" type="button" data-save-profile>保存资料</button>
      <button class="ghost-button" type="button" data-view="to-send">去看待审核</button>
    </div>
  </div></div></section>`;
};

const renderPipeline = () => {
  const steps = [
    ["profile", "录产品", desk.profile.ready ? "可研究" : `缺 ${desk.profile.missing.length} 项`, desk.profile.ready],
    ["all", "找客户", `${desk.countLabels.all} 家已入库`, desk.counts.all > 0],
    ["sent", "做触达", `${desk.countLabels.sent} 家已触达`, desk.counts.sent > 0],
  ];
  return `<section class="card overview-panel"><h2>拓客流程</h2><div class="pipeline" aria-label="销售拓客流程">
    ${steps
      .map(
        ([view, label, meta, done], index) =>
          `<button class="pipeline-step ${done ? "done" : ""}" type="button" data-view="${view}"><i aria-hidden="true">${index + 1}</i><span><strong>${label}</strong><small>${escapeHtml(meta)}</small></span>${index < 2 ? '<b aria-hidden="true">›</b>' : ""}</button>`,
      )
      .join("")}
  </div></section>`;
};

// Three numbers the nav and the "needs you" block do not already show: the
// nav already carries all/to-send/sent counts, and the sidebar already shows
// blocked + toSend. What is missing is the state *between* review and send,
// and how good the matches actually are. A number the server could not give
// exactly is labelled as covering the loaded rows.
const overviewMetrics = () =>
  [
    ["平均匹配度", desk.metrics.avgMatch],
    ["已批准待发送", desk.metrics.queued],
    ["高置信度联系人", desk.metrics.highConfidenceLeads],
  ].map(([label, { value, exact }]) => [
    exact ? label : `${label}（已加载）`,
    value === null ? "--" : String(value),
  ]);

const renderOverview = () => `<section class="ws-overview">
    <header class="page-hero">
      <div>
        <p class="eyebrow">总览</p>
        <h1>销售拓客总览</h1>
        <p>从录入产品、持续找客户，到逐条审核首触达——这里是整体进度。</p>
      </div>
      <div class="page-actions"><button type="button" class="button" data-refresh>刷新</button></div>
    </header>
    <div class="ws-metrics" aria-label="拓客概览">
      ${overviewMetrics()
        .map(([label, value]) => `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`)
        .join("")}
    </div>
    ${renderPipeline()}
  </section>`;

// Every command this desk names is rendered through one component: the operator
// should never have to retype something the screen just told them to run, and a
// command that appears as plain prose is a command that gets mistyped.
const commandChip = (command, note = "") =>
  `<button class="command-chip" type="button" data-copy-command="${escapeHtml(command)}" title="点一下复制">
    <code>${escapeHtml(command)}</code>${note ? `<small>${escapeHtml(note)}</small>` : ""}
  </button>`;

// Everything this desk cannot do itself happens back in the conversation, so
// the command to run next is part of the UI, not something to look up.
const renderNextStep = () => {
  const step = nextStep(desk);
  if (!step) return "";
  return `<section class="next-step" aria-label="下一步">
    <div class="next-step-title">${escapeHtml(step.title)}</div>
    <div class="next-step-detail">${escapeHtml(step.detail)}</div>
    ${step.command ? commandChip(step.command) : ""}
  </section>`;
};

// The sidebar is an off-canvas drawer at phone widths, so a phone operator would
// otherwise never see which command comes next.
const renderMobileNextStep = () => {
  const step = nextStep(desk);
  if (!step?.command) return "";
  return `<div class="mobile-next-step"><span>${escapeHtml(step.title)}</span>${commandChip(step.command)}</div>`;
};

const renderSidebar = () => {
  const attention = desk.attention;
  const primary = attention.profileReady
    ? `<button class="human-work-primary" type="button" data-view="to-send"><span><strong>${desk.countLabels["to-send"]}</strong><span>待你审核首触达</span></span></button>`
    : `<button class="human-work-primary warn" type="button" data-view="profile"><span><strong>${attention.profileMissing.length}</strong><span>请先录入产品</span></span></button>`;
  const providerLabel =
    currentState.provider.name === "demo"
      ? "演示数据 · 不写入"
      : "实时数据";
  return `<aside class="sidebar ${sidebarCollapsed ? "collapsed" : ""}" id="appSidebar">
    <div class="brand"><div class="brand-icon" aria-hidden="true">KS</div><div class="brand-copy"><div class="brand-title">Busa 销售拓客</div><div class="brand-subtitle">${escapeHtml(providerLabel)}</div></div><button class="sidebar-toggle" type="button" data-sidebar-toggle aria-controls="appSidebar" aria-expanded="${!sidebarCollapsed}" aria-label="切换侧栏" title="切换侧栏"><span class="sidebar-toggle-icon" aria-hidden="true"></span></button></div>
    <section class="human-work" aria-labelledby="humanWorkTitle"><div class="human-work-eyebrow">需要你</div><div id="humanWorkTitle" class="human-work-title">今天的拓客</div>${primary}<div class="human-work-secondary"><button type="button" data-view="all" title="缺业务邮箱或草稿，需要 Agent 补线索"><strong>${attention.blocked}</strong><span>${attention.blockedExact ? "被阻塞" : "被阻塞（已加载）"}</span></button><button type="button" data-view="sent" title="已完成首触达"><strong>${desk.countLabels.sent}</strong><span>已触达</span></button></div></section>
    ${renderNextStep()}
    <div class="sidebar-separator"></div>
    <nav class="filters" aria-label="工作流导航">
      <button class="${contentRoute.view === "overview" ? "active" : ""}" type="button" data-view="overview" title="打开总览"><span>总览</span></button>
      ${Object.entries(viewMeta)
        .filter(([key]) => key !== "overview")
        .map(
          ([key, meta]) =>
            `<button class="${contentRoute.view === key ? "active" : ""}" type="button" data-view="${key}" title="打开${meta.label}"><span>${meta.label}</span><span>${key === "profile" ? (desk.profile.ready ? "✓" : "!") : desk.countLabels[key]}</span></button>`,
        )
        .join("")}
    </nav>
    <div class="help-box"><div class="virtual-only"><span></span>发送由可信脚本执行</div><button class="help-button" type="button" data-open-help>帮助与设置</button></div>
  </aside>`;
};

const renderHelp =
  () => `<div class="modal-backdrop" id="helpModal" aria-hidden="false"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="helpTitle">
  <div class="modal-head"><div><div id="helpTitle" class="modal-title">帮助与设置</div><div class="modal-subtitle">Busa 销售拓客 · 目标客户工作台</div></div><button class="icon-button" type="button" data-close-help aria-label="关闭帮助">关闭</button></div>
  <nav class="modal-tabs" aria-label="帮助与设置标签"><button class="${helpTab === "commands" ? "active" : ""}" type="button" data-help-tab="commands">命令</button><button class="${helpTab === "guide" ? "active" : ""}" type="button" data-help-tab="guide">指南</button><button class="${helpTab === "resources" ? "active" : ""}" type="button" data-help-tab="resources">资源</button><button class="${helpTab === "connection" ? "active" : ""}" type="button" data-help-tab="connection">连接</button></nav>
  <div class="modal-body">
    <section class="help-tab-panel ${helpTab === "commands" ? "active" : ""}"><h2>回到对话框能做什么</h2>
      <p class="detail-note">这个页面负责让你看清楚和拍板。搜集、起草、发送这些活在对话框那边，点一下命令即可复制。</p>
      <div class="command-list">
        ${commandChip("/busa-sales-outreach profile", "读取产品或服务资料，整理价值主张并提出 ICP")}
        ${commandChip("/busa-sales-outreach research", "从公开来源找目标客户、业务信号和联系人，每家写一封定制首触达")}
        ${commandChip("/busa-sales-outreach send", "配置发件邮箱，授权码写进 Vault，不进这个页面")}
        ${commandChip("node scripts/send_emails.mjs", "把你批准的信发出去，默认预演，加 --apply 才真发")}
      </div>
      <p class="detail-note">全部命令默认都是预演：先打印它要做什么，你看过再加 <code>--apply</code>。</p>
    </section>
    <section class="help-tab-panel ${helpTab === "guide" ? "active" : ""}"><h2>三步走</h2><dl class="settings-list">
      <div><dt>1 录产品</dt><dd>先写产品或服务名称和说明。价值主张、案例与目标市场越具体，ICP 越准确。</dd></div>
      <div><dt>2 找客户</dt><dd>Agent 从官网、公开目录、新闻与市场信号持续找公司和业务联系人，并记录每条来源。</dd></div>
      <div><dt>3 做触达</dt><dd>逐条审阅证据、收件人和正文，批准后进入待发队列。一家公司只发一封首触达。</dd></div>
      <div><dt>谁在发</dt><dd>浏览器只记录批准动作。真正的 SMTP 发送由 skill 的可信脚本执行，授权码不会进入页面。</dd></div>
      <div><dt>客户很多时</dt><dd>列表一次读 100 家，匹配度高的先读，点「加载更多」读下一页。标着「已加载」或带 + 的数字只算已经读到的部分。</dd></div>
    </dl></section>
    <section class="help-tab-panel ${helpTab === "resources" ? "active" : ""}"><h2>Busabase 资源</h2><dl class="settings-list">
      <div><dt>应用根节点</dt><dd><code>${escapeHtml(appConfig.folder.slug)}</code></dd></div>
      <div><dt>结构化数据</dt><dd>${appConfig.bases.map((base) => escapeHtml(base.name)).join("、")}</dd></div>
      <div><dt>销售资料</dt><dd>可选附件放在 skill 的 <code>collateral/</code> 目录，产品与 ICP Base 只记录文件名。</dd></div>
      <div><dt>秘密数据</dt><dd>SMTP 授权码存 Vault，只有发送脚本读取；页面永远看不到值。</dd></div>
    </dl></section>
    <section class="help-tab-panel ${helpTab === "connection" ? "active" : ""}"><h2>连接状态</h2><dl class="settings-list">
      <div><dt>数据提供方</dt><dd>${currentState.provider.name === "demo" ? "固定演示数据（不写入）" : "Busabase SDK"}</dd></div>
      <div><dt>Space</dt><dd>${authStatus?.space ? `${escapeHtml(authStatus.space.name || "Space")} · <code>${escapeHtml(authStatus.space.id)}</code>` : currentState.provider.name === "demo" ? "演示模式" : "由 Busabase 当前环境提供"}</dd></div>
      <div><dt>写入方式</dt><dd>按你的权限：有写权限直接生效，没有则提交审核</dd></div>
      <div><dt>资源版本</dt><dd>Schema v${appConfig.schemaVersion}</dd></div>
      <div><dt>运行边界</dt><dd>本地与 AirApp 使用同一份 Hono 应用源码。</dd></div>
    </dl></section>
  </div>
</section></div>`;

const renderApp = () => {
  rebuildDesk();
  const meta = viewMeta[contentRoute.view];
  const onRecordView = RECORD_VIEWS.includes(contentRoute.view);
  const body = document.body.classList;
  // The phone media query hides list vs. detail by these classes alone, so
  // they must track an EXPLICIT route selection (`peek=`/`/<id>`), not the
  // desktop fallback to the first item — otherwise a phone visiting a record
  // view would always land straight on a detail instead of its list.
  const onFullPage = contentRoute.presentation === "page" && Boolean(contentRoute.id);
  body.toggle("ws-detail-open", onRecordView && Boolean(contentRoute.id));
  body.toggle("ws-detail-page", onRecordView && onFullPage);
  // "Open full page" escalates out of the split grid entirely — the detail
  // becomes the only thing on the page, not the second column of a layout
  // whose first column (the queue) is now display:none. Keeping ws-layout-split
  // on here is exactly the bug CRM's reference avoids: the detail panel would
  // auto-place into the grid's first (narrow, list-width) track instead of
  // spanning full width.
  body.toggle("ws-layout-split", onRecordView && !onFullPage);
  body.toggle("ws-has-mobile-bar", true);
  const content =
    contentRoute.view === "overview" ? renderOverview() : onRecordView ? renderRecordView() : renderProfile();
  root.innerHTML = `<div class="app-shell ${sidebarCollapsed ? "sidebar-is-collapsed" : ""}">${renderSidebar()}<main class="main">
    <div class="mobile-topbar"><button class="mobile-sidebar-toggle" type="button" data-mobile-sidebar aria-controls="appSidebar" aria-label="打开侧栏"><span class="sidebar-toggle-icon" aria-hidden="true"></span></button><div class="mobile-topbar-copy"><div class="mobile-view-title">${meta.label}</div><div class="mobile-view-meta">${onRecordView ? `${desk.countLabels[contentRoute.view]} ${meta.noun}` : contentRoute.view === "profile" ? (desk.profile.ready ? "已就绪" : `缺 ${desk.profile.missing.length} 项`) : ""}</div></div><button class="mobile-help-button" type="button" data-open-help aria-label="帮助与设置">帮助</button></div>
    ${renderMobileNextStep()}
    ${content}
  </main></div><div id="sidebarScrim" class="sidebar-scrim" hidden></div>${parseHash().view === "settings" ? renderHelp() : ""}<div class="toast" role="status" aria-live="polite" hidden></div>`;
  bindEvents();
};

// For data that arrives on its own: never replace a field someone is typing in.
let renderTimer = 0;
const renderBackground = () => {
  window.clearTimeout(renderTimer);
  if (!currentState || onboarding) return;
  if (isEditing() || (profileEdited && contentRoute.view === "profile")) {
    renderTimer = window.setTimeout(renderBackground, 800);
    return;
  }
  renderApp();
};

const readContacts = async (provider, records) => {
  const keys = [...new Set(records.map((record) => normalizeCompany(record).key))];
  if (!keys.length) return;
  const run = generation;
  try {
    const result = await provider.contactsFor(keys);
    if (run !== generation) return;
    for (const key of keys) contacts.set(key, { records: [], state: result.partial.has(key) ? "partial" : "complete" });
    for (const record of result.records) contacts.get(normalizeLead(record).companyKey)?.records.push(record);
  } catch (error) {
    if (run !== generation) return;
    console.error("Busa Sales Outreach: contacts failed to load", error);
    for (const key of keys) contacts.set(key, { records: contacts.get(key)?.records || [], state: "failed" });
  }
};

// One page of one list: its first page, or with `more` the page after the last one read.
const readList = (view, { more = false } = {}) => {
  const list = lists[view];
  if (list.reading) return list.reading;
  if (more && !list.next) return Promise.resolve();
  const run = generation;
  list.error = "";
  list.reading = (async () => {
    try {
      const provider = await getProvider();
      const page = await provider.listCompanies(view, more ? { next: list.next } : {});
      // Contacts come before the rows are shown, so no row looks blocked just for not being asked about.
      await readContacts(provider, page.records);
      if (run !== generation) return;
      const records = page.records
        .map((record) => [normalizeCompany(record), record])
        .sort(([left], [right]) => compareCompanies(left, right))
        .map(([, record]) => record);
      for (const record of records) companyRecords.set(record.id, record);
      const ids = records.map((record) => record.id);
      list.ids = more ? [...new Set([...list.ids, ...ids])] : ids;
      list.next = page.next;
      list.pages = more ? list.pages + 1 : 1;
      list.mode = more && list.mode === "unfiltered" ? "unfiltered" : page.mode;
      list.stale = false;
    } catch (error) {
      if (run !== generation) return;
      console.error("Busa Sales Outreach: companies failed to load", error);
      list.error = String(error?.message || error);
    } finally {
      list.reading = null;
    }
  })();
  return list.reading;
};

// One company by id, with its contacts: a link to a row no page holds, or a row that changed.
const readCompany = async (id) => {
  const run = generation;
  readingIds.add(id);
  missingIds.delete(id);
  failedIds.delete(id);
  try {
    const provider = await getProvider();
    const record = await provider.getCompany(id);
    if (record) await readContacts(provider, [record]);
    if (run !== generation) return;
    if (record) companyRecords.set(id, record);
    else {
      companyRecords.delete(id);
      missingIds.add(id);
    }
  } catch (error) {
    if (run !== generation) return;
    console.error("Busa Sales Outreach: a company failed to load", error);
    failedIds.add(id);
  } finally {
    readingIds.delete(id);
  }
};

// Reads what the current URL needs and does not have yet. Each step happens at
// most once per URL, list or company, so calling it on every route is cheap.
const ensureRoute = async () => {
  if (!RECORD_VIEWS.includes(contentRoute.view)) return;
  const list = lists[contentRoute.view];
  const run = generation;
  if (list.reading || ((!list.pages || list.stale) && !list.error)) {
    await readList(contentRoute.view);
    if (run !== generation) return;
    renderBackground();
  }
  const id = contentRoute.id;
  if (id && !companyRecords.has(id) && !readingIds.has(id) && !missingIds.has(id) && !failedIds.has(id)) {
    const reading = readCompany(id);
    renderBackground();
    await reading;
    if (run !== generation) return;
    renderBackground();
  }
  rebuildDesk();
  const company = selectedCompany();
  if (company && company.contactsState !== "complete" && !contactsRetried.has(company.key)) {
    contactsRetried.add(company.key);
    await readContacts(await getProvider(), [companyRecords.get(company.id)]);
    if (run !== generation) return;
    renderBackground();
  }
};

const profileInputFrom = (selector = "[data-onboarding]") => {
  const input = {};
  root.querySelectorAll(selector).forEach((element) => {
    input[element.dataset.onboarding || element.dataset.profile] = element.value;
  });
  return input;
};

const renderOnboarding = () => {
  const profile = desk.profile;
  const onboardingField = (key, label, value, hint = "") => renderTextField("data-onboarding", key, label, value, hint);
  root.innerHTML = `<div class="setup-shell"><section class="setup-modal onboarding-modal" role="dialog" aria-labelledby="onboardingTitle"><div class="setup-head"><div class="brand-icon" aria-hidden="true">KS</div><div><p class="eyebrow">FIRST RUN · ${appConfig.onboardingVersion}</p><h1 id="onboardingTitle">先告诉我你卖什么</h1></div></div><form id="onboardingForm" class="setup-body onboarding-form" data-onboarding-form><p>只需录入产品或服务。Agent 会据此推导目标行业、客户画像和决策角色，未经你审核不会发送任何邮件。</p><div class="onboarding-grid">${onboardingField("sellerName", "你的名字或品牌", profile.sellerName)}${onboardingField("offerName", "产品或服务名称", profile.offerName, "必填，例如：AI 客服质检服务")}</div><label class="field"><span>产品或服务说明<small>必填：解决什么问题、如何交付、客户能获得什么结果</small></span><textarea data-onboarding="offerSummary" rows="6">${escapeHtml(profile.offerSummary)}</textarea></label><label class="field"><span>已有案例或证据<small>可选：客户结果、数据、资质或代表案例</small></span><textarea data-onboarding="proofPoints" rows="4">${escapeHtml(profile.proofPoints)}</textarea></label>${onboardingField("fromEmail", "发件邮箱", profile.fromEmail, "可稍后配置；授权码只存 Vault")}<div class="setup-error" data-onboarding-error role="alert" hidden></div><div class="detail-hint">${commandChip("/busa-sales-outreach profile", "也可以把官网、产品手册或服务方案交给 Agent 自动整理")}</div></form><div class="setup-footer setup-footer-split"><span class="setup-security">产品资料与完成状态保存在当前 Busabase Space</span><button class="connect-button" type="submit" form="onboardingForm" data-complete-onboarding>保存并进入拓客台</button></div></section></div>`;
  root.querySelector("[data-copy-command]")?.addEventListener("click", async (event) => {
    const command = event.currentTarget.dataset.copyCommand;
    try {
      await navigator.clipboard.writeText(command);
    } catch {
      // The visible command remains available when clipboard access is denied.
    }
  });
  root.querySelector("[data-onboarding-form]")?.addEventListener("submit", completeOnboarding);
};

const writeNotice = (result) => {
  if (result?.demo) return "演示模式：没有写入 Busabase，也没有真的发出邮件。";
  if (result?.pending) return airAppWriteMessage({ status: "queued" }, { locale: "zh-CN" });
  return "";
};

const captureDraft = (company) => {
  const subject = root.querySelector("[data-subject]");
  const body = root.querySelector("[data-body]");
  const lead = root.querySelector("[data-lead]");
  if (!subject && !body && !lead) return draftOf(company);
  const draft = {
    subject: subject ? subject.value : draftOf(company).subject,
    body: body ? body.value : draftOf(company).body,
    email: lead && !lead.disabled ? lead.value : draftOf(company).email,
  };
  draftEdits.set(company.id, draft);
  return draft;
};

const runWrite = async (action) => {
  try {
    const provider = await getProvider();
    return await action(provider);
  } catch (error) {
    const message = String(error?.message || error);
    showToast(message.startsWith("MISSING_") ? message.split(": ")[1] : `写入失败：${message}`);
    return null;
  }
};

// After a write, read back the one row that changed and the headline numbers.
// The lists and the pages loaded into them stay as they are.
const refreshAfterWrite = async (id) => {
  const provider = await getProvider();
  const [, nextStats] = await Promise.all([readCompany(id), provider.getStats()]);
  if (failedIds.has(id)) {
    await load({ keepRoute: true });
    return;
  }
  stats = nextStats;
  renderApp();
  ensureRoute();
};

const approveCompany = async () => {
  const company = shownCompany();
  if (!company) return;
  const draft = captureDraft(company);
  let fields;
  try {
    fields = {
      "email-subject": draft.subject,
      "email-body": draft.body,
      ...buildApprovalFields({ ...company, emailSubject: draft.subject, emailBody: draft.body }, draft.email, today()),
    };
  } catch (error) {
    showToast(String(error.message).split(": ")[1] || String(error.message));
    return;
  }
  const result = await runWrite((provider) =>
    provider.updateCompany({
      recordId: company.recordId || company.id,
      fields,
      message: `Approve first-touch outreach to ${company.name} at ${draft.email}`,
    }),
  );
  if (!result) return;
  draftEdits.delete(company.id);
  await refreshAfterWrite(company.id);
  // The re-render replaces the whole shell, toast element included, so confirm
  // after it rather than before it.
  showToast(writeNotice(result) || `已批准 ${company.name} 的首触达，运行发送脚本才会真正发出。`);
};

const saveDraft = async () => {
  const company = shownCompany();
  if (!company) return;
  const draft = captureDraft(company);
  const result = await runWrite((provider) =>
    provider.updateCompany({
      recordId: company.recordId || company.id,
      fields: { "email-subject": draft.subject, "email-body": draft.body },
      message: `Update outreach draft for ${company.name}`,
    }),
  );
  if (!result) return;
  draftEdits.delete(company.id);
  await refreshAfterWrite(company.id);
  showToast(writeNotice(result) || "草稿已保存。");
};

const saveProfile = async () => {
  const input = profileInputFrom("[data-profile]");
  const result = await runWrite((provider) =>
    provider.saveProfile({
      recordId: desk.profile.recordId,
      fields: buildProfileFields(input, today()),
      message: `Update sales offer and ICP for ${input.offerName || "sales outreach"}`,
    }),
  );
  if (!result) return;
  profileEdited = false;
  await load({ keepRoute: true });
  showToast(writeNotice(result) || "资料已保存。");
};

const completeOnboarding = async (event) => {
  event.preventDefault();
  const input = profileInputFrom();
  const missing = missingProfileRequirements(input);
  const error = root.querySelector("[data-onboarding-error]");
  if (missing.length) {
    error.textContent = `请先补全：${missing.join("、")}`;
    error.hidden = false;
    return;
  }
  const button = root.querySelector("[data-complete-onboarding]");
  button.disabled = true;
  const result = await runWrite((provider) =>
    provider.saveProfile({
      recordId: desk.profile.recordId,
      fields: buildProfileFields(input, today(), { onboardingVersion: appConfig.onboardingVersion }),
      message: `Complete Sales Outreach onboarding v${appConfig.onboardingVersion} for ${input.offerName}`,
    }),
  );
  if (!result) {
    button.disabled = false;
    return;
  }
  if (result.pending) {
    error.className = "setup-notice";
    error.textContent = "已提交审核：你在这里没有写权限，需要有写权限的人批准。批准后刷新页面即可进入拓客台。";
    error.hidden = false;
    button.textContent = "等待审批";
    return;
  }
  profileEdited = false;
  await load();
  showToast(writeNotice(result) || "产品资料已保存。");
};

const bindEvents = () => {
  root.querySelectorAll("[data-view]").forEach((button) =>
    button.addEventListener("click", () => {
      setMobileSidebarOpen(false);
      navigate({ view: button.dataset.view, id: null });
    }),
  );
  root.querySelectorAll("[data-select-id]").forEach((row) =>
    row.addEventListener("click", () => {
      const url = recordUrl(row.dataset.selectId);
      // Switching records while the detail is already open replaces the
      // entry, so Back/Close still steps to the list the detail was opened
      // from instead of piling up one history entry per row click.
      if (contentRoute.id) {
        window.history.replaceState(window.history.state, "", url);
        applyRoute();
      } else {
        window.location.hash = url;
      }
    }),
  );
  root.querySelector("[data-sidebar-toggle]")?.addEventListener("click", () => {
    if (isMobileLayout()) setMobileSidebarOpen(false);
    else {
      sidebarCollapsed = !sidebarCollapsed;
      renderApp();
    }
  });
  root.querySelector("[data-mobile-sidebar]")?.addEventListener("click", () => setMobileSidebarOpen(true));
  root.querySelector("#sidebarScrim")?.addEventListener("click", () => setMobileSidebarOpen(false));
  root.querySelector("[data-back-to-list]")?.addEventListener("click", closeDetail);
  root.querySelectorAll("[data-open-help]").forEach((button) =>
    button.addEventListener("click", () => {
      lastContentHash = window.location.hash || listHash(contentRoute.view);
      window.location.hash = "#/settings/commands";
    }),
  );
  root.querySelector("[data-close-help]")?.addEventListener("click", () => {
    window.location.hash = lastContentHash;
  });
  root.querySelector("#helpModal")?.addEventListener("click", (event) => {
    if (event.target.id === "helpModal") window.location.hash = lastContentHash;
  });
  root.querySelectorAll("[data-help-tab]").forEach((button) =>
    button.addEventListener("click", () => {
      window.location.hash = `#/settings/${button.dataset.helpTab}`;
    }),
  );
  root.querySelectorAll("[data-refresh]").forEach((button) =>
    button.addEventListener("click", async () => {
      if (currentState.provider.name === "demo") showToast("演示数据为 2026-08-11 固定快照。");
      else await load({ keepRoute: true });
    }),
  );
  // Every command chip on the page needs its own listener — a page can show
  // several at once (overview's next step, a blocked detail hint, Help's
  // command list), and `querySelector` would only ever wire up the first.
  root.querySelectorAll("[data-copy-command]").forEach((button) =>
    button.addEventListener("click", async (event) => {
      const command = event.currentTarget.dataset.copyCommand;
      try {
        await navigator.clipboard.writeText(command);
        showToast(`已复制：${command}`);
      } catch {
        showToast(`回到对话框运行：${command}`);
      }
    }),
  );
  root.querySelector("[data-load-more]")?.addEventListener("click", async () => {
    const reading = readList(contentRoute.view, { more: true });
    renderBackground();
    await reading;
    renderBackground();
  });
  root.querySelector("[data-retry-list]")?.addEventListener("click", async () => {
    const list = lists[contentRoute.view];
    const reading = readList(contentRoute.view, { more: list.pages > 0 && Boolean(list.next) });
    renderBackground();
    await reading;
    renderBackground();
  });
  root.querySelector("[data-approve]")?.addEventListener("click", approveCompany);
  root.querySelector("[data-save-draft]")?.addEventListener("click", saveDraft);
  root.querySelector("[data-save-profile]")?.addEventListener("click", saveProfile);
  root.querySelectorAll("[data-subject], [data-body], [data-lead]").forEach((element) =>
    element.addEventListener("input", () => {
      const company = shownCompany();
      if (company) captureDraft(company);
    }),
  );
  root.querySelectorAll("[data-profile]").forEach((element) =>
    element.addEventListener("input", () => {
      profileEdited = true;
    }),
  );
};

const applyRoute = () => {
  const route = parseHash();
  if (route.view === "settings") helpTab = route.tab;
  else {
    // Mark a detail entry that was just opened from its own list, so
    // Back/Close/Escape step back to that exact list entry instead of
    // pushing a brand-new history entry on top of it.
    if (route.id && previousRouteWasList && contentRoute.view === route.view) {
      window.history.replaceState({ fromList: true }, "");
    }
    previousRouteWasList = RECORD_VIEWS.includes(route.view) && !route.id;
    contentRoute = route;
    lastContentHash = window.location.hash || listHash(route.view);
  }
  if (!currentState || onboarding) return;
  renderApp();
  ensureRoute();
};

const needsOnboarding = () =>
  currentState.provider.name !== "demo" &&
  (desk.profile.onboardingVersion < appConfig.onboardingVersion || !desk.profile.ready);

const forgetReads = () => {
  lists = emptyLists();
  stats = null;
  for (const held of [companyRecords, contacts, readingIds, missingIds, failedIds, contactsRetried]) held.clear();
};

const load = async ({ keepRoute = false } = {}) => {
  const ready = await passConnectGate({ onReady: load });
  if (!ready) return;
  if (!keepRoute) root.innerHTML = '<div class="boot-state">正在读取拓客台...</div>';
  generation += 1;
  const run = generation;
  try {
    const demo = new URLSearchParams(window.location.search).get("demo") === "1";
    // Resolved before anything asks where it runs. The local auth gateway
    // exists only in a standalone run, so consult it only there — and decide
    // that from the runtime Busabase injected, never from the URL.
    const standaloneLocalRuntime = shouldUseLocalAirAppGateway(await detectAirAppRuntime());
    if (!demo && standaloneLocalRuntime) authStatus = await connectGateStatus();
    const provider = await getProvider();
    const readiness = await provider.getReadinessState();
    if (run !== generation) return;
    closeConnectGate();
    currentState = { provider: readiness.provider };
    profileRecords = readiness.records;
    forgetReads();
    rebuildDesk();
    onboarding = needsOnboarding();
    if (onboarding) {
      renderOnboarding();
      return;
    }
    // The list on screen, or the review queue for the overview.
    const route = parseHash();
    const view = RECORD_VIEWS.includes(route.view) ? route.view : "to-send";
    const [nextStats] = await Promise.all([provider.getStats(), readList(view)]);
    if (run !== generation) return;
    stats = nextStats;
    if (!window.location.hash) window.history.replaceState(null, "", "#/overview");
    applyRoute();
  } catch (error) {
    if (run !== generation) return;
    if (String(error?.message || error).startsWith("SETUP_")) console.info("Busabase workspace setup is not complete");
    else console.error("Provider failed", error);
    renderSetupRequired(error, load);
  }
};

// Keep the desk fresh without ever clobbering an email the operator is typing,
// and without reading anything for a tab nobody is looking at. A list still on
// its first page is read again; a list someone has loaded more of is left as it is.
let refreshing = false;
const refresh = async () => {
  if (!currentState || currentState.provider.name === "demo") return;
  if (document.hidden || refreshing) return;
  if (isEditing() || profileEdited || draftEdits.size) return;
  refreshing = true;
  try {
    if (onboarding) {
      await load({ keepRoute: true });
      return;
    }
    if (!(await passConnectGate({ onReady: load }))) return;
    const run = generation;
    const provider = await getProvider();
    const readiness = await provider.getReadinessState();
    if (run !== generation) return;
    profileRecords = readiness.records;
    rebuildDesk();
    if (needsOnboarding()) {
      onboarding = true;
      renderOnboarding();
      return;
    }
    const onScreen = RECORD_VIEWS.includes(contentRoute.view) ? contentRoute.view : "to-send";
    const reads = [];
    for (const view of RECORD_VIEWS) {
      if (lists[view].pages > 1) continue;
      if (view === onScreen) reads.push(readList(view));
      else if (lists[view].pages === 1) lists[view].stale = true;
    }
    contactsRetried.clear();
    const [nextStats] = await Promise.all([provider.getStats(), ...reads]);
    if (run !== generation) return;
    stats = nextStats;
    // An open company that the page just read does not hold is read on its own.
    const id = contentRoute.id;
    const fresh = lists[onScreen].pages === 1 && lists[onScreen].ids.includes(id);
    if (id && !fresh && !readingIds.has(id)) await readCompany(id);
    if (run !== generation) return;
    if (isEditing() || profileEdited || draftEdits.size) return;
    renderBackground();
    ensureRoute();
  } catch (error) {
    if (String(error?.message || error).startsWith("SETUP_")) renderSetupRequired(error, load);
    else console.error("Busa Sales Outreach: refresh failed", error);
  } finally {
    refreshing = false;
  }
};

window.addEventListener("hashchange", applyRoute);
window.addEventListener("resize", () => {
  if (!isMobileLayout()) setMobileSidebarOpen(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (parseHash().view === "settings") {
    window.location.hash = lastContentHash;
    return;
  }
  // Escape closes a drawer/split selection, but never the full page — the
  // page IS the record, there is nothing left to collapse back to.
  if (contentRoute.id && contentRoute.presentation && contentRoute.presentation !== "page") {
    closeDetail();
    return;
  }
  setMobileSidebarOpen(false);
});
window.setInterval(refresh, 60_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});

load();
