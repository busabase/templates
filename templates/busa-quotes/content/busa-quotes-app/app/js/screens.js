// What this app shows, built from loaded records. Formatting, tables and the
// detail layout come from context.js; the rules come from model.js.
import {
  attentionList, attentionTable, esc, reasonBadge, recordDetail, recordTable, relatedList,
} from './context.js';
import { renderMarkdown } from './markdown.js';
import {
  STAGES, attentionItems, isBelowFloor, isCostUp, isExpired, isOpen, isUnapproved, lastPrice, latestReview, levelOf, linesOf,
  marginOf, num, overviewMetrics, productOf, quoteOf, relationIds, safeDisplay, stageQuotes, sums,
} from './model.js';
import { appConfig } from './config.js';

export { baseByKey, createContext, esc } from './context.js';

const TONES = { unapproved: 'danger', waiting: 'warning', costup: 'warning', expired: '' };
const { salesperson: SALES, 'sales-head': HEAD } = appConfig.approval;

/** Who answers for a row: the salesperson of the quote it belongs to. */
export const ownerOf = (records, row) => {
  if (row.baseKey === 'quotes') return row.fields.salesperson || '';
  if (row.baseKey === 'lines') return quoteOf(records, row)?.fields.salesperson || '';
  return '';
};

const one = (value) => (num(value) ?? 0).toFixed(1);
const percent = (value) => (num(value) == null ? '-' : `${one(value)}%`);
const zone = (margin) => (margin == null ? '' : margin < HEAD.margin ? 'thin' : margin < SALES.margin ? 'mid' : 'good');
/** The margin on a 0–50% scale, with a tick at each of the two lines that change who decides. */
const SCALE = 50;
const at = (value) => `${(Math.min(Math.max(value, 0), SCALE) / SCALE * 100).toFixed(1)}%`;
const gauge = (margin) => `<span class="qt-gauge ${zone(margin)}" aria-hidden="true"><i style="width:${at(num(margin) ?? 0)}"></i><b style="left:${at(HEAD.margin)}"></b><b style="left:${at(SALES.margin)}"></b></span>`;

/** What is wrong with a quote, in short chips. */
function chips(ctx, quote) {
  const { t, records, asOf } = ctx;
  const out = [];
  const below = num(quote.fields['below-floor']) ?? 0;
  if (isUnapproved(quote)) out.push(['danger', t.unapprovedChip]);
  if (below && isOpen(quote)) out.push(['danger', t.floorChip(below)]);
  if (isCostUp(records, quote)) out.push(['warning', t.costChip(percent(sums(records, quote).marginNow))]);
  if (!linesOf(records, quote).length) out.push(['', t.noLines]);
  if (isExpired(quote, asOf)) out.push(['', t.expiredChip(ctx.date(quote.fields['valid-until']))]);
  return out.map(([tone, text]) => `<span class="badge ${tone}">${esc(text)}</span>`).join('');
}

function card(ctx, quote) {
  const { t } = ctx;
  const margin = num(quote.fields.margin);
  const [customer, ...rest] = ctx.title(quote).split(' · ');
  const flags = chips(ctx, quote);
  return `<a class="qt-card" href="${ctx.peekUrl(quote)}"><span class="qt-card-name"><strong>${esc(customer)}</strong><span>${esc(rest.join(' · '))}</span></span><span class="qt-card-nums"><strong>${esc(ctx.money(quote.fields.total))}</strong><span class="qt-margin ${zone(margin)}">${esc(percent(margin))}</span></span>${gauge(margin)}<span class="qt-card-meta">${esc(t.offList(one(quote.fields.discount)))} · ${esc(safeDisplay(quote.fields.salesperson))}</span>${flags ? `<span class="qt-chips">${flags}</span>` : ''}</a>`;
}

export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const m = overviewMetrics(records);
  const tile = (klass, label, money, detail) => `<div class="${klass}"><span>${esc(label)}</span><strong>${esc(ctx.money(money))}</strong><small>${esc(detail)}</small></div>`;
  const band = tile('', t.tileOpen, m.money, t.atMargin(m.open, percent(m.margin)))
    + tile(m.waiting.count ? 'tile-warning' : '', t.tileWaiting, m.waiting.money, t.quoteCount(m.waiting.count))
    + tile(m.belowFloor.count ? 'tile-danger' : '', t.tileFloor, m.belowFloor.money, t.quoteCount(m.belowFloor.count))
    + tile(m.unapproved.count ? 'tile-danger' : '', t.tileUnapproved, m.unapproved.money, t.quoteCount(m.unapproved.count))
    + tile(m.costUp.count ? 'tile-warning' : '', t.tileCost, m.costUp.money, t.quoteCount(m.costUp.count));

  const legend = `<p class="qt-legend">${esc(t.legendTitle)}<span class="thin">${esc(t.zone.owner(HEAD.margin))}</span><span class="mid">${esc(t.zone.head(HEAD.margin, SALES.margin))}</span><span class="good">${esc(t.zone.sales(SALES.margin))}</span></p>`;
  const columns = STAGES.map((stage) => {
    const rows = stageQuotes(records, stage);
    const money = rows.reduce((sum, row) => sum + (num(row.fields.total) ?? 0), 0);
    return `<section class="qt-stage ${stage}"><h3><span>${esc(t.stage[stage])}</span><small>${rows.length ? `${rows.length} · ${esc(ctx.money(money))}` : ''}</small></h3>${rows.map((row) => card(ctx, row)).join('') || `<p class="muted">${esc(t.noneHere)}</p>`}</section>`;
  }).join('');

  const waiting = records.filter((row) => row.baseKey === 'quotes' && row.fields.status === 'waiting').sort((a, b) => (num(b.fields.total) ?? 0) - (num(a.fields.total) ?? 0));
  const list = waiting.length ? `<ul class="qt-waiting">${waiting.map((row) => `<li><a href="${ctx.peekUrl(row)}"><span class="qt-waiting-head"><strong>${esc(ctx.title(row))}</strong><span class="badge ${levelOf(row) === 'owner' ? 'danger' : 'warning'}">${esc(t.needs[levelOf(row)])}</span></span><span class="qt-waiting-why">${esc([ctx.money(row.fields.total), t.offList(one(row.fields.discount)), num(row.fields['below-floor']) ? t.floorChip(row.fields['below-floor']) : ''].filter(Boolean).join(' · '))}</span>${row.fields['reason-asked'] ? `<q>${esc(row.fields['reason-asked'])}</q>` : ''}</a></li>`).join('')}</ul>` : `<p class="muted">${esc(t.nobodyWaiting)}</p>`;
  const others = attentionItems(records, asOf).filter((item) => item.reason !== 'waiting');
  const why = (item) => {
    const row = item.record;
    if (item.reason === 'unapproved') return t.unapprovedWhy(ctx.money(row.fields.total), t.needs[levelOf(row)]);
    if (item.reason === 'costup') return t.costWhy(percent(num(row.fields.margin)), percent(sums(records, row).marginNow));
    return t.expiredWhy(ctx.date(row.fields['valid-until']));
  };
  const left = `${list}${others.length ? `<h3 class="qt-also">${esc(t.alsoTitle)}</h3>${attentionList(ctx, others, TONES, why, { limit: 5 })}` : ''}`;
  const review = latestReview(records);
  const right = review ? `<div class="qt-brief md">${renderMarkdown(review.fields.body || '')}</div><a class="card-link" href="${ctx.peekUrl(review)}">${esc(t.openReview)} →</a>` : `<p class="muted">${esc(t.empty)}</p>`;

  return {
    context: t.heroContext(ctx.date(asOf), m.open), band, main: `${legend}<div class="qt-board">${columns}</div>`, left, right,
    mainTitle: t.mainTitle, leftTitle: t.waitingTitle, rightTitle: t.reviewTitle(review ? ctx.title(review) : ''),
    summary: t.hero(ctx.money(m.money), percent(m.margin), ctx.money(m.waiting.money)),
  };
}

const COLUMNS = {
  products: ['name', 'list-price', 'floor-price', 'unit-cost', ':floor-margin'],
  quotes: ['title', 'status', 'salesperson', 'total', ':discount', ':margin', ':floor', 'approver', 'valid-until'],
  lines: ['title', 'qty', 'price', ':gap'],
  reviews: ['title', 'status', 'open-total', 'margin'],
};
export function tableHtml(ctx, baseKey, rows) {
  const { t, records } = ctx;
  if (baseKey === 'attention') return attentionTable(ctx, rows, TONES, ownerOf);
  const colored = (value) => `<span class="qt-margin ${zone(value)}">${esc(percent(value))}</span>`;
  return recordTable(ctx, baseKey, rows, COLUMNS[baseKey], {
    ':floor-margin': { label: t.floorMargin, klass: 'ws-col-num', html: (row) => colored(marginOf(num(row.fields['floor-price']), num(row.fields['unit-cost']))) },
    ':discount': { label: ctx.local(appConfig.bases[1].fields.find((item) => item.slug === 'discount').localizedName), klass: 'ws-col-num', html: (row) => esc(percent(row.fields.discount)) },
    ':margin': { label: t.lineMargin, klass: 'ws-col-num', html: (row) => colored(num(row.fields.margin)) },
    ':floor': { label: t.tileFloor, klass: 'ws-col-num', html: (row) => { const count = num(row.fields['below-floor']); return count ? `<span class="qt-bad">${count}</span>` : '-'; } },
    ':gap': { label: t.floor, klass: 'ws-col-num', html: (row) => { const floor = num(productOf(records, row)?.fields['floor-price']); return isBelowFloor(records, row) ? `<span class="qt-bad">${esc(ctx.money(floor))}</span>` : esc(ctx.money(floor)); } },
  });
}

/** Which of the limits this quote is past, in words. */
function levelReasons(ctx, quote) {
  const { t } = ctx;
  const discount = num(quote.fields.discount) ?? 0, margin = num(quote.fields.margin) ?? 0, below = num(quote.fields['below-floor']) ?? 0;
  const out = [];
  if (discount > HEAD.discount) out.push(t.overHead(one(discount), HEAD.discount)); else if (discount > SALES.discount) out.push(t.overSales(one(discount), SALES.discount));
  if (margin < HEAD.margin) out.push(t.thinHead(one(margin), HEAD.margin)); else if (margin < SALES.margin) out.push(t.thinSales(one(margin), SALES.margin));
  if (below) out.push(t.floorWhy(below));
  return out.length ? out : [t.withinSales];
}

function linesTable(ctx, quote) {
  const { t, records } = ctx;
  const cell = (klass, label, html) => `<td class="${klass}" data-label="${esc(label)}">${html}</td>`;
  if (!linesOf(records, quote).length) return `<section class="detail-section"><h3>${esc(t.linesTitle)}</h3><p class="qt-note">${esc(t.noLinesNote)}</p></section>`;
  const body = linesOf(records, quote).sort((a, b) => num(b.fields.price) * num(b.fields.qty) - num(a.fields.price) * num(a.fields.qty)).map((line) => {
    const product = productOf(records, line), price = num(line.fields.price), floor = num(product?.fields['floor-price']);
    const below = isBelowFloor(records, line), last = lastPrice(records, line), margin = marginOf(price, num(line.fields['unit-cost']));
    const name = product ? `<a class="rel-link" href="${ctx.peekUrl(product)}">${esc(ctx.title(product))}</a>` : esc(ctx.title(line));
    return `<tr>${cell('qt-name', t.product, name)}${cell('', t.qty, esc(ctx.n(line.fields.qty)))}${cell('', t.list, esc(ctx.money(line.fields['list-price'])))}${cell(below ? 'qt-bad' : '', t.quoted, `<strong>${esc(ctx.money(price))}</strong>${below ? `<small>${esc(t.underFloor(ctx.money(floor - price)))}</small>` : ''}`)}${cell('', t.floor, esc(ctx.money(floor)))}${cell(last && price < last.price ? 'qt-lower' : '', t.last, last ? `${esc(ctx.money(last.price))}<small>${esc(t.lastOn(ctx.date(last.on)))}</small>` : `<span class="muted">${esc(t.never)}</span>`)}${cell('', t.lineMargin, `<span class="qt-margin ${zone(margin)}">${esc(percent(margin))}</span>`)}${cell('', t.amount, esc(ctx.money(price * num(line.fields.qty))))}</tr>`;
  }).join('');
  return `<section class="detail-section"><h3>${esc(t.linesTitle)}</h3><table class="qt-lines"><thead><tr>${[t.product, t.qty, t.list, t.quoted, t.floor, t.last, t.lineMargin, t.amount].map((label) => `<th>${esc(label)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table><p class="qt-foot">${esc(t.linesOf(records.filter((item) => item.baseKey === 'lines').length))}</p></section>`;
}

export function detailHtml(ctx, row, attentionReason) {
  const { t, records, asOf } = ctx;
  if (row.baseKey === 'quotes') {
    const margin = num(row.fields.margin), up = isCostUp(records, row);
    const reason = attentionReason || (!isOpen(row) ? '' : isUnapproved(row) ? 'unapproved' : row.fields.status === 'waiting' ? 'waiting' : up ? 'costup' : isExpired(row, asOf) ? 'expired' : '');
    const head = `<section class="qt-head"><div><div class="qt-big"><strong class="qt-margin ${zone(margin)}">${esc(percent(margin))}</strong><span>${esc(t.marginOf(ctx.money(row.fields.total), percent(num(row.fields.discount))))}</span></div>${gauge(margin)}${up ? `<p class="qt-note">${esc(t.costNowNote(percent(margin), percent(sums(records, row).marginNow)))}</p>` : ''}</div><div class="qt-level ${levelOf(row)}"><strong>${esc(t.needs[levelOf(row)])}</strong><ul>${levelReasons(ctx, row).map((text) => `<li>${esc(text)}</li>`).join('')}</ul></div></section>${linesTable(ctx, row)}`;
    return recordDetail(ctx, row, { why: reason && reason !== row.fields.status ? reasonBadge(ctx, TONES, reason) : '', head, hide: ['total', 'discount', 'margin', 'below-floor', 'approver', 'customer'] });
  }
  if (row.baseKey === 'products') {
    const floor = num(row.fields['floor-price']), margin = marginOf(floor, num(row.fields['unit-cost']));
    const head = `<section class="qt-head one"><div><div class="qt-big"><strong class="qt-margin ${zone(margin)}">${esc(percent(margin))}</strong><span>${esc(t.atFloor)}</span></div>${gauge(margin)}<p class="qt-foot">${esc(t.ticks(HEAD.margin, SALES.margin))}</p>${row.fields['previous-cost'] ? `<p class="qt-note">${esc(t.wasBefore(ctx.money(row.fields['previous-cost']), ctx.date(row.fields['cost-changed-on'])))}</p>` : ''}</div></section>`;
    const used = records.filter((line) => line.baseKey === 'lines' && relationIds(line.fields.product).includes(row.id)).map((line) => ({ line, quote: quoteOf(records, line) })).filter((item) => item.quote && isOpen(item.quote))
      .map(({ line, quote }) => `<li><a href="${ctx.peekUrl(quote)}">${esc(ctx.title(quote))}</a><span class="${isBelowFloor(records, line) ? 'qt-bad' : ''}">${esc(ctx.money(line.fields.price))} × ${esc(ctx.n(line.fields.qty))}</span></li>`);
    return recordDetail(ctx, row, { head, hide: ['previous-cost'], after: relatedList(t.openWith, used) });
  }
  if (row.baseKey === 'lines') return recordDetail(ctx, row, { statusAsFact: true });
  return recordDetail(ctx, row);
}
