// HTML for each screen, built from loaded records. Every function takes the
// render context `ctx` (locale, records, index, route helpers) and returns a
// string; app.js owns state, routing and events.
import { appConfig } from './config.js';
import { renderMarkdown, markdownText } from './markdown.js';
import {
  attentionItems, byConcern, daysBetween, daysOverdue, isOwnerless, isStale, isWaiting, isWrongReport, linkedFrom,
  overviewMetrics, pageOf, questionsFor, recentQuestions, relationIds, reviewDue, safeDisplay,
} from './model.js';

export const esc = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const baseByKey = (key) => appConfig.bases.find((base) => base.key === key);
const fieldOf = (base, slug) => base.fields.find((item) => item.slug === slug);
const TONE_CLASS = { positive: 'positive', warning: 'warning', danger: 'danger', accent: 'active', neutral: '' };
const PERCENT_FIELDS = new Set(['answer-rate']);

/** The owner of a row: the page's own, or its page's. */
export const ownerOf = (records, row) => pageOf(records, row)?.fields.owner || '';

export function createContext({ locale, messages, records, asOf, route, totals }) {
  const t = messages[locale];
  const local = (value) => (value && typeof value === 'object' ? value[locale] || value.en : value);
  const index = new Map(records.map((row) => [row.id, row]));
  const title = (row) => safeDisplay(row.fields[baseByKey(row.baseKey).primary]);
  const peekUrl = (row) => (row.baseKey === 'pages' ? `#/pages/${encodeURIComponent(row.id)}` : `#/${row.baseKey}?peek=${encodeURIComponent(row.id)}`);
  const dateFormat = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const longDate = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const date = (iso) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '-';
    const value = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
    return (iso.slice(0, 4) === asOf.slice(0, 4) ? dateFormat : longDate).format(value);
  };
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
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
  const reviewText = (row) => {
    if (!row.fields['last-reviewed']) return t.neverReviewed;
    return `${date(row.fields['last-reviewed'])} · ${t.reviewedAgo(daysBetween(row.fields['last-reviewed'], asOf))}`;
  };
  const reviewCell = (row) => `<span class="wk-review${isStale(row, asOf) ? ' overdue' : ''}">${esc(reviewText(row))}</span>`;
  const dueText = (row) => {
    if (!reviewDue(row)) return t.neverReviewed;
    return isStale(row, asOf) ? t.overdueBy(daysOverdue(row, asOf)) : t.dueIn(date(reviewDue(row)));
  };
  const ownerCell = (row) => (row.fields.owner ? esc(safeDisplay(row.fields.owner)) : `<span class="wk-noowner">${esc(t.noOwner)}</span>`);
  const askedCell = (row) => {
    const count = questionsFor(records, row, asOf);
    return count ? `<span class="wk-asked">${esc(number.format(count))}</span>` : '<span class="muted">0</span>';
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
    if (declared.type === 'number' && PERCENT_FIELDS.has(slug)) return esc(value === '' || value == null ? '-' : `${number.format(Number(value))}%`);
    if (declared.type === 'number') return esc(value === '' || value == null ? '-' : number.format(Number(value)));
    if (declared.type === 'markdown') return esc(markdownText(value).slice(0, 140) || '-');
    return esc(safeDisplay(value));
  };
  return { locale, t, local, records, index, asOf, route, totals, title, peekUrl, date, number, reviewText, reviewCell, dueText, ownerCell, askedCell, choiceText, badge, relationLinks, relationText, urlLink, cell };
}

const reasonTone = (reason) => ({ wrong: 'danger', 'no-owner': 'danger', stale: 'warning', waiting: 'warning', draft: 'active' })[reason] || '';

// ── Overview ───────────────────────────────────────────────────────────────
export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const metrics = overviewMetrics(records, asOf);
  const tile = (label, value, detail = '', tone = '') => `<div class="${tone}"><span title="${esc(label)}">${esc(label)}</span><strong>${esc(value)}</strong>${detail ? `<small title="${esc(detail)}">${esc(detail)}</small>` : ''}</div>`;
  const band = [
    tile(t.published, metrics.published, t.publishedDetail(metrics.drafts), ''),
    tile(t.staleTile, metrics.stale, t.staleDetail(metrics.ownerless), metrics.stale ? 'tile-warning' : 'tile-positive'),
    tile(t.answerRate, metrics.answerRate == null ? '-' : `${metrics.answerRate}%`, t.answerDetail(metrics.answered, metrics.questions), ''),
    tile(t.requestsTile, metrics.openRequests, t.requestsDetail(metrics.wrong), metrics.wrong ? 'tile-danger' : ''),
  ].join('');

  const items = attentionItems(records, asOf);
  const why = (item) => {
    const row = item.record;
    if (item.reason === 'wrong' || item.reason === 'waiting') return `${pageOf(records, row) ? `${ctx.title(pageOf(records, row))} · ` : ''}${t.raisedAgo(daysBetween(row.fields['raised-on'], asOf))}`;
    if (item.reason === 'stale') return `${safeDisplay(row.fields.owner)} · ${t.askedTimes(questionsFor(records, row, asOf))}`;
    if (item.reason === 'no-owner') return ctx.reviewText(row);
    return '';
  };
  const attention = items.length
    ? `<ul class="attention-list">${items.slice(0, 8).map((item) => `<li><a href="#/attention?peek=${encodeURIComponent(item.record.id)}"><span class="badge ${reasonTone(item.reason)}">${esc(t.reason[item.reason])}</span><span class="attention-title">${esc(ctx.title(item.record))}</span><span class="muted">${esc(why(item))}</span></a></li>`).join('')}</ul>${items.length > 8 ? `<a class="card-link" href="#/attention">${esc(t.seeAll(items.length))} →</a>` : ''}`
    : `<p class="muted">${esc(t.nothingWaiting)}</p>`;

  const feedRows = records.filter((row) => row.baseKey === 'questions').sort((a, b) => String(b.fields['asked-on'] || '').localeCompare(String(a.fields['asked-on'] || ''))).slice(0, 7);
  const questions = baseByKey('questions');
  const feed = feedRows.length
    ? `<ul class="feed-list">${feedRows.map((row) => `<li><a href="${ctx.peekUrl(row)}"><span class="feed-title">${esc(ctx.title(row))}</span><span class="feed-meta">${ctx.badge(questions, 'outcome', row.fields.outcome)}<span>${esc(pageOf(records, row) ? ctx.title(pageOf(records, row)) : '—')}</span><span>${esc(ctx.date(row.fields['asked-on']))}</span></span></a></li>`).join('')}</ul><a class="card-link" href="#/questions">${esc(t.allQuestions)} →</a>`
    : `<p class="muted">${esc(t.noQuestions)}</p>`;

  const pages = records.filter((row) => row.baseKey === 'pages').sort(byConcern(records, asOf));
  const base = baseByKey('pages');
  const row = (item) => `<tr><td class="cell-primary"><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span class="ar-job">${esc(safeDisplay(item.fields.summary))}</span></td><td class="col-status">${ctx.badge(base, 'space', item.fields.space)}</td><td class="col-status">${ctx.badge(base, 'kind', item.fields.kind)}</td><td>${ctx.ownerCell(item)}</td><td class="hc-start">${ctx.reviewCell(item)}</td><td class="ws-col-num">${ctx.askedCell(item)}</td><td class="col-status">${ctx.badge(base, 'status', item.fields.status)}</td></tr>`;
  const table = pages.length
    ? `<table class="ws-table wk-pages"><thead><tr><th>${esc(t.page)}</th><th class="col-status">${esc(t.space)}</th><th class="col-status">${esc(t.kind)}</th><th>${esc(t.owner)}</th><th>${esc(t.reviewed)}</th><th class="ws-col-num">${esc(t.asked)}</th><th class="col-status">${esc(t.status)}</th></tr></thead><tbody>${pages.map(row).join('')}</tbody></table>`
    : `<div class="empty-state"><strong>${esc(t.empty)}</strong><span>${esc(t.askForPages)}</span></div>`;

  return { band, attention, attentionCount: items.length, feed, pageTable: table, metrics };
}

// ── Lists ──────────────────────────────────────────────────────────────────
// Which columns each table shows, chosen for what people scan for — not the
// declaration order. In the narrow split queue only the first two survive.
const COLUMNS = {
  pages: ['title', 'status', ':reviewed', ':owner', 'space', 'kind', ':asked'],
  questions: ['title', 'outcome', 'page', 'team', 'asked-on'],
  requests: ['title', 'kind', 'status', 'page', 'raised-on'],
  reviews: ['title', 'status', 'period-end', 'answer-rate', 'headline'],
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
  const labels = { ':reviewed': t.reviewed, ':owner': t.owner, ':asked': t.asked };
  const label = (slug) => labels[slug] || ctx.local(fieldOf(base, slug).localizedName);
  const klass = (slug) => (slug === base.primary ? 'cell-primary'
    : slug === ':asked' || fieldOf(base, slug)?.type === 'number' ? 'ws-col-num'
      : slug === ':reviewed' ? 'hc-start'
        : slug === base.status || fieldOf(base, slug)?.type === 'select' ? 'col-status'
          : fieldOf(base, slug)?.type === 'date' ? 'ws-col-narrow' : '');
  const computed = (row, slug) => {
    if (slug === ':reviewed') return ctx.reviewCell(row);
    if (slug === ':owner') return ctx.ownerCell(row);
    if (slug === ':asked') return ctx.askedCell(row);
    return '';
  };
  const ordered = baseKey === 'pages' ? [...rows].sort(byConcern(ctx.records, ctx.asOf)) : rows;
  const head = columns.map((slug) => `<th class="${klass(slug)}">${esc(label(slug))}</th>`).join('');
  const body = ordered.map((row) => `<tr data-record="${esc(row.id)}"${row.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}>${columns.map((slug) => `<td class="${klass(slug)}">${slug.startsWith(':') ? computed(row, slug) : ctx.cell(row, slug)}</td>`).join('')}</tr>`).join('');
  return `<table class="ws-table table-${baseKey}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

// ── Detail ─────────────────────────────────────────────────────────────────
// A page reads like a document: its body first, the facts after.
const HEADLINE_FIELDS = ['owner', 'last-reviewed', 'reviewed-by', 'review-every-days', 'summary', 'body'];

export function detailHtml(ctx, row, attentionReason) {
  const base = baseByKey(row.baseKey);
  const { t } = ctx;
  const long = (item) => ['longtext', 'markdown'].includes(item.type);
  const hidden = new Set([base.primary, base.status, ...(row.baseKey === 'pages' ? HEADLINE_FIELDS : [])]);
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
  const sections = base.fields.filter((item) => long(item) && row.fields[item.slug] && !hidden.has(item.slug))
    .map((item) => `<section class="detail-section${item.slug === 'body' ? ' report-body' : ''}"><h3>${esc(ctx.local(item.localizedName))}</h3><div class="md">${renderMarkdown(row.fields[item.slug])}</div></section>`).join('');
  let reason = attentionReason;
  if (!reason && row.baseKey === 'requests') reason = isWrongReport(row) ? 'wrong' : isWaiting(row, ctx.asOf) ? 'waiting' : '';
  if (!reason && row.baseKey === 'pages') reason = linkedFrom(ctx.records, 'requests', 'page', row.id).some(isWrongReport) ? 'wrong' : isOwnerless(row) ? 'no-owner' : isStale(row, ctx.asOf) ? 'stale' : '';
  const why = reason ? `<p class="why"><span class="badge ${reasonTone(reason)}">${esc(t.reason[reason])}</span></p>` : '';
  if (row.baseKey === 'pages') return `<h2>${esc(ctx.title(row))}</h2>${why}${pageDocument(ctx, row)}${relatedHtml(ctx, row)}<div class="detail-fields">${factRows}</div>`;
  const order = row.baseKey === 'reviews' ? `${sections}<div class="detail-fields">${factRows}</div>` : `${sections}<div class="detail-fields">${factRows}</div>`;
  return `<h2>${esc(ctx.title(row))}</h2>${why}<div class="detail-badge">${ctx.badge(base, base.status, row.fields[base.status])}</div>${order}`;
}

/** The page as a document: who owns it and when it is next due, then the text. */
function pageDocument(ctx, row) {
  const { t } = ctx;
  const f = row.fields;
  const base = baseByKey('pages');
  const meta = `<div class="wk-meta">${ctx.badge(base, 'status', f.status)}${ctx.badge(base, 'space', f.space)}${ctx.badge(base, 'kind', f.kind)}<span>${ctx.ownerCell(row)}</span><span class="${isStale(row, ctx.asOf) ? 'wk-overdue' : ''}">${esc(ctx.dueText(row))}</span><span class="muted">${esc(t.askedTimes(questionsFor(ctx.records, row, ctx.asOf)))}</span></div>`;
  const summary = f.summary ? `<p class="wk-summary">${esc(safeDisplay(f.summary))}</p>` : '';
  return `${meta}${summary}<article class="wk-doc md">${renderMarkdown(f.body || '')}</article>`;
}

function relatedHtml(ctx, row) {
  const { t, records, asOf } = ctx;
  const requests = baseByKey('requests');
  const questions = baseByKey('questions');
  const requestRows = linkedFrom(records, 'requests', 'page', row.id).sort((a, b) => String(b.fields['raised-on'] || '').localeCompare(String(a.fields['raised-on'] || '')));
  const requestList = requestRows.length ? `<section class="detail-section"><h3>${esc(t.requests)}</h3><ul class="related-list">${requestRows.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(ctx.date(item.fields['raised-on']))} ${ctx.badge(requests, 'kind', item.fields.kind)} ${ctx.badge(requests, 'status', item.fields.status)}</span></li>`).join('')}</ul></section>` : '';
  const asked = recentQuestions(records, asOf).filter((item) => relationIds(item.fields.page).includes(row.id)).sort((a, b) => String(b.fields['asked-on'] || '').localeCompare(String(a.fields['asked-on'] || '')));
  const askedList = asked.length ? `<section class="detail-section"><h3>${esc(t.answeredHere)}</h3><ul class="related-list">${asked.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(ctx.date(item.fields['asked-on']))} ${ctx.badge(questions, 'outcome', item.fields.outcome)}</span></li>`).join('')}</ul></section>` : '';
  return requestList + askedList;
}
