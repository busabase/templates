// What this app shows, built from loaded records. Formatting, tables and the
// detail layout come from context.js; the rules come from model.js.
import {
  attentionList, attentionTable, esc, reasonBadge, recordDetail, recordTable, relatedList,
} from './context.js';
import { renderMarkdown } from './markdown.js';
import {
  BUCKETS, attentionItems, chasesOf, customerOf, daysLate, invoicesOf, isBrokenPromise, isDisputed, lateCustomers, latestReview,
  openAmount, overviewMetrics, safeDisplay, standing, suggestStop, isBadDebtWatch,
} from './model.js';

export { baseByKey, createContext, esc } from './context.js';

const TONES = { baddebt: 'danger', broken: 'danger', stop: 'warning', limit: 'warning', disputed: '' };

/** Who answers for a row: the salesperson of the customer it belongs to. */
export const ownerOf = (records, row) => {
  if (row.baseKey === 'customers') return row.fields.salesperson || '';
  if (row.baseKey === 'invoices' || row.baseKey === 'chases') return customerOf(records, row)?.fields.salesperson || '';
  return '';
};

const LATE = BUCKETS.slice(1);

/** One bar for one customer: what it owes, split by how late. */
function ageBar(info, { withCurrent = false } = {}) {
  const keys = withCurrent ? BUCKETS : LATE;
  const total = keys.reduce((sum, key) => sum + info.buckets[key], 0) || 1;
  return `<span class="rv-bar" aria-hidden="true">${keys.filter((key) => info.buckets[key]).map((key) => `<i class="${key}" style="width:${((info.buckets[key] / total) * 100).toFixed(1)}%"></i>`).join('')}</span>`;
}

/** The customer's latest promise, and whether the day has passed. */
function promiseLine(ctx, info) {
  const { t } = ctx;
  const row = info.promise;
  if (!row) return `<span class="rv-promise none">${esc(t.noPromise)}</span>`;
  const on = row.fields['promised-on'], amount = ctx.money(row.fields['promised-amount']);
  if (on < ctx.asOf && row.fields.kept !== 'kept') return `<span class="rv-promise broken">${esc(t.promiseBroken(ctx.date(on), amount))}</span>`;
  if (on < ctx.asOf) return `<span class="rv-promise">${esc(t.promiseKept(ctx.date(on), amount))}</span>`;
  return `<span class="rv-promise">${esc(t.promiseOpen(ctx.date(on), amount))}</span>`;
}

export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const m = overviewMetrics(records, asOf);
  const band = BUCKETS.map((key) => `<div class="rv-tile ${key}"><i></i><span>${esc(t.bucket[key])}</span><strong>${esc(ctx.money(m.buckets[key].money))}</strong><small>${esc(t.invoiceCount(m.buckets[key].count))}</small></div>`).join('');

  const late = lateCustomers(records, asOf);
  const legend = `<p class="rv-legend">${LATE.map((key) => `<span style="--c: var(--age-${key})">${esc(t.bucket[key])}</span>`).join('')}</p>`;
  const main = late.length
    ? `${legend}<ul class="rv-late">${late.map(({ record, info }) => `<li><a href="${ctx.peekUrl(record)}"><span class="rv-who"><strong>${esc(ctx.title(record))}</strong><span>${esc(safeDisplay(record.fields.salesperson))}</span>${record.fields['credit-status'] === 'stop' ? ctx.badge('customers', 'credit-status', 'stop') : ''}</span><span class="rv-bar-cell">${ageBar(info)}<span class="rv-bar-days">${esc(t.oldestLate(info.oldest))}</span></span><strong class="rv-money">${esc(ctx.money(info.overdue))}<small>${esc(t.ofOwed(ctx.money(info.owed)))}</small></strong>${promiseLine(ctx, info)}</a></li>`).join('')}</ul>`
    : `<div class="empty-state"><strong>${esc(t.nobodyLate)}</strong><span>${esc(t.askFirst)}</span></div>`;

  const why = (item) => {
    const row = item.record;
    if (item.reason === 'broken') return t.brokenWhy(ctx.date(row.fields['promised-on']), ctx.money(openAmount(row)));
    if (item.reason === 'disputed') return ctx.money(openAmount(row));
    const info = standing(records, row, asOf);
    if (item.reason === 'baddebt') return info.oldest > 90 ? t.lateWhy(ctx.money(info.overdue), info.oldest) : t.twiceWhy(ctx.money(info.overdue), info.broken);
    if (item.reason === 'stop') return info.overLimit ? t.limitWhy(ctx.money(info.owed), ctx.money(row.fields['credit-limit'])) : t.lateWhy(ctx.money(info.overdue), info.oldest);
    return t.limitWhy(ctx.money(info.owed), ctx.money(row.fields['credit-limit']));
  };
  const items = attentionItems(records, asOf);
  const left = items.length ? attentionList(ctx, items, TONES, why, { limit: 7 }) : `<p class="muted">${esc(t.nothingWaiting)}</p>`;
  const review = latestReview(records);
  const right = review ? `<div class="rv-brief md">${renderMarkdown(review.fields.body || '')}</div><a class="card-link" href="${ctx.peekUrl(review)}">${esc(t.openReview)} →</a>` : `<p class="muted">${esc(t.empty)}</p>`;

  return {
    context: t.heroContext(ctx.date(asOf), m.customers, m.invoices), band, main, left, right, mainTitle: t.mainTitle, leftTitle: t.attention, rightTitle: review ? t.reviewTitle(ctx.title(review)) : t.reviewTitle(''),
    summary: t.hero(ctx.money(m.owed), ctx.money(m.overdue), ctx.money(m.over90)),
  };
}

const COLUMNS = {
  customers: ['name', 'salesperson', 'owed', 'overdue', 'oldest-days', 'credit-limit', 'credit-status'],
  invoices: ['title', ':open', 'due-on', ':late', 'status', 'promised-on'],
  chases: ['title', 'status', 'by', 'promised-on', 'kept'],
  reviews: ['title', 'status', 'owed', 'overdue', 'collected'],
};
export function tableHtml(ctx, baseKey, rows) {
  const { t, asOf, records } = ctx;
  if (baseKey === 'attention') return attentionTable(ctx, rows, TONES, ownerOf);
  const sorted = baseKey === 'customers' ? [...rows].sort((a, b) => (Number(b.fields.overdue) || 0) - (Number(a.fields.overdue) || 0) || (Number(b.fields.owed) || 0) - (Number(a.fields.owed) || 0)) : rows;
  return recordTable(ctx, baseKey, sorted, COLUMNS[baseKey], {
    ':open': { label: t.openLabel, klass: 'ws-col-num', html: (row) => esc(ctx.money(openAmount(row))) },
    ':late': { label: t.lateLabel, klass: 'ws-col-num', html: (row) => { const days = daysLate(row, asOf); return days ? `<span class="${days > 60 ? 'rv-bad' : ''}">${esc(t.days(days))}</span>` : '-'; } },
  });
}

export function detailHtml(ctx, row, attentionReason) {
  const { t, records, asOf } = ctx;
  if (row.baseKey === 'customers') {
    const info = standing(records, row, asOf);
    const reason = attentionReason || (isBadDebtWatch(info) ? 'baddebt' : suggestStop(row, info) ? 'stop' : info.overLimit ? 'limit' : '');
    const head = `<section class="hc-head"><div class="rv-big"><strong class="${info.overdue ? 'rv-bad' : ''}">${esc(ctx.money(info.overdue))}</strong><span>${esc(t.pastTermsOf(ctx.money(info.owed), ctx.money(row.fields['credit-limit'])))}</span></div>${ageBar(info, { withCurrent: true })}<p>${promiseLine(ctx, info)}</p></section>`;
    const bills = invoicesOf(records, row).filter((item) => openAmount(item) > 0).sort((a, b) => String(a.fields['due-on']).localeCompare(String(b.fields['due-on'])))
      .map((item) => { const days = daysLate(item, asOf); return `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span><strong>${esc(ctx.money(openAmount(item)))}</strong> · <span class="${days > 60 ? 'rv-bad' : ''}">${esc(days ? t.daysLate(days) : t.dueOn(ctx.date(item.fields['due-on'])))}</span></span></li>`; });
    const contacts = chasesOf(records, row).map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(safeDisplay(item.fields['next-step'] || item.fields.said || ''))}</span></li>`);
    return recordDetail(ctx, row, { why: reason ? reasonBadge(ctx, TONES, reason) : '', head, hide: ['owed', 'overdue', 'oldest-days'], statusAsFact: true, after: `<div class="rv-two"><div>${relatedList(t.openInvoices, bills)}</div><div>${relatedList(t.chasesTitle, contacts)}</div></div>` });
  }
  if (row.baseKey === 'invoices') {
    const reason = attentionReason || (isBrokenPromise(row, asOf) ? 'broken' : isDisputed(row) ? 'disputed' : '');
    const days = daysLate(row, asOf);
    const head = `<section class="hc-head"><div class="rv-big"><strong class="${days > 60 ? 'rv-bad' : ''}">${esc(ctx.money(openAmount(row)))}</strong><span>${esc(days ? t.daysLate(days) : openAmount(row) ? t.dueOn(ctx.date(row.fields['due-on'])) : t.nothingOpen)}</span></div></section>`;
    const contacts = linked(records, row).map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(safeDisplay(item.fields.said || item.fields['next-step'] || ''))}</span></li>`);
    return recordDetail(ctx, row, { why: reason ? reasonBadge(ctx, TONES, reason) : '', head, after: relatedList(t.chasesTitle, contacts) });
  }
  if (row.baseKey === 'chases' && row.fields.message) {
    return recordDetail(ctx, row, { head: `<section class="hc-head"><p class="rv-message">${esc(row.fields.message)}</p></section>`, hide: ['message'] });
  }
  return recordDetail(ctx, row);
}
const linked = (records, invoice) => records.filter((item) => item.baseKey === 'chases' && [].concat(item.fields.invoice || []).includes(invoice.id)).sort((a, b) => String(b.fields.on || '').localeCompare(String(a.fields.on || '')));
