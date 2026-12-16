// HTML for each screen, built from loaded records. Every function takes the
// render context `ctx` (locale, records, index, route helpers) and returns a
// string; app.js owns state, routing and events.
import { appConfig } from './config.js';
import { renderMarkdown, markdownText } from './markdown.js';
import {
  attentionItems, byRevenue, daysBetween, expectedTier, isDormant, isLatePayout, isStuck, linkedFrom, overviewMetrics,
  partnerOf, relationIds, safeDisplay, tierChange,
} from './model.js';

export const esc = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const baseByKey = (key) => appConfig.bases.find((base) => base.key === key);
const fieldOf = (base, slug) => base.fields.find((item) => item.slug === slug);
const TONE_CLASS = { positive: 'positive', warning: 'warning', danger: 'danger', accent: 'active', neutral: '' };
const MONEY_FIELDS = new Set(['revenue-90d', 'commission-owed', 'deal-value', 'commission', 'amount', 'pipeline']);
const PERCENT_FIELDS = new Set(['commission-rate']);

/** The partner manager of a row: the partner's own, or its partner's. */
export const ownerOf = (records, row) => partnerOf(records, row)?.fields.manager || '';

export function createContext({ locale, messages, records, asOf, route, totals, tables }) {
  const t = messages[locale];
  const local = (value) => (value && typeof value === 'object' ? value[locale] || value.en : value);
  const index = new Map(records.map((row) => [row.id, row]));
  const title = (row) => safeDisplay(row.fields[baseByKey(row.baseKey).primary]);
  const peekUrl = (row) => (row.baseKey === 'partners' ? `#/partners/${encodeURIComponent(row.id)}` : `#/${row.baseKey}?peek=${encodeURIComponent(row.id)}`);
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
  const partnerBase = baseByKey('partners');
  // The tier, with the tier the revenue earns when it differs.
  const tierCell = (row) => {
    const change = tierChange(row);
    const due = change ? `<span class="pp-due ${change}">${esc(t.tierDue(choiceText(partnerBase, 'tier', expectedTier(Number(row.fields['revenue-90d']) || 0))))}</span>` : '';
    return `<span class="pp-tier">${badge(partnerBase, 'tier', row.fields.tier)}${due}</span>`;
  };
  const lastText = (row) => (row.fields['last-referral'] ? `${date(row.fields['last-referral'])} · ${t.ago(daysBetween(row.fields['last-referral'], asOf))}` : t.never);
  const lastCell = (row) => `<span class="pp-last${isDormant(row, asOf) ? ' dormant' : ''}">${esc(lastText(row))}</span>`;
  const owedCell = (row) => {
    const late = linkedFrom(records, 'referrals', 'partner', row.id).some((item) => isLatePayout(item, asOf));
    const value = Number(row.fields['commission-owed']) || 0;
    return value ? `<span class="pp-owed${late ? ' late' : ''}">${esc(money(value))}</span>` : '<span class="muted">-</span>';
  };
  const cell = (row, slug) => {
    const base = baseByKey(row.baseKey);
    const declared = fieldOf(base, slug);
    const value = row.fields[slug];
    if (!declared) return '-';
    if (declared.type === 'select') return badge(base, slug, value);
    if (declared.type === 'relation') return esc(relationText(value));
    if (declared.type === 'date') return esc(date(value));
    if (declared.type === 'url') return urlLink(value);
    if (declared.type === 'number' && MONEY_FIELDS.has(slug)) return esc(money(value));
    if (declared.type === 'number' && PERCENT_FIELDS.has(slug)) return esc(value == null || value === '' ? '-' : `${number.format(Number(value))}%`);
    if (declared.type === 'number') return esc(value === '' || value == null ? '-' : number.format(Number(value)));
    if (declared.type === 'markdown') return esc(markdownText(value).slice(0, 140) || '-');
    return esc(safeDisplay(value));
  };
  return { locale, t, local, records, index, asOf, route, totals, tables, title, peekUrl, date, number, money, tierCell, lastText, lastCell, owedCell, choiceText, badge, relationLinks, relationText, urlLink, cell };
}

const reasonTone = (reason) => ({ 'late-payout': 'danger', 'tier-up': 'positive', 'tier-down': 'warning', dormant: 'warning', stuck: 'warning', draft: 'active' })[reason] || '';

// ── Overview ───────────────────────────────────────────────────────────────
export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const metrics = overviewMetrics(records, asOf, ctx.tables);
  const tile = (label, value, detail = '', tone = '') => `<div class="${tone}"><span title="${esc(label)}">${esc(label)}</span><strong>${esc(value)}</strong>${detail ? `<small title="${esc(detail)}">${esc(detail)}</small>` : ''}</div>`;
  const band = [
    tile(t.revenue, ctx.money(metrics.revenue), t.revenueDetail(appConfig.revenueWindowDays), 'tile-positive'),
    tile(t.pipeline, ctx.money(metrics.pipeline), t.pipelineDetail(metrics.openReferrals), ''),
    tile(t.owed, ctx.money(metrics.owed), t.owedDetail(metrics.late), metrics.late ? 'tile-danger' : ''),
    tile(t.activeTile, metrics.active, t.activeDetail(metrics.dormant), metrics.dormant ? 'tile-warning' : ''),
  ].join('');

  const items = attentionItems(records, asOf);
  const partnerBase = baseByKey('partners');
  const why = (item) => {
    const row = item.record;
    if (item.reason === 'late-payout') return `${partnerOf(records, row) ? ctx.title(partnerOf(records, row)) : ''} · ${ctx.money(row.fields.commission)} · ${t.closedAgo(daysBetween(row.fields['closed-on'], asOf))}`;
    if (item.reason === 'tier-up' || item.reason === 'tier-down') return `${ctx.money(row.fields['revenue-90d'])} · ${ctx.choiceText(partnerBase, 'tier', row.fields.tier)} → ${ctx.choiceText(partnerBase, 'tier', expectedTier(Number(row.fields['revenue-90d']) || 0))}`;
    if (item.reason === 'dormant') return ctx.lastText(row);
    if (item.reason === 'stuck') return t.joinedAgo(daysBetween(row.fields['joined-on'], asOf));
    return '';
  };
  const attention = items.length
    ? `<ul class="attention-list">${items.slice(0, 8).map((item) => `<li><a href="#/attention?peek=${encodeURIComponent(item.record.id)}"><span class="badge ${reasonTone(item.reason)}">${esc(t.reason[item.reason])}</span><span class="attention-title">${esc(ctx.title(item.record))}</span><span class="muted">${esc(why(item))}</span></a></li>`).join('')}</ul>${items.length > 8 ? `<a class="card-link" href="#/attention">${esc(t.seeAll(items.length))} →</a>` : ''}`
    : `<p class="muted">${esc(t.nothingWaiting)}</p>`;

  const feedRows = records.filter((row) => row.baseKey === 'referrals').sort((a, b) => String(b.fields['referred-on'] || '').localeCompare(String(a.fields['referred-on'] || ''))).slice(0, 7);
  const referrals = baseByKey('referrals');
  const feed = feedRows.length
    ? `<ul class="feed-list">${feedRows.map((row) => `<li><a href="${ctx.peekUrl(row)}"><span class="feed-title">${esc(ctx.title(row))}</span><span class="feed-meta">${ctx.badge(referrals, 'stage', row.fields.stage)}<strong class="ts-amount">${esc(ctx.money(row.fields['deal-value']))}</strong><span>${esc(partnerOf(records, row) ? ctx.title(partnerOf(records, row)) : '-')}</span><span>${esc(ctx.date(row.fields['referred-on']))}</span></span></a></li>`).join('')}</ul><a class="card-link" href="#/referrals">${esc(t.allReferrals)} →</a>`
    : `<p class="muted">${esc(t.noReferrals)}</p>`;

  const partners = records.filter((row) => row.baseKey === 'partners').sort(byRevenue);
  const row = (item) => `<tr><td class="cell-primary"><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span class="ar-job">${esc(ctx.choiceText(partnerBase, 'type', item.fields.type))} · ${esc(t.rateOf(item.fields['commission-rate']))}</span></td><td class="pp-tier-col">${ctx.tierCell(item)}</td><td>${esc(safeDisplay(item.fields.manager))}</td><td class="ws-col-num"><strong class="ts-amount">${esc(ctx.money(item.fields['revenue-90d']))}</strong></td><td class="ws-col-num">${ctx.owedCell(item)}</td><td class="hc-start">${ctx.lastCell(item)}</td><td class="col-status">${ctx.badge(partnerBase, 'status', item.fields.status)}</td></tr>`;
  const table = partners.length
    ? `<table class="ws-table pp-partners"><thead><tr><th>${esc(t.partner)}</th><th class="pp-tier-col">${esc(t.tier)}</th><th>${esc(t.manager)}</th><th class="ws-col-num">${esc(t.revenueCol)}</th><th class="ws-col-num">${esc(t.owedCol)}</th><th>${esc(t.lastCol)}</th><th class="col-status">${esc(t.status)}</th></tr></thead><tbody>${partners.map(row).join('')}</tbody></table>`
    : `<div class="empty-state"><strong>${esc(t.empty)}</strong><span>${esc(t.askForPartners)}</span></div>`;

  return { band, attention, attentionCount: items.length, feed, partnerTable: table, metrics };
}

// ── Lists ──────────────────────────────────────────────────────────────────
// Which columns each table shows, chosen for what people scan for — not the
// declaration order. In the narrow split queue only the first two survive.
const COLUMNS = {
  partners: ['name', 'status', ':tier', ':revenue', ':owed', ':last', 'manager'],
  referrals: ['title', 'stage', 'deal-value', 'partner', 'commission', 'commission-status'],
  payouts: ['title', 'status', 'amount', 'partner', 'paid-on'],
  reviews: ['title', 'status', 'period-end', 'revenue-90d', 'headline'],
};

export function tableHtml(ctx, baseKey, rows) {
  const { t } = ctx;
  if (baseKey === 'attention') {
    const head = `<th>${esc(t.item)}</th><th class="col-status">${esc(t.whyHere)}</th><th>${esc(t.table)}</th><th>${esc(t.manager)}</th>`;
    const body = rows.map((item) => `<tr data-record="${esc(item.record.id)}"${item.record.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}><td class="cell-primary">${esc(ctx.title(item.record))}</td><td class="col-status"><span class="badge ${reasonTone(item.reason)}">${esc(t.reason[item.reason])}</span></td><td>${esc(ctx.local(baseByKey(item.record.baseKey).localizedName))}</td><td>${esc(ownerOf(ctx.records, item.record) || '-')}</td></tr>`).join('');
    return `<table class="ws-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }
  const base = baseByKey(baseKey);
  const columns = COLUMNS[baseKey];
  const labels = { ':tier': t.tier, ':revenue': t.revenueCol, ':owed': t.owedCol, ':last': t.lastCol };
  const label = (slug) => labels[slug] || ctx.local(fieldOf(base, slug).localizedName);
  const klass = (slug) => (slug === base.primary ? 'cell-primary'
    : slug === ':revenue' || slug === ':owed' || fieldOf(base, slug)?.type === 'number' ? 'ws-col-num'
      : slug === ':last' ? 'hc-start'
        : slug === ':tier' ? 'pp-tier-col'
          : slug === base.status || fieldOf(base, slug)?.type === 'select' ? 'col-status'
            : fieldOf(base, slug)?.type === 'date' ? 'ws-col-narrow' : '');
  const computed = (row, slug) => {
    if (slug === ':tier') return ctx.tierCell(row);
    if (slug === ':revenue') return `<strong class="ts-amount">${esc(ctx.money(row.fields['revenue-90d']))}</strong>`;
    if (slug === ':owed') return ctx.owedCell(row);
    if (slug === ':last') return ctx.lastCell(row);
    return '';
  };
  const ordered = baseKey === 'partners' ? [...rows].sort(byRevenue) : rows;
  const head = columns.map((slug) => `<th class="${klass(slug)}">${esc(label(slug))}</th>`).join('');
  const body = ordered.map((row) => `<tr data-record="${esc(row.id)}"${row.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}>${columns.map((slug) => `<td class="${klass(slug)}">${slug.startsWith(':') ? computed(row, slug) : ctx.cell(row, slug)}</td>`).join('')}</tr>`).join('');
  return `<table class="ws-table table-${baseKey}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

// ── Detail ─────────────────────────────────────────────────────────────────
// Shown once in the partner's headline, not again as facts.
const HEADLINE_FIELDS = ['tier', 'manager', 'commission-rate', 'revenue-90d', 'commission-owed', 'last-referral', 'type'];

export function detailHtml(ctx, row, attentionReason) {
  const base = baseByKey(row.baseKey);
  const { t } = ctx;
  const long = (item) => ['longtext', 'markdown'].includes(item.type);
  const hidden = new Set([base.primary, base.status, ...(row.baseKey === 'partners' ? HEADLINE_FIELDS : [])]);
  const facts = base.fields.filter((item) => !hidden.has(item.slug) && !long(item));
  const value = (item) => {
    const raw = row.fields[item.slug];
    if (item.type === 'relation') return ctx.relationLinks(raw);
    if (item.type === 'select') return ctx.badge(base, item.slug, raw);
    if (item.type === 'url') return ctx.urlLink(raw);
    if (item.type === 'date') return esc(ctx.date(raw));
    if (item.type === 'number') return esc(ctx.cell(row, item.slug));
    return esc(safeDisplay(raw));
  };
  const hasValue = (item) => (item.type === 'relation' ? relationIds(row.fields[item.slug]).length > 0 : row.fields[item.slug] != null && row.fields[item.slug] !== '');
  const factRows = facts.filter(hasValue)
    .map((item) => `<div class="field-row"><span>${esc(ctx.local(item.localizedName))}</span><strong>${value(item)}</strong></div>`).join('');
  const sections = base.fields.filter((item) => long(item) && row.fields[item.slug])
    .map((item) => `<section class="detail-section${item.slug === 'body' ? ' report-body' : ''}"><h3>${esc(ctx.local(item.localizedName))}</h3><div class="md">${renderMarkdown(row.fields[item.slug])}</div></section>`).join('');
  let reason = attentionReason;
  if (!reason && row.baseKey === 'referrals') reason = isLatePayout(row, ctx.asOf) ? 'late-payout' : '';
  if (!reason && row.baseKey === 'partners') {
    const change = tierChange(row);
    reason = isDormant(row, ctx.asOf) ? 'dormant' : change === 'up' ? 'tier-up' : change === 'down' ? 'tier-down' : isStuck(row, ctx.asOf) ? 'stuck' : '';
  }
  const why = reason ? `<p class="why"><span class="badge ${reasonTone(reason)}">${esc(t.reason[reason])}</span></p>` : '';
  const head = row.baseKey === 'partners' ? partnerHeadline(ctx, row) : '';
  const order = row.baseKey === 'reviews' ? `${sections}<div class="detail-fields">${factRows}</div>` : `${head}${sections}<div class="detail-fields">${factRows}</div>`;
  return `<h2>${esc(ctx.title(row))}</h2>${why}<div class="detail-badge">${ctx.badge(base, base.status, row.fields[base.status])}</div>${order}${relatedHtml(ctx, row)}`;
}

/** Revenue and tier, commission owed, last referral. */
function partnerHeadline(ctx, row) {
  const { t, records } = ctx;
  const f = row.fields;
  const base = baseByKey('partners');
  const change = tierChange(row);
  const late = linkedFrom(records, 'referrals', 'partner', row.id).filter((item) => isLatePayout(item, ctx.asOf));
  const cards = [
    `<div class="ar-card${change === 'up' ? ' win' : change === 'down' ? ' warn' : ''}"><span class="muted">${esc(t.revenueCol)}</span><strong>${esc(ctx.money(f['revenue-90d']))}</strong><small>${ctx.tierCell(row)}</small></div>`,
    `<div class="ar-card${late.length ? ' bad' : ''}"><span class="muted">${esc(t.owed)}</span><strong>${esc(ctx.money(f['commission-owed']))}</strong><small>${esc(late.length ? t.owedDetail(late.length) : t.rateOf(f['commission-rate']))}</small></div>`,
    `<div class="ar-card${isDormant(row, ctx.asOf) ? ' warn' : ''}"><span class="muted">${esc(t.lastCol)}</span><strong>${esc(f['last-referral'] ? ctx.date(f['last-referral']) : '-')}</strong><small>${esc(ctx.lastText(row))}</small></div>`,
  ].join('');
  const meta = [ctx.choiceText(base, 'type', f.type), f.manager, t.rateOf(f['commission-rate'])].filter(Boolean).map((item) => esc(safeDisplay(item))).join(' · ');
  return `<section class="hc-head"><div class="hc-numbers"><span class="hc-meta ar-meta">${meta}</span></div><div class="ar-cards">${cards}</div></section>`;
}

function relatedHtml(ctx, row) {
  const { t, records } = ctx;
  if (row.baseKey !== 'partners') return '';
  const referrals = baseByKey('referrals');
  const payouts = baseByKey('payouts');
  const refRows = linkedFrom(records, 'referrals', 'partner', row.id).sort((a, b) => String(b.fields['referred-on'] || '').localeCompare(String(a.fields['referred-on'] || '')));
  const refList = refRows.length ? `<section class="detail-section"><h3>${esc(t.history)}</h3><ul class="related-list">${refRows.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(ctx.date(item.fields['referred-on']))} <strong class="ts-amount">${esc(ctx.money(item.fields['deal-value']))}</strong> ${ctx.badge(referrals, 'stage', item.fields.stage)}${item.fields['commission-status'] ? ` ${ctx.badge(referrals, 'commission-status', item.fields['commission-status'])}` : ''}</span></li>`).join('')}</ul></section>` : '';
  const payRows = linkedFrom(records, 'payouts', 'partner', row.id).sort((a, b) => String(b.fields['period-end'] || '').localeCompare(String(a.fields['period-end'] || '')));
  const payList = payRows.length ? `<section class="detail-section"><h3>${esc(t.payouts)}</h3><ul class="related-list">${payRows.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span><strong class="ts-amount">${esc(ctx.money(item.fields.amount))}</strong> ${ctx.badge(payouts, 'status', item.fields.status)}</span></li>`).join('')}</ul></section>` : '';
  return refList + payList;
}
