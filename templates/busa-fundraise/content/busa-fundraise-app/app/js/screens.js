// HTML for each screen, built from loaded records. Every function takes the
// render context `ctx` (locale, records, index, route helpers) and returns a
// string; app.js owns state, routing and events.
import { appConfig } from './config.js';
import { renderMarkdown, markdownText } from './markdown.js';
import {
  STAGES, attentionItems, byPipeline, daysBetween, daysSinceContact, goneQuiet, investorOf, isLateRequest, linkedFrom,
  nextStepOverdue, overviewMetrics, relationIds, safeDisplay, stageCounts, stageIndex,
} from './model.js';

export const esc = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const baseByKey = (key) => appConfig.bases.find((base) => base.key === key);
const fieldOf = (base, slug) => base.fields.find((item) => item.slug === slug);
const TONE_CLASS = { positive: 'positive', warning: 'warning', danger: 'danger', accent: 'active', neutral: '' };
const PERCENT_FIELDS = new Set(['mrr-growth-pct']);
const MONEY_FIELDS = new Set(['check-size', 'committed-amount', 'mrr', 'net-burn', 'cash', 'round-target', 'committed-total', 'late-stage-total']);

/** The founder who owns a row: the investor's own, or its investor's. */
export const ownerOf = (records, row) => investorOf(records, row)?.fields.owner || '';

export function createContext({ locale, messages, records, asOf, route, totals, tables }) {
  const t = messages[locale];
  const local = (value) => (value && typeof value === 'object' ? value[locale] || value.en : value);
  const index = new Map(records.map((row) => [row.id, row]));
  const title = (row) => safeDisplay(row.fields[baseByKey(row.baseKey).primary]);
  const peekUrl = (row) => (row.baseKey === 'investors' ? `#/investors/${encodeURIComponent(row.id)}` : `#/${row.baseKey}?peek=${encodeURIComponent(row.id)}`);
  const dateFormat = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const longDate = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const date = (iso) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '-';
    const value = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
    return (iso.slice(0, 4) === asOf.slice(0, 4) ? dateFormat : longDate).format(value);
  };
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const moneyFull = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
  const moneyShort = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: 2 });
  const money = (value, compact = false) => (value === '' || value == null || Number.isNaN(Number(value)) ? '-' : (compact ? moneyShort : moneyFull).format(Number(value)));
  const choice = (base, slug, value) => fieldOf(base, slug)?.options.choices?.find((item) => item.id === value);
  const choiceText = (base, slug, value) => local(choice(base, slug, value)?.localizedName) || safeDisplay(value);
  const badge = (base, slug, value) => (value ? `<span class="badge ${TONE_CLASS[choice(base, slug, value)?.tone] || ''}">${esc(choiceText(base, slug, value))}</span>` : '-');
  const stageBadge = (value) => badge(baseByKey('investors'), 'stage', value);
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
  // "Nov 27 · 3 days ago"; an active investor gone quiet is marked.
  const contactText = (row) => {
    const since = daysSinceContact(row, asOf);
    if (since == null) return t.neverContacted;
    return `${date(row.fields['last-contact'])} · ${t.contactAgo(since)}`;
  };
  const contactCell = (row) => `<span class="fr-contact${goneQuiet(row, asOf, appConfig.quietWindowDays) ? ' overdue' : ''}">${esc(contactText(row))}</span>`;
  // "due Dec 2", or "4 days overdue" in red.
  const dueText = (row) => {
    const due = row.fields['next-step-due'];
    if (!due) return '';
    return nextStepOverdue(row, asOf) ? t.overdueBy(daysBetween(due, asOf)) : t.dueOn(date(due));
  };
  const nextCell = (row) => {
    const step = row.fields['next-step'];
    if (!step) return '<span class="muted">-</span>';
    return `<span class="fr-next"><span class="fr-next-step">${esc(safeDisplay(step))}</span><span class="fr-due${nextStepOverdue(row, asOf) ? ' overdue' : ''}">${esc(dueText(row))}</span></span>`;
  };
  // The check: committed amount once committed, otherwise the expected check.
  const checkCell = (row) => {
    const committed = row.fields.stage === 'committed';
    const value = committed ? row.fields['committed-amount'] : row.fields['check-size'];
    if (value == null || value === '') return '-';
    return `<span class="hc-gmv${committed ? ' up' : row.fields.stage === 'passed' ? ' muted' : ''}">${esc(money(value, true))}</span>`;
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
    if (declared.type === 'number' && MONEY_FIELDS.has(slug)) return esc(money(value));
    if (declared.type === 'number') return esc(value === '' || value == null ? '-' : number.format(Number(value)));
    if (declared.type === 'markdown') return esc(markdownText(value).slice(0, 140) || '-');
    return esc(safeDisplay(value));
  };
  return { locale, t, local, records, index, asOf, route, totals, tables, title, peekUrl, date, number, money, contactText, contactCell, dueText, nextCell, checkCell, choiceText, badge, stageBadge, relationLinks, relationText, urlLink, cell };
}

const reasonTone = (reason) => ({ overdue: 'danger', quiet: 'warning', 'late-request': 'danger', draft: 'active' })[reason] || '';

// ── Overview ───────────────────────────────────────────────────────────────
export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const windowDays = appConfig.quietWindowDays;
  const metrics = overviewMetrics(records, asOf, windowDays, ctx.tables);
  const tile = (label, value, detail = '', tone = '') => `<div class="${tone}"><span title="${esc(label)}">${esc(label)}</span><strong>${esc(value)}</strong>${detail ? `<small>${esc(detail)}</small>` : ''}</div>`;
  const band = [
    tile(t.committed, ctx.money(metrics.committed, true), metrics.target ? t.ofTarget(ctx.money(metrics.target, true)) : t.committedFrom(metrics.committedCount), 'tile-positive'),
    tile(t.late, ctx.money(metrics.late, true), t.lateDetail(metrics.lateCount), ''),
    tile(t.active, metrics.active, t.ofTotal(metrics.active, metrics.total), ''),
    tile(t.followUps, metrics.followUps, t.followUpsDetail(metrics.overdue, metrics.quiet), metrics.overdue ? 'tile-danger' : metrics.quiet ? 'tile-warning' : ''),
  ].join('');

  const items = attentionItems(records, asOf, windowDays);
  const why = (item) => {
    if (item.reason === 'overdue') return ctx.dueText(item.record);
    if (item.reason === 'quiet') return ctx.contactText(item.record);
    if (item.reason === 'late-request') return `${investorOf(records, item.record) ? ctx.title(investorOf(records, item.record)) : ''} · ${t.overdueBy(daysBetween(item.record.fields['due-date'], asOf))}`;
    return ownerOf(records, item.record);
  };
  const attention = items.length
    ? `<ul class="attention-list">${items.slice(0, 6).map((item) => `<li><a href="#/attention?peek=${encodeURIComponent(item.record.id)}"><span class="badge ${reasonTone(item.reason)}">${esc(t.reason[item.reason])}</span><span class="attention-title">${esc(ctx.title(item.record))}</span><span class="muted">${esc(why(item))}</span></a></li>`).join('')}</ul>${items.length > 6 ? `<a class="card-link" href="#/attention">${esc(t.seeAll(items.length))} →</a>` : ''}`
    : `<p class="muted">${esc(t.nothingWaiting)}</p>`;

  const feedRows = records.filter((row) => row.baseKey === 'touchpoints').sort((a, b) => String(b.fields['occurred-on'] || '').localeCompare(String(a.fields['occurred-on'] || ''))).slice(0, 7);
  const touchpoints = baseByKey('touchpoints');
  const feed = feedRows.length
    ? `<ul class="feed-list">${feedRows.map((row) => `<li><a href="${ctx.peekUrl(row)}"><span class="feed-title">${esc(investorOf(records, row) ? `${ctx.title(investorOf(records, row))} — ` : '')}${esc(ctx.title(row))}</span><span class="feed-meta">${ctx.badge(touchpoints, 'kind', row.fields.kind)}${row.fields['moved-to'] ? `<span class="fr-moved">→ ${esc(ctx.choiceText(touchpoints, 'moved-to', row.fields['moved-to']))}</span>` : ''}<span>${esc(safeDisplay(row.fields['written-by']))}</span><span>${esc(ctx.date(row.fields['occurred-on']))}</span></span></a></li>`).join('')}</ul><a class="card-link" href="#/touchpoints">${esc(t.allTouchpoints)} →</a>`
    : `<p class="muted">${esc(t.noTouchpoints)}</p>`;

  const investors = records.filter((row) => row.baseKey === 'investors').sort(byPipeline);
  const strip = investors.length
    ? `<div class="fr-strip" aria-label="${esc(t.stageStrip)}">${stageCounts(records, ctx.tables).filter((entry) => entry.count).map((entry) => `<a class="fr-stage ${esc(entry.stage)}" href="#/investors?status=${encodeURIComponent(entry.stage)}"><span>${esc(ctx.choiceText(baseByKey('investors'), 'stage', entry.stage))}</span><strong>${entry.count}</strong><small>${esc(ctx.money(entry.amount, true))}</small></a>`).join('')}</div>`
    : '';
  const investorRow = (row) => `<tr><td class="cell-primary"><a href="${ctx.peekUrl(row)}">${esc(ctx.title(row))}</a></td><td class="col-status">${ctx.stageBadge(row.fields.stage)}</td><td>${esc(safeDisplay(row.fields.partner))}</td><td>${esc(safeDisplay(row.fields.owner))}</td><td class="hc-start">${ctx.contactCell(row)}</td><td class="fr-next-col">${ctx.nextCell(row)}</td><td class="ws-col-num">${ctx.checkCell(row)}</td></tr>`;
  const investorTable = investors.length
    ? `${strip}<table class="ws-table fr-investors"><thead><tr><th>${esc(t.investor)}</th><th class="col-status">${esc(t.stage)}</th><th>${esc(t.partner)}</th><th>${esc(t.founder)}</th><th>${esc(t.lastContact)}</th><th class="fr-next-col">${esc(t.nextStep)}</th><th class="ws-col-num">${esc(t.check)}</th></tr></thead><tbody>${investors.map(investorRow).join('')}</tbody></table>`
    : `<div class="empty-state"><strong>${esc(t.empty)}</strong><span>${esc(t.askForInvestors)}</span></div>`;

  return { band, attention, attentionCount: items.length, feed, investorTable, metrics };
}

// ── Lists ──────────────────────────────────────────────────────────────────
// Which columns each table shows, chosen for what people scan for — not the
// declaration order. In the narrow split queue only the first two survive.
const COLUMNS = {
  investors: ['name', 'stage', ':next', ':contact', 'partner', 'owner', ':check'],
  touchpoints: ['title', 'investor', 'kind', 'moved-to', 'written-by', 'occurred-on'],
  requests: ['title', 'status', 'investor', 'owner', 'due-date'],
  updates: ['title', 'status', 'period-end', 'mrr', 'headline'],
};

export function tableHtml(ctx, baseKey, rows) {
  const { t } = ctx;
  if (baseKey === 'attention') {
    const head = `<th>${esc(t.item)}</th><th class="col-status">${esc(t.whyHere)}</th><th>${esc(t.table)}</th><th>${esc(t.founder)}</th>`;
    const body = rows.map((item) => `<tr data-record="${esc(item.record.id)}"${item.record.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}><td class="cell-primary">${esc(ctx.title(item.record))}</td><td class="col-status"><span class="badge ${reasonTone(item.reason)}">${esc(t.reason[item.reason])}</span></td><td>${esc(ctx.local(baseByKey(item.record.baseKey).localizedName))}</td><td>${esc(ownerOf(ctx.records, item.record) || '-')}</td></tr>`).join('');
    return `<table class="ws-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }
  const base = baseByKey(baseKey);
  const columns = COLUMNS[baseKey];
  const labels = { ':next': t.nextStep, ':contact': t.lastContact, ':check': t.check };
  const label = (slug) => labels[slug] || ctx.local(fieldOf(base, slug).localizedName);
  const klass = (slug) => (slug === base.primary ? 'cell-primary'
    : slug === ':check' || slug === 'mrr' ? 'ws-col-num'
      : slug === ':contact' ? 'hc-start'
        : slug === ':next' ? 'fr-next-col'
          : slug === base.status || fieldOf(base, slug)?.type === 'select' ? 'col-status'
            : fieldOf(base, slug)?.type === 'date' ? 'ws-col-narrow' : '');
  const computed = (row, slug) => {
    if (slug === ':next') return ctx.nextCell(row);
    if (slug === ':contact') return ctx.contactCell(row);
    if (slug === ':check') return ctx.checkCell(row);
    return '';
  };
  const ordered = baseKey === 'investors' ? [...rows].sort(byPipeline) : rows;
  const head = columns.map((slug) => `<th class="${klass(slug)}">${esc(label(slug))}</th>`).join('');
  const body = ordered.map((row) => `<tr data-record="${esc(row.id)}"${row.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}>${columns.map((slug) => `<td class="${klass(slug)}">${slug.startsWith(':') ? computed(row, slug) : ctx.cell(row, slug)}</td>`).join('')}</tr>`).join('');
  return `<table class="ws-table table-${baseKey}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

// ── Detail ─────────────────────────────────────────────────────────────────
// Shown once in the investor's headline, not again as facts.
const HEADLINE_FIELDS = ['partner', 'owner', 'check-size', 'committed-amount', 'next-step', 'next-step-due', 'last-contact', 'open-requests'];

export function detailHtml(ctx, row, attentionReason) {
  const base = baseByKey(row.baseKey);
  const { t } = ctx;
  const long = (item) => ['longtext', 'markdown'].includes(item.type);
  const hidden = new Set([base.primary, base.status, ...(row.baseKey === 'investors' ? HEADLINE_FIELDS : [])]);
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
  reason ||= row.baseKey === 'requests' && isLateRequest(row, ctx.asOf) ? 'late-request' : '';
  reason ||= row.baseKey === 'investors' && nextStepOverdue(row, ctx.asOf) ? 'overdue' : '';
  reason ||= row.baseKey === 'investors' && goneQuiet(row, ctx.asOf, appConfig.quietWindowDays) ? 'quiet' : '';
  const why = reason ? `<p class="why"><span class="badge ${reasonTone(reason)}">${esc(t.reason[reason])}</span></p>` : '';
  const head = row.baseKey === 'investors' ? investorHeadline(ctx, row) : '';
  const order = row.baseKey === 'updates' ? `${sections}<div class="detail-fields">${factRows}</div>` : `${head}${sections}<div class="detail-fields">${factRows}</div>`;
  return `<h2>${esc(ctx.title(row))}</h2>${why}<div class="detail-badge">${ctx.badge(base, base.status, row.fields[base.status])}</div>${order}${relatedHtml(ctx, row)}`;
}

/** The check, who is on each side, the path through the stages, and the next step. */
function investorHeadline(ctx, row) {
  const { t } = ctx;
  const f = row.fields;
  const committed = f.stage === 'committed';
  const amount = committed ? f['committed-amount'] : f['check-size'];
  const meta = [f.partner ? `${t.partner}: ${f.partner}` : '', f.owner ? `${t.founder}: ${f.owner}` : '', ctx.contactText(row)].filter(Boolean).map((item) => esc(safeDisplay(item))).join(' · ');
  const current = stageIndex(f.stage);
  const passed = f.stage === 'passed';
  const steps = STAGES.map((stage, position) => {
    const state = passed ? 'off' : position < current ? 'done' : position === current ? 'now' : 'todo';
    return `<li class="${state}"><span>${esc(ctx.choiceText(baseByKey('investors'), 'stage', stage))}</span></li>`;
  }).join('');
  const next = f['next-step']
    ? `<div class="fr-nextbox${nextStepOverdue(row, ctx.asOf) ? ' overdue' : ''}"><span class="muted">${esc(t.nextStep)}</span><strong>${esc(safeDisplay(f['next-step']))}</strong><span>${esc(ctx.dueText(row))}</span></div>`
    : `<div class="fr-nextbox"><span class="muted">${esc(t.noNextStep)}</span></div>`;
  return `<section class="hc-head"><div class="hc-numbers"><strong>${esc(ctx.money(amount, true))}</strong><span class="muted">${esc(committed ? t.committed : t.check)}</span><span class="hc-meta">${meta}</span></div>
    <ol class="fr-path${passed ? ' passed' : ''}" aria-label="${esc(t.path)}">${steps}</ol>${next}</section>`;
}

function relatedHtml(ctx, row) {
  const { t, records } = ctx;
  if (row.baseKey !== 'investors') return '';
  const requests = baseByKey('requests');
  const touchpoints = baseByKey('touchpoints');
  const timeline = linkedFrom(records, 'touchpoints', 'investor', row.id).sort((a, b) => String(b.fields['occurred-on'] || '').localeCompare(String(a.fields['occurred-on'] || '')));
  const history = timeline.length ? `<section class="detail-section"><h3>${esc(t.history)}</h3><ol class="timeline">${timeline.map((item) => `<li><div class="timeline-head"><a href="${ctx.peekUrl(item)}"><strong>${esc(ctx.title(item))}</strong></a>${ctx.badge(touchpoints, 'kind', item.fields.kind)}${item.fields['moved-to'] ? `<span class="fr-moved">→ ${esc(ctx.choiceText(touchpoints, 'moved-to', item.fields['moved-to']))}</span>` : ''}<span class="muted">${esc(ctx.date(item.fields['occurred-on']))} · ${esc(safeDisplay(item.fields['written-by']))}</span></div><p>${esc(safeDisplay(item.fields.notes))}</p></li>`).join('')}</ol></section>` : '';
  const requestRows = linkedFrom(records, 'requests', 'investor', row.id);
  const requestList = requestRows.length ? `<section class="detail-section"><h3>${esc(t.requests)}</h3><ul class="related-list">${requestRows.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(safeDisplay(item.fields.owner))} · ${esc(ctx.date(item.fields['due-date']))} ${ctx.badge(requests, 'status', item.fields.status)}</span></li>`).join('')}</ul></section>` : '';
  return requestList + history;
}
