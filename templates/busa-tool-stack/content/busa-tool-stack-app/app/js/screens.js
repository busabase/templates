// HTML for each screen, built from loaded records. Every function takes the
// render context `ctx` (locale, records, index, route helpers) and returns a
// string; app.js owns state, routing and events.
import { appConfig } from './config.js';
import { renderMarkdown, markdownText } from './markdown.js';
import {
  attentionItems, byCost, daysBetween, hasSettledDecision, idleCost, idleSeats, isIdle, isNoticeClosing, isOverBudget,
  isOverlapCandidate, isUnknownCharge, linkedFrom, noticeBy, overviewMetrics, relationIds, safeDisplay, toolOf,
} from './model.js';

export const esc = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const baseByKey = (key) => appConfig.bases.find((base) => base.key === key);
const fieldOf = (base, slug) => base.fields.find((item) => item.slug === slug);
const TONE_CLASS = { positive: 'positive', warning: 'warning', danger: 'danger', accent: 'active', neutral: '' };
const MONEY_FIELDS = new Set(['monthly-cost', 'monthly-budget', 'amount', 'saving-per-year', 'monthly-spend', 'idle-cost', 'savings-proposed']);

/** The owner of a row: the tool's own, or its tool's. */
export const ownerOf = (records, row) => toolOf(records, row)?.fields.owner || '';

export function createContext({ locale, messages, records, asOf, route, totals, tables }) {
  const t = messages[locale];
  const local = (value) => (value && typeof value === 'object' ? value[locale] || value.en : value);
  const index = new Map(records.map((row) => [row.id, row]));
  const title = (row) => safeDisplay(row.fields[baseByKey(row.baseKey).primary]);
  const peekUrl = (row) => (row.baseKey === 'tools' ? `#/tools/${encodeURIComponent(row.id)}` : `#/${row.baseKey}?peek=${encodeURIComponent(row.id)}`);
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
  // Seats used against paid, with a bar; usage-billed tools show cost against budget.
  const seatsCell = (row) => {
    const paid = Number(row.fields['seats-paid']) || 0;
    if (row.fields.billing === 'usage') {
      const budget = Number(row.fields['monthly-budget']) || 0;
      const cost = Number(row.fields['monthly-cost']) || 0;
      const over = isOverBudget(row);
      return `<span class="ts-seats"><span class="ts-bar${over ? ' over' : ''}"><span style="width:${budget ? Math.min(100, (cost / budget) * 100).toFixed(1) : 0}%"></span></span><span class="ts-seats-text${over ? ' over' : ''}">${esc(t.budgetOf(money(cost), money(budget)))}</span></span>`;
    }
    if (!paid) return '<span class="muted">-</span>';
    const used = Number(row.fields['seats-active']) || 0;
    const idle = isIdle(row);
    return `<span class="ts-seats"><span class="ts-bar${idle ? ' idle' : ''}"><span style="width:${Math.min(100, (used / paid) * 100).toFixed(1)}%"></span></span><span class="ts-seats-text${idle ? ' idle' : ''}">${esc(t.seatsOf(used, paid))}${idleSeats(row) ? ` · ${esc(t.idleCost(money(idleCost(row))))}` : ''}</span></span>`;
  };
  const renewalCell = (row) => {
    const by = noticeBy(row);
    if (!row.fields['renewal-date']) return `<span class="muted">${esc(row.fields.billing === 'usage' ? t.usageBased : '-')}</span>`;
    const closing = isNoticeClosing(records, row, asOf);
    const sub = by ? (by >= asOf ? t.noticeIn(daysBetween(asOf, by)) : t.noticeBy(date(by))) : t.noAutoRenew;
    return `<span class="ts-renewal"><span>${esc(date(row.fields['renewal-date']))}</span><span class="ts-notice${closing ? ' closing' : ''}">${esc(sub)}</span></span>`;
  };
  const cell = (row, slug) => {
    const base = baseByKey(row.baseKey);
    const declared = fieldOf(base, slug);
    const value = row.fields[slug];
    if (!declared) return '-';
    if (row.baseKey === 'charges' && slug === 'tool' && !relationIds(value).length) return `<span class="ts-unmatched">${esc(t.unmatched)}</span>`;
    if (declared.type === 'select') return badge(base, slug, value);
    if (declared.type === 'relation') return esc(relationText(value));
    if (declared.type === 'date') return esc(date(value));
    if (declared.type === 'url') return urlLink(value);
    if (declared.type === 'number' && MONEY_FIELDS.has(slug)) return esc(money(value));
    if (declared.type === 'number') return esc(value === '' || value == null ? '-' : number.format(Number(value)));
    if (declared.type === 'markdown') return esc(markdownText(value).slice(0, 140) || '-');
    return esc(safeDisplay(value));
  };
  return { locale, t, local, records, index, asOf, route, totals, tables, title, peekUrl, date, number, money, seatsCell, renewalCell, choiceText, badge, relationLinks, relationText, urlLink, cell };
}

const reasonTone = (reason) => ({ unknown: 'danger', notice: 'danger', 'over-budget': 'danger', idle: 'warning', overlap: 'warning', draft: 'active' })[reason] || '';

// ── Overview ───────────────────────────────────────────────────────────────
export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const metrics = overviewMetrics(records, asOf, ctx.tables);
  const tile = (label, value, detail = '', tone = '') => `<div class="${tone}"><span title="${esc(label)}">${esc(label)}</span><strong>${esc(value)}</strong>${detail ? `<small title="${esc(detail)}">${esc(detail)}</small>` : ''}</div>`;
  const band = [
    tile(t.spend, ctx.money(metrics.spend), t.spendDetail(ctx.money(metrics.spend * 12)), ''),
    tile(t.idle, ctx.money(metrics.idleCost), t.idleDetail(metrics.idleSeats), metrics.idleCost ? 'tile-warning' : ''),
    tile(t.notices, metrics.noticeClosing, t.noticesDetail(appConfig.noticeWindowDays), metrics.noticeClosing ? 'tile-danger' : ''),
    tile(t.savings, ctx.money(metrics.savings), t.savingsDetail, metrics.savings ? 'tile-positive' : ''),
  ].join('');

  const items = attentionItems(records, asOf);
  const why = (item) => {
    const row = item.record;
    if (item.reason === 'unknown') return `${ctx.money(row.fields.amount)} · ${safeDisplay(row.fields.card)} · ${ctx.date(row.fields['charged-on'])}`;
    if (item.reason === 'notice') return `${t.noticeIn(daysBetween(asOf, noticeBy(row)))} · ${t.seatsOf(row.fields['seats-active'] ?? '-', row.fields['seats-paid'] ?? '-')}`;
    if (item.reason === 'over-budget') return t.overBy(ctx.money(Number(row.fields['monthly-cost']) - Number(row.fields['monthly-budget'])));
    if (item.reason === 'idle') return `${t.seatsOf(row.fields['seats-active'], row.fields['seats-paid'])} · ${t.idleCost(ctx.money(idleCost(row)))}`;
    if (item.reason === 'overlap') return `${safeDisplay(row.fields['overlap-group'])} · ${ctx.money(row.fields['monthly-cost'])}`;
    return '';
  };
  const attention = items.length
    ? `<ul class="attention-list">${items.slice(0, 8).map((item) => `<li><a href="#/attention?peek=${encodeURIComponent(item.record.id)}"><span class="badge ${reasonTone(item.reason)}">${esc(t.reason[item.reason])}</span><span class="attention-title">${esc(ctx.title(item.record))}</span><span class="muted">${esc(why(item))}</span></a></li>`).join('')}</ul>${items.length > 8 ? `<a class="card-link" href="#/attention">${esc(t.seeAll(items.length))} →</a>` : ''}`
    : `<p class="muted">${esc(t.nothingWaiting)}</p>`;

  const feedRows = records.filter((row) => row.baseKey === 'charges').sort((a, b) => String(b.fields['charged-on'] || '').localeCompare(String(a.fields['charged-on'] || ''))).slice(0, 7);
  const charges = baseByKey('charges');
  const feed = feedRows.length
    ? `<ul class="feed-list">${feedRows.map((row) => `<li><a href="${ctx.peekUrl(row)}"><span class="feed-title">${esc(ctx.title(row))}</span><span class="feed-meta"><strong class="ts-amount">${esc(ctx.money(row.fields.amount))}</strong>${ctx.badge(charges, 'covers', row.fields.covers)}${toolOf(records, row) ? `<span>${esc(ctx.title(toolOf(records, row)))}</span>` : `<span class="ts-unmatched">${esc(t.unmatched)}</span>`}<span>${esc(ctx.date(row.fields['charged-on']))}</span></span></a></li>`).join('')}</ul><a class="card-link" href="#/charges">${esc(t.allCharges)} →</a>`
    : `<p class="muted">${esc(t.noCharges)}</p>`;

  const tools = records.filter((row) => row.baseKey === 'tools').sort(byCost);
  const base = baseByKey('tools');
  const row = (item) => `<tr><td class="cell-primary"><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span class="ar-job">${esc(safeDisplay(item.fields.plan))}</span></td><td class="col-status">${ctx.badge(base, 'category', item.fields.category)}</td><td>${esc(safeDisplay(item.fields.owner))}</td><td class="ts-seats-col">${ctx.seatsCell(item)}</td><td class="ws-col-num"><strong class="ts-amount">${esc(ctx.money(item.fields['monthly-cost']))}</strong></td><td class="ts-renewal-col">${ctx.renewalCell(item)}</td><td class="col-status">${ctx.badge(base, 'status', item.fields.status)}</td></tr>`;
  const table = tools.length
    ? `<table class="ws-table ts-tools"><thead><tr><th>${esc(t.tool)}</th><th class="col-status">${esc(t.category)}</th><th>${esc(t.owner)}</th><th class="ts-seats-col">${esc(t.seats)}</th><th class="ws-col-num">${esc(t.cost)}</th><th class="ts-renewal-col">${esc(t.renewal)}</th><th class="col-status">${esc(t.status)}</th></tr></thead><tbody>${tools.map(row).join('')}</tbody></table>`
    : `<div class="empty-state"><strong>${esc(t.empty)}</strong><span>${esc(t.askForTools)}</span></div>`;

  return { band, attention, attentionCount: items.length, feed, toolTable: table, metrics };
}

// ── Lists ──────────────────────────────────────────────────────────────────
// Which columns each table shows, chosen for what people scan for — not the
// declaration order. In the narrow split queue only the first two survive.
const COLUMNS = {
  tools: ['name', 'status', ':cost', ':seats', ':renewal', 'owner', 'category'],
  charges: ['title', 'amount', 'tool', 'charged-on', 'card'],
  decisions: ['title', 'status', 'action', 'saving-per-year', 'act-by', 'owner'],
  reviews: ['title', 'status', 'period-end', 'monthly-spend', 'headline'],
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
  const labels = { ':cost': t.cost, ':seats': t.seats, ':renewal': t.renewal };
  const label = (slug) => labels[slug] || ctx.local(fieldOf(base, slug).localizedName);
  const klass = (slug) => (slug === base.primary ? 'cell-primary'
    : slug === ':cost' || fieldOf(base, slug)?.type === 'number' ? 'ws-col-num'
      : slug === ':seats' ? 'ts-seats-col'
        : slug === ':renewal' ? 'ts-renewal-col'
          : slug === base.status || fieldOf(base, slug)?.type === 'select' ? 'col-status'
            : fieldOf(base, slug)?.type === 'date' ? 'ws-col-narrow' : '');
  const computed = (row, slug) => {
    if (slug === ':cost') return `<strong class="ts-amount">${esc(ctx.money(row.fields['monthly-cost']))}</strong>`;
    if (slug === ':seats') return ctx.seatsCell(row);
    if (slug === ':renewal') return ctx.renewalCell(row);
    return '';
  };
  const ordered = baseKey === 'tools' ? [...rows].sort(byCost) : rows;
  const head = columns.map((slug) => `<th class="${klass(slug)}">${esc(label(slug))}</th>`).join('');
  const body = ordered.map((row) => `<tr data-record="${esc(row.id)}"${row.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}>${columns.map((slug) => `<td class="${klass(slug)}">${slug.startsWith(':') ? computed(row, slug) : ctx.cell(row, slug)}</td>`).join('')}</tr>`).join('');
  return `<table class="ws-table table-${baseKey}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

// ── Detail ─────────────────────────────────────────────────────────────────
// Shown once in the tool's headline, not again as facts.
const HEADLINE_FIELDS = ['owner', 'monthly-cost', 'monthly-budget', 'seats-paid', 'seats-active', 'renewal-date', 'auto-renew', 'notice-days', 'plan'];

export function detailHtml(ctx, row, attentionReason) {
  const base = baseByKey(row.baseKey);
  const { t } = ctx;
  const long = (item) => ['longtext', 'markdown'].includes(item.type);
  const hidden = new Set([base.primary, base.status, ...(row.baseKey === 'tools' ? HEADLINE_FIELDS : [])]);
  const facts = base.fields.filter((item) => !hidden.has(item.slug) && !long(item));
  const value = (item) => {
    const raw = row.fields[item.slug];
    if (row.baseKey === 'charges' && item.slug === 'tool') return ctx.cell(row, 'tool');
    if (item.type === 'relation') return ctx.relationLinks(raw);
    if (item.type === 'select') return ctx.badge(base, item.slug, raw);
    if (item.type === 'url') return ctx.urlLink(raw);
    if (item.type === 'date') return esc(ctx.date(raw));
    if (item.type === 'number') return esc(ctx.cell(row, item.slug));
    return esc(safeDisplay(raw));
  };
  const hasValue = (item) => (row.baseKey === 'charges' && item.slug === 'tool') || (item.type === 'relation' ? relationIds(row.fields[item.slug]).length > 0 : row.fields[item.slug] != null && row.fields[item.slug] !== '');
  const factRows = facts.filter(hasValue)
    .map((item) => `<div class="field-row"><span>${esc(ctx.local(item.localizedName))}</span><strong>${value(item)}</strong></div>`).join('');
  const sections = base.fields.filter((item) => long(item) && row.fields[item.slug])
    .map((item) => `<section class="detail-section${item.slug === 'body' ? ' report-body' : ''}"><h3>${esc(ctx.local(item.localizedName))}</h3><div class="md">${renderMarkdown(row.fields[item.slug])}</div></section>`).join('');
  let reason = attentionReason;
  if (!reason && row.baseKey === 'charges') reason = isUnknownCharge(row, ctx.asOf) ? 'unknown' : '';
  if (!reason && row.baseKey === 'tools') reason = isNoticeClosing(ctx.records, row, ctx.asOf) ? 'notice' : isOverBudget(row) ? 'over-budget' : isIdle(row) ? 'idle' : isOverlapCandidate(ctx.records, row) ? 'overlap' : '';
  const why = reason ? `<p class="why"><span class="badge ${reasonTone(reason)}">${esc(t.reason[reason])}</span></p>` : '';
  const head = row.baseKey === 'tools' ? toolHeadline(ctx, row) : '';
  const order = row.baseKey === 'reviews' ? `${sections}<div class="detail-fields">${factRows}</div>` : `${head}${sections}<div class="detail-fields">${factRows}</div>`;
  return `<h2>${esc(ctx.title(row))}</h2>${why}<div class="detail-badge">${ctx.badge(base, base.status, row.fields[base.status])}</div>${order}${relatedHtml(ctx, row)}`;
}

/** Cost, seats and renewal side by side. */
function toolHeadline(ctx, row) {
  const { t, records } = ctx;
  const f = row.fields;
  const usage = f.billing === 'usage';
  const paid = Number(f['seats-paid']) || 0;
  const by = noticeBy(row);
  const cards = [
    `<div class="ar-card${isOverBudget(row) ? ' bad' : ''}"><span class="muted">${esc(t.cost)}</span><strong>${esc(ctx.money(f['monthly-cost']))}</strong><small>${esc(usage ? t.budgetOf(ctx.money(f['monthly-cost']), ctx.money(f['monthly-budget'])) : t.yearOf(ctx.money(Number(f['monthly-cost']) * 12)))}</small></div>`,
    usage
      ? `<div class="ar-card"><span class="muted">${esc(ctx.choiceText(baseByKey('tools'), 'billing', 'usage'))}</span><strong>${esc(ctx.money(f['monthly-budget']))}</strong><small>${esc(t.budgetOf(ctx.money(f['monthly-cost']), ctx.money(f['monthly-budget'])))}</small></div>`
      : `<div class="ar-card${isIdle(row) ? ' warn' : ''}"><span class="muted">${esc(t.seats)}</span><strong>${esc(paid ? t.seatsOf(f['seats-active'], paid) : '-')}</strong><small>${esc(paid ? `${t.perSeat(ctx.money(Number(f['monthly-cost']) / paid))} · ${t.idleCost(ctx.money(idleCost(row)))}` : '')}</small></div>`,
    `<div class="ar-card${isNoticeClosing(records, row, ctx.asOf) ? ' bad' : ''}"><span class="muted">${esc(t.renewal)}</span><strong>${esc(f['renewal-date'] ? ctx.date(f['renewal-date']) : '-')}</strong><small>${esc(by ? `${t.noticeBy(ctx.date(by))}${hasSettledDecision(records, row) ? ' ✓' : ''}` : t.noAutoRenew)}</small></div>`,
  ].join('');
  const meta = [f.owner, f.plan, ctx.choiceText(baseByKey('tools'), 'billing', f.billing)].filter(Boolean).map((item) => esc(safeDisplay(item))).join(' · ');
  return `<section class="hc-head"><div class="hc-numbers"><span class="hc-meta ar-meta">${meta}</span></div><div class="ar-cards">${cards}</div>${ctx.seatsCell(row)}</section>`;
}

function relatedHtml(ctx, row) {
  const { t, records } = ctx;
  if (row.baseKey !== 'tools') return '';
  const decisions = baseByKey('decisions');
  const charges = baseByKey('charges');
  const group = String(row.fields['overlap-group'] || '').trim().toLowerCase();
  const peers = group ? records.filter((item) => item.baseKey === 'tools' && item.id !== row.id && String(item.fields['overlap-group'] || '').trim().toLowerCase() === group) : [];
  const peerList = peers.length ? `<section class="detail-section"><h3>${esc(t.sameJob)}</h3><ul class="related-list">${peers.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(ctx.money(item.fields['monthly-cost']))} · ${esc(t.seatsOf(item.fields['seats-active'] ?? '-', item.fields['seats-paid'] ?? '-'))}</span></li>`).join('')}</ul></section>` : '';
  const decisionRows = linkedFrom(records, 'decisions', 'tool', row.id);
  const decisionList = decisionRows.length ? `<section class="detail-section"><h3>${esc(t.decisions)}</h3><ul class="related-list">${decisionRows.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(ctx.date(item.fields['act-by']))} ${ctx.badge(decisions, 'action', item.fields.action)} ${ctx.badge(decisions, 'status', item.fields.status)}</span></li>`).join('')}</ul></section>` : '';
  const chargeRows = linkedFrom(records, 'charges', 'tool', row.id).sort((a, b) => String(b.fields['charged-on'] || '').localeCompare(String(a.fields['charged-on'] || '')));
  const chargeList = chargeRows.length ? `<section class="detail-section"><h3>${esc(t.history)}</h3><ul class="related-list">${chargeRows.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(ctx.date(item.fields['charged-on']))} <strong class="ts-amount">${esc(ctx.money(item.fields.amount))}</strong> ${ctx.badge(charges, 'covers', item.fields.covers)}</span></li>`).join('')}</ul></section>` : '';
  return decisionList + peerList + chargeList;
}
