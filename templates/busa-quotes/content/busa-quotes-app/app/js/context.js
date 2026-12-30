// The render context and the parts every screen shares: formatting, badges,
// links, tables and the record detail. No state, no events; app.js owns those
// and screens.js says what is special about this app.
import { appConfig } from './config.js';
import { renderMarkdown, markdownText } from './markdown.js';
import { relationIds, safeDisplay } from './model.js';

export const esc = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const baseByKey = (key) => appConfig.bases.find((base) => base.key === key);
export const fieldOf = (base, slug) => base.fields.find((item) => item.slug === slug);
const TONE_CLASS = { positive: 'positive', warning: 'warning', danger: 'danger', accent: 'active', neutral: '' };
const MONEY = new Set(appConfig.ui.money || []);
const PERCENT = new Set(appConfig.ui.percent || []);

export function createContext({ locale, messages, records, asOf, route, totals }) {
  const t = messages[locale];
  const local = (value) => (value && typeof value === 'object' ? value[locale] || value.en : value);
  const index = new Map(records.map((row) => [row.id, row]));
  const title = (row) => safeDisplay(row.fields[baseByKey(row.baseKey).primary]);
  const asPage = (row) => appConfig.ui.detail_modes[row.baseKey] === 'page';
  const peekUrl = (row) => (asPage(row) ? `#/${row.baseKey}/${encodeURIComponent(row.id)}` : `#/${row.baseKey}?peek=${encodeURIComponent(row.id)}`);
  const dateFormat = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const longDate = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const date = (iso) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '-';
    const value = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
    return (iso.slice(0, 4) === asOf.slice(0, 4) ? dateFormat : longDate).format(value);
  };
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const moneyFormat = new Intl.NumberFormat(locale, { style: 'currency', currency: appConfig.currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
  const blank = (value) => value === '' || value == null || Number.isNaN(Number(value));
  const n = (value) => (blank(value) ? '-' : number.format(Number(value)));
  const money = (value) => (blank(value) ? '-' : moneyFormat.format(Number(value)));
  const pct = (share) => (share == null ? '-' : `${Math.round(share * 100)}%`);
  const choice = (base, slug, value) => fieldOf(base, slug)?.options.choices?.find((item) => item.id === value);
  const choiceText = (baseKey, slug, value) => local(choice(baseByKey(baseKey), slug, value)?.localizedName) || safeDisplay(value);
  const badge = (baseKey, slug, value) => (value ? `<span class="badge ${TONE_CLASS[choice(baseByKey(baseKey), slug, value)?.tone] || ''}">${esc(choiceText(baseKey, slug, value))}</span>` : '-');
  const relationLinks = (value) => relationIds(value).map((id) => (index.has(id) ? `<a class="rel-link" href="${peekUrl(index.get(id))}">${esc(title(index.get(id)))}</a>` : `<span class="muted">${esc(t.notLoaded)}</span>`)).join(', ') || '-';
  const relationText = (value) => relationIds(value).map((id) => (index.has(id) ? title(index.get(id)) : t.notLoaded)).join(', ') || '-';
  const cell = (row, slug) => {
    const declared = fieldOf(baseByKey(row.baseKey), slug);
    const value = row.fields[slug];
    if (!declared) return '-';
    if (declared.type === 'select') return badge(row.baseKey, slug, value);
    if (declared.type === 'relation') return esc(relationText(value));
    if (declared.type === 'date') return esc(date(value));
    if (declared.type === 'number') return esc(MONEY.has(slug) ? money(value) : PERCENT.has(slug) ? (blank(value) ? '-' : `${Number(value).toFixed(1)}%`) : n(value));
    if (declared.type === 'markdown') return esc(markdownText(value).slice(0, 140) || '-');
    return esc(safeDisplay(value));
  };
  return { locale, t, local, records, index, asOf, route, totals, title, peekUrl, date, n, money, pct, choiceText, badge, relationLinks, relationText, cell };
}

export const tile = (label, value, detail = '', tone = '') => `<div class="${tone}"><span title="${esc(label)}">${esc(label)}</span><strong>${esc(value)}</strong>${detail ? `<small title="${esc(detail)}">${esc(detail)}</small>` : ''}</div>`;
export const reasonBadge = (ctx, tones, reason) => `<span class="badge ${tones[reason] || ''}">${esc(ctx.t.reason[reason])}</span>`;

/** The first few things to look at, each with the one fact that put it there. */
export function attentionList(ctx, items, tones, why, { limit = 6, titleOf = ctx.title } = {}) {
  if (!items.length) return `<p class="muted">${esc(ctx.t.nothingWaiting)}</p>`;
  const rows = items.slice(0, limit).map((item) => `<li><a href="#/attention?peek=${encodeURIComponent(item.record.id)}">${reasonBadge(ctx, tones, item.reason)}<span class="attention-title">${esc(titleOf(item.record))}</span><span class="muted">${esc(why(item))}</span></a></li>`).join('');
  return `<ul class="attention-list">${rows}</ul>${items.length > limit ? `<a class="card-link" href="#/attention">${esc(ctx.t.seeAll(items.length))} →</a>` : ''}`;
}

/** The attention queue as a table. */
export function attentionTable(ctx, items, tones, ownerOf, titleOf = ctx.title) {
  const { t } = ctx;
  const body = items.map((item) => `<tr data-record="${esc(item.record.id)}"${item.record.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}><td class="cell-primary">${esc(titleOf(item.record))}</td><td class="col-status">${reasonBadge(ctx, tones, item.reason)}</td><td>${esc(ctx.local(baseByKey(item.record.baseKey).localizedName))}</td><td>${esc(ownerOf(ctx.records, item.record) || '-')}</td></tr>`).join('');
  return `<table class="ws-table"><thead><tr><th>${esc(t.item)}</th><th class="col-status">${esc(t.whyHere)}</th><th>${esc(t.table)}</th><th>${esc(t.owner)}</th></tr></thead><tbody>${body}</tbody></table>`;
}

/**
 * A table of one Base. `columns` are field slugs, or `:name` for a computed
 * column given in `computed` as { label, html, klass }.
 */
export function recordTable(ctx, baseKey, rows, columns, computed = {}) {
  const base = baseByKey(baseKey);
  const klass = (slug) => {
    if (slug.startsWith(':')) return computed[slug].klass || '';
    if (slug === base.primary) return 'cell-primary';
    const type = fieldOf(base, slug).type;
    return type === 'number' ? 'ws-col-num' : type === 'select' ? 'col-status' : type === 'date' ? 'ws-col-narrow' : '';
  };
  const label = (slug) => (slug.startsWith(':') ? computed[slug].label : ctx.local(fieldOf(base, slug).localizedName));
  const head = columns.map((slug) => `<th class="${klass(slug)}">${esc(label(slug))}</th>`).join('');
  const body = rows.map((row) => `<tr data-record="${esc(row.id)}"${row.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}>${columns.map((slug) => `<td class="${klass(slug)}">${slug.startsWith(':') ? computed[slug].html(row) : ctx.cell(row, slug)}</td>`).join('')}</tr>`).join('');
  return `<table class="ws-table table-${baseKey}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

/** One record: a headline the app supplies, long text, then the remaining facts. */
export function recordDetail(ctx, row, { why = '', head = '', hide = [], after = '', statusAsFact = false } = {}) {
  const base = baseByKey(row.baseKey);
  const long = (item) => ['longtext', 'markdown'].includes(item.type);
  const hidden = new Set([base.primary, ...(statusAsFact ? [] : [base.status]), ...hide]);
  const filled = (item) => (item.type === 'relation' ? relationIds(row.fields[item.slug]).length > 0 : row.fields[item.slug] != null && row.fields[item.slug] !== '');
  const facts = base.fields.filter((item) => !hidden.has(item.slug) && !long(item) && filled(item))
    .map((item) => `<div class="field-row"><span>${esc(ctx.local(item.localizedName))}</span><strong>${item.type === 'relation' ? ctx.relationLinks(row.fields[item.slug]) : ctx.cell(row, item.slug)}</strong></div>`).join('');
  const texts = base.fields.filter((item) => long(item) && !hidden.has(item.slug) && row.fields[item.slug])
    .map((item) => `<section class="detail-section${item.type === 'markdown' ? ' report-body' : ''}"><h3>${esc(ctx.local(item.localizedName))}</h3><div class="md">${renderMarkdown(row.fields[item.slug])}</div></section>`).join('');
  return `<h2>${esc(ctx.title(row))}</h2>${why ? `<p class="why">${why}</p>` : ''}${statusAsFact ? '' : `<div class="detail-badge">${ctx.badge(row.baseKey, base.status, row.fields[base.status])}</div>`}${head}${texts}<div class="detail-fields">${facts}</div>${after}`;
}

export const relatedList = (title, rows) => (rows.length ? `<section class="detail-section"><h3>${esc(title)}</h3><ul class="related-list">${rows.join('')}</ul></section>` : '');
