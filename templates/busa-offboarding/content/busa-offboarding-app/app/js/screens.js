// What this app shows, built from loaded records. Formatting, tables and the
// detail layout come from context.js; the rules come from model.js.
import {
  attentionList, attentionTable, esc, reasonBadge, recordDetail, recordTable, relatedList,
} from './context.js';
import { renderMarkdown } from './markdown.js';
import {
  attentionItems, byLastDay, checksOf, daysLeft, hasLeft, isActive, isDone, isOpenAfterLeaving, isOverdue, isUnconfirmed, itemReason, itemsOf,
  latestReview, leaverOf, overviewMetrics, progressOf, safeDisplay,
} from './model.js';

export { baseByKey, createContext, esc } from './context.js';

const TONES = { access: 'danger', problem: 'danger', customer: 'warning', returned: 'warning', overdue: 'warning', unconfirmed: '' };
const KIND_ORDER = ['customer', 'work', 'access', 'files', 'equipment', 'money'];

/** Who answers for a row: the leaver's manager; for a check, who made it. */
export const ownerOf = (records, row) => {
  if (row.baseKey === 'leavers') return row.fields.manager || '';
  if (row.baseKey === 'items') return leaverOf(records, row)?.fields.manager || '';
  if (row.baseKey === 'checks') return row.fields.by || '';
  return '';
};

/** “4 days left”, “last day today”, “left 3 days ago”. */
const when = (ctx, leaver) => {
  const days = daysLeft(leaver, ctx.asOf);
  if (days == null) return '';
  return days > 0 ? ctx.t.daysLeft(days) : days === 0 ? ctx.t.lastDayToday : ctx.t.leftAgo(-days);
};

/** One item's state in a few words. */
function itemState(ctx, item) {
  const { t, records, asOf } = ctx;
  if (isDone(item)) return item.fields.kind === 'access' ? t.closedOn(ctx.date(item.fields['revoked-on'])) : t.doneOn(ctx.date(item.fields['handed-on']));
  if (isOpenAfterLeaving(records, item, asOf)) return t.stillOpen;
  if (isUnconfirmed(item)) return t.waitingConfirm;
  if (item.fields.kind === 'customer' && !item.fields.to) return t.nobody;
  if (isOverdue(item, asOf)) return t.lateSince(ctx.date(item.fields['due-on']));
  return t.dueOn(ctx.date(item.fields['due-on']));
}

function leaverRow(ctx, leaver) {
  const { t, records, asOf } = ctx;
  const p = progressOf(records, leaver);
  const share = p.total ? (p.done / p.total) * 100 : 0;
  const open = KIND_ORDER.filter((kind) => p.open[kind]).map((kind) => `<span class="ob-chip${kind === 'access' && hasLeft(leaver, asOf) ? ' bad' : ''}">${esc(t.kinds[kind])} ${p.open[kind]}</span>`).join('');
  const gone = hasLeft(leaver, asOf);
  return `<li><a href="${ctx.peekUrl(leaver)}">
    <div class="ob-who"><strong>${esc(ctx.title(leaver))}</strong><span>${esc(safeDisplay(leaver.fields.department))} · ${esc(safeDisplay(leaver.fields.role))}</span></div>
    <div class="ob-when${gone ? ' bad' : daysLeft(leaver, asOf) <= 7 ? ' soon' : ''}"><strong>${esc(when(ctx, leaver))}</strong><span>${esc(ctx.date(leaver.fields['last-day']))}</span></div>
    <div class="ob-progress"><div class="ob-bar" role="img" aria-label="${esc(t.doneOf(p.done, p.total))}"><i style="width:${share.toFixed(1)}%"></i></div><span>${esc(t.doneOf(p.done, p.total))}</span></div>
    <div class="ob-open">${open || `<span class="muted">${esc(t.allDone)}</span>`}</div>
  </a></li>`;
}

export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const m = overviewMetrics(records, asOf);
  const band = [
    [t.tileActive, ctx.n(m.active), m.closedThisMonth ? t.closedThisMonth(m.closedThisMonth) : '', ''],
    [t.tileOpen, ctx.n(m.openItems), t.ofItems(m.totalItems, m.active), ''],
    [t.tileAccess, ctx.n(m.openAccess), t.accessDetail, m.openAccess ? 'tile-danger' : ''],
    [t.tileCustomers, ctx.money(m.moneyAtRisk), t.customers(m.noOwner), m.noOwner ? 'tile-warning' : ''],
  ].map(([label, value, detail, tone]) => `<div class="${tone}"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small></div>`).join('');

  const active = records.filter((row) => row.baseKey === 'leavers' && isActive(row)).sort(byLastDay(asOf));
  const main = active.length
    ? `<ul class="ob-leavers">${active.map((row) => leaverRow(ctx, row)).join('')}</ul>`
    : `<div class="empty-state"><strong>${esc(t.nobodyLeaving)}</strong><span>${esc(t.askFirst)}</span></div>`;

  const why = (item) => {
    const row = item.record;
    if (row.baseKey === 'checks') return `${safeDisplay(leaverOf(records, row)?.fields.name)} · ${safeDisplay(row.fields.found)}`;
    const leaver = leaverOf(records, row);
    const who = `${safeDisplay(leaver?.fields.name)} · `;
    if (item.reason === 'access') return `${who}${t.leftAgo(-daysLeft(leaver, asOf))}`;
    if (item.reason === 'customer') return `${who}${ctx.money(row.fields.value)} ${t.aYear}`;
    if (item.reason === 'unconfirmed') return `${who}${t.waitingFor(safeDisplay(row.fields.to))}`;
    return `${who}${itemState(ctx, row)}`;
  };
  const items = attentionItems(records, asOf);
  const titleOf = (row) => ctx.title(row);
  const left = items.length ? attentionList(ctx, items, TONES, why, { limit: 7, titleOf }) : `<p class="muted">${esc(t.nothingWaiting)}</p>`;
  const review = latestReview(records);
  const right = review ? `<div class="ob-brief md">${renderMarkdown(review.fields.body || '')}</div><a class="card-link" href="${ctx.peekUrl(review)}">${esc(t.openReview)} →</a>` : `<p class="muted">${esc(t.empty)}</p>`;

  return {
    context: t.heroContext(ctx.date(asOf), m.active), band, main, left, right,
    mainTitle: t.mainTitle, leftTitle: t.attention, rightTitle: review ? ctx.title(review) : t.reviewTitle,
    summary: t.hero(m.active, m.openItems, m.openAccess, m.gone, ctx.money(m.moneyAtRisk), m.noOwner),
  };
}

const COLUMNS = {
  leavers: ['name', 'department', 'role', 'manager', ':when', ':progress'],
  items: ['what', 'leaver', 'kind', 'to', ':state'],
  checks: ['check', 'leaver', 'on', 'result', 'by'],
  reviews: ['title', 'status', 'open-items', 'open-access', 'money-at-risk'],
};
export function tableHtml(ctx, baseKey, rows) {
  const { t, records, asOf } = ctx;
  if (baseKey === 'attention') return attentionTable(ctx, rows, TONES, ownerOf);
  const sorted = baseKey === 'leavers' ? [...rows].sort((a, b) => Number(isActive(b)) - Number(isActive(a)) || byLastDay(asOf)(a, b)) : rows;
  return recordTable(ctx, baseKey, sorted, COLUMNS[baseKey], {
    ':when': { label: t.lastDayLabel, klass: '', html: (row) => `<span class="${hasLeft(row, asOf) && isActive(row) ? 'ob-bad' : ''}">${esc(isActive(row) ? when(ctx, row) : ctx.date(row.fields['last-day']))}</span>` },
    ':progress': { label: t.progressLabel, klass: 'ws-col-num', html: (row) => { const p = progressOf(records, row); return esc(`${p.done}/${p.total}`); } },
    ':state': { label: t.stateLabel, klass: '', html: (row) => { const reason = itemReason(records, row, asOf); return `<span class="${['access', 'customer', 'overdue', 'returned'].includes(reason) ? 'ob-bad' : isDone(row) ? 'muted' : ''}">${esc(itemState(ctx, row))}</span>`; } },
  });
}

export function detailHtml(ctx, row, attentionReason) {
  const { t, records, asOf } = ctx;
  if (row.baseKey === 'leavers') {
    const p = progressOf(records, row);
    const share = p.total ? (p.done / p.total) * 100 : 0;
    const groups = KIND_ORDER.map((kind) => {
      const list = itemsOf(records, row).filter((item) => item.fields.kind === kind);
      if (!list.length) return '';
      return `<section class="detail-section"><h3>${esc(t.kinds[kind])}</h3><ul class="ob-items">${list.map((item) => {
        const reason = itemReason(records, item, asOf);
        return `<li class="${isDone(item) ? 'done' : reason && reason !== 'unconfirmed' ? 'bad' : ''}"><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(item.fields.to ? `→ ${safeDisplay(item.fields.to)}` : item.fields.kind === 'access' ? safeDisplay(item.fields.system) : t.nobodyYet)}</span><em>${esc(itemState(ctx, item))}</em></li>`;
      }).join('')}</ul></section>`;
    }).join('');
    const checks = checksOf(records, row).map((check) => `<li><a href="${ctx.peekUrl(check)}">${esc(ctx.title(check))}</a><span>${ctx.badge('checks', 'result', check.fields.result)} ${esc(ctx.date(check.fields.on))}</span></li>`);
    const head = `<section class="hc-head"><div class="ob-big"><strong class="${hasLeft(row, asOf) && isActive(row) ? 'ob-bad' : ''}">${esc(isActive(row) ? when(ctx, row) : t.closedLabel)}</strong><span>${esc(t.lastDayOn(ctx.date(row.fields['last-day'])))}</span></div><div class="ob-progress wide"><div class="ob-bar"><i style="width:${share.toFixed(1)}%"></i></div><span>${esc(t.doneOf(p.done, p.total))}</span></div></section>`;
    return recordDetail(ctx, row, { head, hide: ['last-day'], after: `<div class="ob-groups">${groups}</div>${relatedList(t.checksTitle, checks)}` });
  }
  if (row.baseKey === 'items') {
    const reason = attentionReason || itemReason(records, row, asOf);
    // One reason badge when there is a reason; otherwise the plain state. The kind stays a field.
    const head = reason ? '' : `<section class="hc-head"><p class="muted">${esc(itemState(ctx, row))}</p></section>`;
    return recordDetail(ctx, row, { why: reason ? reasonBadge(ctx, TONES, reason) : '', head, statusAsFact: true });
  }
  if (row.baseKey === 'checks') return recordDetail(ctx, row, { why: attentionReason ? reasonBadge(ctx, TONES, attentionReason) : '' });
  return recordDetail(ctx, row);
}
