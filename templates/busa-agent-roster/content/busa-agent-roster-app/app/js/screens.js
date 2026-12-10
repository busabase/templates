// HTML for each screen, built from loaded records. Every function takes the
// render context `ctx` (locale, records, index, route helpers) and returns a
// string; app.js owns state, routing and events.
import { appConfig } from './config.js';
import { renderMarkdown, markdownText } from './markdown.js';
import {
  agentOf, attentionItems, byConcern, daysSinceReview, isFailing, isOpenIncident, isOverPace, isReviewDue, isUnapproved,
  linkedFrom, overviewMetrics, relationIds, reviewWindow, safeDisplay, spendPace,
} from './model.js';

export const esc = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const baseByKey = (key) => appConfig.bases.find((base) => base.key === key);
const fieldOf = (base, slug) => base.fields.find((item) => item.slug === slug);
const TONE_CLASS = { positive: 'positive', warning: 'warning', danger: 'danger', accent: 'active', neutral: '' };
const PERCENT_FIELDS = new Set(['success-rate']);
const MONEY_FIELDS = new Set(['monthly-budget', 'spend-mtd', 'spend-mtd-total', 'budget-total']);

/** The owner of a row: the agent's own, or its agent's. */
export const ownerOf = (records, row) => agentOf(records, row)?.fields.owner || '';

export function createContext({ locale, messages, records, asOf, route, totals }) {
  const t = messages[locale];
  const local = (value) => (value && typeof value === 'object' ? value[locale] || value.en : value);
  const index = new Map(records.map((row) => [row.id, row]));
  const title = (row) => safeDisplay(row.fields[baseByKey(row.baseKey).primary]);
  const peekUrl = (row) => (row.baseKey === 'agents' ? `#/agents/${encodeURIComponent(row.id)}` : `#/${row.baseKey}?peek=${encodeURIComponent(row.id)}`);
  const dateFormat = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const longDate = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const date = (iso) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '-';
    const value = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
    return (iso.slice(0, 4) === asOf.slice(0, 4) ? dateFormat : longDate).format(value);
  };
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const moneyFull = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
  const money = (value) => (value === '' || value == null || Number.isNaN(Number(value)) ? '-' : moneyFull.format(Number(value)));
  const choice = (base, slug, value) => fieldOf(base, slug)?.options.choices?.find((item) => item.id === value);
  const choiceText = (base, slug, value) => local(choice(base, slug, value)?.localizedName) || safeDisplay(value);
  const badge = (base, slug, value) => (value ? `<span class="badge ${TONE_CLASS[choice(base, slug, value)?.tone] || ''}">${esc(choiceText(base, slug, value))}</span>` : '-');
  const relationLinks = (value) => {
    const ids = relationIds(value);
    if (!ids.length) return '-';
    return ids.map((id) => (index.has(id) ? `<a class="rel-link" href="${peekUrl(index.get(id))}">${esc(title(index.get(id)))}</a>` : `<span class="muted">${esc(t.notLoaded)}</span>`)).join(', ');
  };
  const relationText = (value) => relationIds(value).map((id) => (index.has(id) ? title(index.get(id)) : t.notLoaded)).join(', ') || '-';
  const urlLink = (value) => {
    if (!value || !/^https?:\/\//.test(value)) return '-';
    return `<a class="rel-link" href="${esc(value)}" target="_blank" rel="noopener noreferrer">${esc(value.replace(/^https?:\/\//, ''))}</a>`;
  };
  // The month-end projection, or why there is none.
  const paceText = (row) => {
    const pace = spendPace(row, asOf);
    if (pace != null) return t.paceOf(money(pace), money(row.fields['monthly-budget']));
    return row.fields['spend-as-of'] ? t.spendAsOf(date(row.fields['spend-as-of'])) : t.spendUndated;
  };
  // Spend against budget: the bar is this month's pace, red once past the budget.
  const spendCell = (row) => {
    const budget = Number(row.fields['monthly-budget']) || 0;
    const spend = Number(row.fields['spend-mtd']) || 0;
    if (!budget && !spend) return '<span class="muted">-</span>';
    const pace = spendPace(row, asOf);
    const width = budget ? Math.min(100, ((pace ?? spend) / budget) * 100) : 0;
    const over = isOverPace(row, asOf);
    return `<span class="ar-spend" title="${esc(paceText(row))}"><span class="ar-bar${over ? ' over' : ''}"><span style="width:${width.toFixed(1)}%"></span></span><span class="ar-money${over ? ' over' : ''}">${esc(money(spend))} / ${esc(money(budget))}</span></span>`;
  };
  const successCell = (row) => {
    const value = row.fields['success-rate'];
    if (value == null || value === '') return '<span class="muted">-</span>';
    return `<span class="ar-success${isFailing(row) ? ' bad' : ''}">${esc(number.format(Number(value)))}%</span>`;
  };
  const reviewText = (row) => {
    const since = daysSinceReview(row, asOf);
    if (since == null) return t.neverReviewed;
    return `${date(row.fields['last-review'])} · ${t.reviewAgo(since)}`;
  };
  const reviewCell = (row) => `<span class="ar-review${isReviewDue(row, asOf) ? ' overdue' : ''}">${esc(reviewText(row))}</span>`;
  const cell = (row, slug) => {
    const base = baseByKey(row.baseKey);
    const declared = fieldOf(base, slug);
    const value = row.fields[slug];
    if (!declared) return '-';
    if (row.baseKey === 'changes' && slug === 'approved-by') return value ? esc(safeDisplay(value)) : `<span class="ar-unapproved">${esc(t.notApproved)}</span>`;
    if (declared.type === 'select') return badge(base, slug, value);
    if (declared.type === 'relation') return esc(relationText(value));
    if (declared.type === 'date') return esc(date(value));
    if (declared.type === 'url') return urlLink(value);
    if (declared.type === 'number' && PERCENT_FIELDS.has(slug)) return esc(value === '' || value == null ? '-' : `${number.format(Number(value))}%`);
    if (declared.type === 'number' && MONEY_FIELDS.has(slug)) return esc(money(value));
    if (declared.type === 'number') return esc(value === '' || value == null ? '-' : number.format(Number(value)));
    if (declared.type === 'markdown') return esc(markdownText(value).slice(0, 140) || '-');
    return esc(safeDisplay(value));
  };
  return { locale, t, local, records, index, asOf, route, totals, title, peekUrl, date, number, money, paceText, spendCell, successCell, reviewText, reviewCell, choiceText, badge, relationLinks, relationText, urlLink, cell };
}

const reasonTone = (reason) => ({ incident: 'danger', failing: 'danger', 'over-pace': 'warning', 'review-due': 'warning', unapproved: 'danger', draft: 'active' })[reason] || '';

// ── Overview ───────────────────────────────────────────────────────────────
export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const metrics = overviewMetrics(records, asOf);
  const tile = (label, value, detail = '', tone = '') => `<div class="${tone}"><span title="${esc(label)}">${esc(label)}</span><strong>${esc(value)}</strong>${detail ? `<small>${esc(detail)}</small>` : ''}</div>`;
  const band = [
    tile(t.spend, ctx.money(metrics.spend), [t.ofBudget(ctx.money(metrics.budget)), metrics.spendAsOf && t.spendAsOf(ctx.date(metrics.spendAsOf))].filter(Boolean).join(' · '), metrics.pace > metrics.budget ? 'tile-danger' : ''),
    tile(t.success, metrics.successRate == null ? '-' : `${ctx.number.format(metrics.successRate)}%`, t.runsDetail(ctx.number.format(metrics.runs)), metrics.successRate != null && metrics.successRate < appConfig.successFloor ? 'tile-danger' : 'tile-positive'),
    tile(t.running, metrics.live, t.ofTotal(metrics.live, metrics.total), ''),
    tile(t.issues, metrics.openIncidents + metrics.failing, t.issuesDetail(metrics.openIncidents, metrics.failing), metrics.openIncidents || metrics.failing ? 'tile-danger' : ''),
  ].join('');

  const items = attentionItems(records, asOf);
  const why = (item) => {
    const row = item.record;
    if (item.reason === 'incident') return `${agentOf(records, row) ? ctx.title(agentOf(records, row)) : ''} · ${ctx.choiceText(baseByKey('incidents'), 'severity', row.fields.severity)}`;
    if (item.reason === 'failing') return `${ctx.number.format(Number(row.fields['success-rate']))}%`;
    if (item.reason === 'over-pace') return t.paceOf(ctx.money(spendPace(row, asOf)), ctx.money(row.fields['monthly-budget']));
    if (item.reason === 'review-due') return ctx.reviewText(row);
    if (item.reason === 'unapproved') return `${agentOf(records, row) ? ctx.title(agentOf(records, row)) : ''} · ${safeDisplay(row.fields['changed-by'])}`;
    return ownerOf(records, row);
  };
  const attention = items.length
    ? `<ul class="attention-list">${items.slice(0, 7).map((item) => `<li><a href="#/attention?peek=${encodeURIComponent(item.record.id)}"><span class="badge ${reasonTone(item.reason)}">${esc(t.reason[item.reason])}</span><span class="attention-title">${esc(ctx.title(item.record))}</span><span class="muted">${esc(why(item))}</span></a></li>`).join('')}</ul>${items.length > 7 ? `<a class="card-link" href="#/attention">${esc(t.seeAll(items.length))} →</a>` : ''}`
    : `<p class="muted">${esc(t.nothingWaiting)}</p>`;

  const feedRows = records.filter((row) => row.baseKey === 'changes').sort((a, b) => String(b.fields['changed-on'] || '').localeCompare(String(a.fields['changed-on'] || ''))).slice(0, 7);
  const changes = baseByKey('changes');
  const feed = feedRows.length
    ? `<ul class="feed-list">${feedRows.map((row) => `<li><a href="${ctx.peekUrl(row)}"><span class="feed-title">${esc(ctx.title(row))}</span><span class="feed-meta">${ctx.badge(changes, 'kind', row.fields.kind)}<span>${esc(safeDisplay(row.fields['changed-by']))}</span>${isUnapproved(row) ? `<span class="ar-unapproved">${esc(t.notApproved)}</span>` : `<span>${esc(t.approvedBy(row.fields['approved-by']))}</span>`}<span>${esc(ctx.date(row.fields['changed-on']))}</span></span></a></li>`).join('')}</ul><a class="card-link" href="#/changes">${esc(t.allChanges)} →</a>`
    : `<p class="muted">${esc(t.noChanges)}</p>`;

  const agents = records.filter((row) => row.baseKey === 'agents').sort(byConcern(asOf));
  const base = baseByKey('agents');
  const agentRow = (row) => `<tr><td class="cell-primary"><a href="${ctx.peekUrl(row)}">${esc(ctx.title(row))}</a><span class="ar-job">${esc(safeDisplay(row.fields.platform))}</span></td><td class="col-status">${ctx.badge(base, 'status', row.fields.status)}</td><td>${esc(safeDisplay(row.fields.owner))}</td><td class="col-status">${ctx.badge(base, 'access-level', row.fields['access-level'])}</td><td class="ar-spend-col">${ctx.spendCell(row)}</td><td class="ws-col-num">${ctx.successCell(row)}</td><td class="hc-start">${ctx.reviewCell(row)}</td></tr>`;
  const agentTable = agents.length
    ? `<table class="ws-table ar-agents"><thead><tr><th>${esc(t.agent)}</th><th class="col-status">${esc(t.status)}</th><th>${esc(t.owner)}</th><th class="col-status">${esc(t.access)}</th><th class="ar-spend-col">${esc(t.spendCol)}</th><th class="ws-col-num">${esc(t.successCol)}</th><th>${esc(t.reviewCol)}</th></tr></thead><tbody>${agents.map(agentRow).join('')}</tbody></table>`
    : `<div class="empty-state"><strong>${esc(t.empty)}</strong><span>${esc(t.askForAgents)}</span></div>`;

  return { band, attention, attentionCount: items.length, feed, agentTable, metrics };
}

// ── Lists ──────────────────────────────────────────────────────────────────
// Which columns each table shows, chosen for what people scan for — not the
// declaration order. In the narrow split queue only the first two survive.
const COLUMNS = {
  agents: ['name', 'status', 'access-level', ':spend', ':success', ':review', 'owner', 'team'],
  incidents: ['title', 'severity', 'status', 'agent', 'opened-on'],
  changes: ['title', 'agent', 'kind', 'changed-by', 'approved-by', 'changed-on'],
  reviews: ['title', 'status', 'period-end', 'spend-mtd-total', 'headline'],
};

export function tableHtml(ctx, baseKey, rows) {
  const { t } = ctx;
  if (baseKey === 'attention') {
    const head = `<th>${esc(t.item)}</th><th class="col-status">${esc(t.whyHere)}</th><th>${esc(t.table)}</th><th>${esc(t.owner)}</th>`;
    const body = rows.map((item) => `<tr data-record="${esc(item.record.id)}"${item.record.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}><td class="cell-primary">${esc(ctx.title(item.record))}</td><td class="col-status"><span class="badge ${reasonTone(item.reason)}">${esc(t.reason[item.reason])}</span></td><td>${esc(ctx.local(baseByKey(item.record.baseKey).localizedName))}</td><td>${esc(ownerOf(ctx.records, item.record) || '-')}</td></tr>`).join('');
    return `<table class="ws-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }
  const base = baseByKey(baseKey);
  const columns = COLUMNS[baseKey];
  const labels = { ':spend': t.spendCol, ':success': t.successCol, ':review': t.reviewCol };
  const label = (slug) => labels[slug] || ctx.local(fieldOf(base, slug).localizedName);
  const klass = (slug) => (slug === base.primary ? 'cell-primary'
    : slug === ':success' || slug === 'spend-mtd-total' ? 'ws-col-num'
      : slug === ':review' ? 'hc-start'
        : slug === ':spend' ? 'ar-spend-col'
          : slug === base.status || fieldOf(base, slug)?.type === 'select' ? 'col-status'
            : fieldOf(base, slug)?.type === 'date' ? 'ws-col-narrow' : '');
  const computed = (row, slug) => {
    if (slug === ':spend') return ctx.spendCell(row);
    if (slug === ':success') return ctx.successCell(row);
    if (slug === ':review') return ctx.reviewCell(row);
    return '';
  };
  const ordered = baseKey === 'agents' ? [...rows].sort(byConcern(ctx.asOf)) : rows;
  const head = columns.map((slug) => `<th class="${klass(slug)}">${esc(label(slug))}</th>`).join('');
  const body = ordered.map((row) => `<tr data-record="${esc(row.id)}"${row.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}>${columns.map((slug) => `<td class="${klass(slug)}">${slug.startsWith(':') ? computed(row, slug) : ctx.cell(row, slug)}</td>`).join('')}</tr>`).join('');
  return `<table class="ws-table table-${baseKey}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

// ── Detail ─────────────────────────────────────────────────────────────────
// Shown once in the agent's headline, not again as facts.
const HEADLINE_FIELDS = ['owner', 'monthly-budget', 'spend-mtd', 'spend-as-of', 'runs-7d', 'success-rate', 'last-review', 'reviewer', 'access-level', 'access-scopes', 'open-incidents'];

export function detailHtml(ctx, row, attentionReason) {
  const base = baseByKey(row.baseKey);
  const { t } = ctx;
  const long = (item) => ['longtext', 'markdown'].includes(item.type);
  const hidden = new Set([base.primary, base.status, ...(row.baseKey === 'agents' ? HEADLINE_FIELDS : [])]);
  const facts = base.fields.filter((item) => !hidden.has(item.slug) && !long(item));
  const value = (item) => {
    const raw = row.fields[item.slug];
    if (row.baseKey === 'changes' && item.slug === 'approved-by') return ctx.cell(row, item.slug);
    if (item.type === 'relation') return ctx.relationLinks(raw);
    if (item.type === 'select') return ctx.badge(base, item.slug, raw);
    if (item.type === 'url') return ctx.urlLink(raw);
    if (item.type === 'date') return esc(ctx.date(raw));
    if (item.type === 'number') return esc(ctx.cell(row, item.slug));
    return esc(safeDisplay(raw));
  };
  // An unapproved change shows its empty approver on purpose.
  const hasValue = (item) => (row.baseKey === 'changes' && item.slug === 'approved-by') || (item.type === 'relation' ? relationIds(row.fields[item.slug]).length > 0 : row.fields[item.slug] != null && row.fields[item.slug] !== '');
  const factRows = facts.filter(hasValue)
    .map((item) => `<div class="field-row"><span>${esc(ctx.local(item.localizedName))}</span><strong>${value(item)}</strong></div>`).join('');
  const sections = base.fields.filter((item) => long(item) && row.fields[item.slug])
    .map((item) => `<section class="detail-section${item.slug === 'body' ? ' report-body' : ''}"><h3>${esc(ctx.local(item.localizedName))}</h3><div class="md">${renderMarkdown(row.fields[item.slug])}</div></section>`).join('');
  let reason = attentionReason;
  reason ||= row.baseKey === 'incidents' && isOpenIncident(row) ? 'incident' : '';
  reason ||= row.baseKey === 'changes' && isUnapproved(row) ? 'unapproved' : '';
  reason ||= row.baseKey === 'agents' && isFailing(row) ? 'failing' : '';
  reason ||= row.baseKey === 'agents' && isOverPace(row, ctx.asOf) ? 'over-pace' : '';
  reason ||= row.baseKey === 'agents' && isReviewDue(row, ctx.asOf) ? 'review-due' : '';
  const why = reason ? `<p class="why"><span class="badge ${reasonTone(reason)}">${esc(t.reason[reason])}</span></p>` : '';
  const head = row.baseKey === 'agents' ? agentHeadline(ctx, row) : '';
  const order = row.baseKey === 'reviews' ? `${sections}<div class="detail-fields">${factRows}</div>` : `${head}${sections}<div class="detail-fields">${factRows}</div>`;
  return `<h2>${esc(ctx.title(row))}</h2>${why}<div class="detail-badge">${ctx.badge(base, base.status, row.fields[base.status])}</div>${order}${relatedHtml(ctx, row)}`;
}

/** Spend and pace, success and runs, access, and when a person last looked. */
function agentHeadline(ctx, row) {
  const { t } = ctx;
  const f = row.fields;
  const base = baseByKey('agents');
  const runs = Number(f['runs-7d']) || 0;
  const cards = [
    `<div class="ar-card${isOverPace(row, ctx.asOf) ? ' bad' : ''}"><span class="muted">${esc(t.spend)}</span><strong>${esc(ctx.money(f['spend-mtd']))}</strong>${ctx.spendCell(row)}<small>${esc(ctx.paceText(row))}</small></div>`,
    `<div class="ar-card${isFailing(row) ? ' bad' : ''}"><span class="muted">${esc(t.success)}</span><strong>${f['success-rate'] == null ? '-' : `${esc(ctx.number.format(Number(f['success-rate'])))}%`}</strong><small>${esc(runs ? t.runs(ctx.number.format(runs)) : t.noRuns)}</small></div>`,
    `<div class="ar-card${isReviewDue(row, ctx.asOf) ? ' warn' : ''}"><span class="muted">${esc(t.reviewCol)}</span><strong>${esc(ctx.reviewText(row))}</strong><small>${esc([f.reviewer, t.reviewEvery(reviewWindow(row))].filter(Boolean).join(' · '))}</small></div>`,
  ].join('');
  return `<section class="hc-head"><div class="hc-numbers"><span class="hc-meta ar-meta">${esc([f.owner, f.job].filter(Boolean).map(safeDisplay).join(' · '))}</span></div>
    <div class="ar-cards">${cards}</div>
    <div class="ar-access">${ctx.badge(base, 'access-level', f['access-level'])}<span>${esc(safeDisplay(f['access-scopes']))}</span></div></section>`;
}

function relatedHtml(ctx, row) {
  const { t, records } = ctx;
  if (row.baseKey !== 'agents') return '';
  const incidents = baseByKey('incidents');
  const changes = baseByKey('changes');
  const incidentRows = linkedFrom(records, 'incidents', 'agent', row.id).sort((a, b) => String(b.fields['opened-on'] || '').localeCompare(String(a.fields['opened-on'] || '')));
  const incidentList = incidentRows.length ? `<section class="detail-section"><h3>${esc(t.incidents)}</h3><ul class="related-list">${incidentRows.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(ctx.date(item.fields['opened-on']))} ${ctx.badge(incidents, 'severity', item.fields.severity)} ${ctx.badge(incidents, 'status', item.fields.status)}</span></li>`).join('')}</ul></section>` : '';
  const timeline = linkedFrom(records, 'changes', 'agent', row.id).sort((a, b) => String(b.fields['changed-on'] || '').localeCompare(String(a.fields['changed-on'] || '')));
  const history = timeline.length ? `<section class="detail-section"><h3>${esc(t.history)}</h3><ol class="timeline">${timeline.map((item) => `<li><div class="timeline-head"><a href="${ctx.peekUrl(item)}"><strong>${esc(ctx.title(item))}</strong></a>${ctx.badge(changes, 'kind', item.fields.kind)}<span class="muted">${esc(ctx.date(item.fields['changed-on']))} · ${esc(safeDisplay(item.fields['changed-by']))}</span>${isUnapproved(item) ? `<span class="ar-unapproved">${esc(t.notApproved)}</span>` : `<span class="muted">${esc(t.approvedBy(item.fields['approved-by']))}</span>`}</div><p>${esc(safeDisplay(item.fields.before))} → ${esc(safeDisplay(item.fields.after))}. ${esc(safeDisplay(item.fields.reason))}</p></li>`).join('')}</ol></section>` : '';
  return incidentList + history;
}
