// What this app shows, built from loaded records. Formatting, tables and the
// detail layout come from context.js; the rules come from model.js.
import {
  attentionList, attentionTable, baseByKey, esc, reasonBadge, recordDetail, recordTable, relatedList, tile,
} from './context.js';
import { appConfig } from './config.js';
import { renderMarkdown } from './markdown.js';
import {
  attentionItems, bondOut, bondOverdue, daysBetween, daysLeft, inHand, isAtRisk, isInHand, isLate, nextDate, latestReview, overviewMetrics,
  readiness, requirementFails, safeDisplay, tenderOf,
} from './model.js';

export { baseByKey, createContext, esc } from './context.js';

const TONES = { risk: 'danger', late: 'warning', requirement: 'danger', bond: 'warning' };

/** Who answers for a row: the tender's owner, the section's writer, whoever prepares a requirement. */
export const ownerOf = (records, row) => (row.baseKey === 'requirements' ? row.fields.who : row.baseKey === 'reviews' ? '' : row.fields.owner) || '';

/** “3 days left”, “due today”, “2 days ago”. */
const left = (ctx, days) => (days == null ? '-' : ctx.t.daysLeft(days));
const short = (ctx, tender) => safeDisplay(tender.fields.short || ctx.title(tender));
/** Month and day only; the year goes on the line below when it is not this year. */
const monthDay = (ctx, iso) => (iso ? new Intl.DateTimeFormat(ctx.locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`)) : '-');
const otherYear = (ctx, iso) => (iso && iso.slice(0, 4) !== ctx.asOf.slice(0, 4) ? `${iso.slice(0, 4)} · ` : '');

/** One block per section, coloured by how far it is. */
function bar(ctx, sections) {
  if (!sections.length) return '';
  return `<span class="tn-bar" aria-hidden="true">${sections.map((row) => `<i class="tn-${esc(row.fields.status || 'not-started')}" title="${esc(ctx.title(row))}"></i>`).join('')}</span>`;
}
/** “Bid 1 of 4 · Requirements 4 of 5” for one tender. */
function progress(ctx, tender) {
  const { t, records } = ctx;
  if (tender.fields.stage === 'submitted') return `<span class="muted">${esc(t.submittedAt(ctx.money(tender.fields['our-price'])))}</span>`;
  const ready = readiness(records, tender);
  if (!ready.sections.length) return `${ctx.badge('tenders', 'stage', tender.fields.stage)}<span class="muted">${esc(t.notSplit)}</span>`;
  const reqs = ready.requirements.length ? ` · <span class="${ready.met < ready.requirements.length ? 'tn-bad' : ''}">${esc(t.reqsMet(ready.met, ready.requirements.length))}</span>` : '';
  return `${bar(ctx, ready.sections)}<span class="tn-count">${esc(t.sectionsDone(ready.done, ready.sections.length))}${reqs}</span>`;
}

export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const m = overviewMetrics(records, asOf);
  const band = [
    tile(t.tilePreparing, ctx.n(m.preparing), m.deciding ? t.deciding(m.deciding) : ''),
    tile(t.tileDueSoon(appConfig.riskDays), ctx.n(m.dueSoon), m.atRisk ? t.notReady(m.atRisk) : t.allReady, m.atRisk ? 'tile-danger' : ''),
    tile(t.tileBonds, ctx.money(m.bondsOut), m.bondsOverdue ? t.bondsOverdue(ctx.money(m.bondsOverdue)) : '', m.bondsOverdue ? 'tile-warning' : ''),
    tile(t.tileWinRate, m.rate.decided ? `${m.rate.won} / ${m.rate.decided}` : '-', m.rate.moneyShare == null ? '' : t.byMoney(ctx.pct(m.rate.moneyShare))),
  ].join('');

  const rows = inHand(records);
  const main = rows.length ? `<ul class="tn-line">${rows.map((tender) => {
    const submitted = tender.fields.stage === 'submitted';
    const when = submitted ? tender.fields['opening-on'] : tender.fields.deadline;
    const days = when ? daysBetween(asOf, when) : null;
    const risk = isAtRisk(records, tender, asOf);
    return `<li class="${risk ? 'risk' : ''}"><a href="${ctx.peekUrl(tender)}"><div class="tn-date"><strong>${esc(monthDay(ctx, when))}</strong><span>${esc(otherYear(ctx, when))}${esc(submitted ? t.opening : left(ctx, days))}</span></div>`
      + `<div class="tn-what"><strong>${esc(short(ctx, tender))}</strong><span>${esc([safeDisplay(tender.fields.buyer), safeDisplay(tender.fields.owner)].join(' · '))}</span></div>`
      + `<div class="tn-ready">${progress(ctx, tender)}</div><strong class="tn-money">${esc(ctx.money(tender.fields.budget))}</strong></a></li>`;
  }).join('')}</ul>` : `<div class="empty-state"><strong>${esc(t.nothingInHand)}</strong><span>${esc(t.askFirst)}</span></div>`;

  const why = (item) => {
    const row = item.record;
    if (item.reason === 'risk') { const ready = readiness(records, row); return t.riskWhy(left(ctx, daysLeft(row, asOf)), ready.sections.length - ready.done, ready.sections.length, ready.requirements.length - ready.met); }
    if (item.reason === 'late') return `${safeDisplay(row.fields.owner)} · ${t.wasDue(ctx.date(row.fields['due-on']))}`;
    if (item.reason === 'requirement') {
      return row.fields.have === 'yes' ? t.expired(ctx.date(row.fields['expires-on'])) : ctx.choiceText('requirements', 'have', row.fields.have);
    }
    return `${ctx.money(row.fields.bond)} · ${t.sinceOpening(daysBetween(row.fields['opening-on'], asOf))}`;
  };
  const items = attentionItems(records, asOf);
  const review = latestReview(records);
  return {
    context: t.heroContext(ctx.date(asOf), m.rate.decided, m.rate.won),
    summary: t.hero(m.inHand, ctx.money(m.budget), m.next ? { title: ctx.title(m.next), date: ctx.date(m.next.fields.deadline), days: left(ctx, daysLeft(m.next, asOf)), missing: m.nextMissing, total: m.nextSections, review: m.nextReview } : null, ctx.money(m.bondsOut), m.bondsOverdue ? ctx.money(m.bondsOverdue) : ''),
    band, main,
    left: attentionList(ctx, items, TONES, why, { limit: 7, titleOf: (row) => (row.baseKey === 'tenders' ? short(ctx, row) : ctx.title(row)) }),
    right: review ? `<div class="tn-review md">${renderMarkdown(review.fields.body || '')}</div><a class="card-link" href="${ctx.peekUrl(review)}">${esc(t.openReview)} →</a>` : `<p class="muted">${esc(t.empty)}</p>`,
    mainTitle: t.mainTitle, leftTitle: t.attention, rightTitle: review ? t.reviewTitle(ctx.title(review)) : t.reviewTitle(''),
  };
}

const COLUMNS = {
  tenders: ['title', 'stage', ':next', ':ready', 'budget', 'owner'],
  requirements: ['requirement', ':ok', 'tender', 'kind', 'expires-on', 'who'],
  sections: ['section', 'status', 'owner', ':due'],
  reviews: ['title', 'status', 'week-end', 'in-hand', 'bonds-out'],
};
export function tableHtml(ctx, baseKey, rows) {
  const { t, records, asOf } = ctx;
  if (baseKey === 'attention') return attentionTable(ctx, rows, TONES, ownerOf);
  // In hand first, nearest date first; then results, latest first.
  const ordered = baseKey === 'tenders' ? [...rows].sort((a, b) => Number(isInHand(b)) - Number(isInHand(a))
    || (isInHand(a) ? nextDate(a).localeCompare(nextDate(b)) : String(b.fields['opening-on'] || b.fields.deadline || '').localeCompare(String(a.fields['opening-on'] || a.fields.deadline || '')))) : rows;
  return recordTable(ctx, baseKey, ordered, COLUMNS[baseKey], {
    ':next': { label: t.nextLabel, klass: 'ws-col-narrow', html: (row) => {
      if (row.fields.stage === 'submitted') return `${esc(ctx.date(row.fields['opening-on']))} <span class="muted">${esc(t.opening)}</span>`;
      if (!['found', 'deciding', 'preparing'].includes(row.fields.stage)) return esc(ctx.date(row.fields['opening-on'] || row.fields.deadline));
      return `${esc(ctx.date(row.fields.deadline))} <span class="${isAtRisk(records, row, asOf) ? 'tn-bad' : 'muted'}">${esc(left(ctx, daysLeft(row, asOf)))}</span>`;
    } },
    ':ready': { label: t.readyLabel, html: (row) => {
      if (!['preparing', 'submitted', 'deciding', 'found'].includes(row.fields.stage)) {
        if (row.fields.stage === 'lost' && row.fields['winning-price'] && row.fields['our-price']) return esc(t.beatBy(safeDisplay(row.fields.winner), ctx.money(row.fields['winning-price'])));
        return row.fields.stage === 'won' ? esc(t.wonAt(ctx.money(row.fields['our-price']))) : '-';
      }
      return progress(ctx, row);
    } },
    ':ok': { label: t.okLabel, klass: 'col-status', html: (row) => (row.fields.have === 'yes' && requirementFails(records, row) ? `<span class="badge danger">${esc(t.expiresBefore)}</span>` : ctx.badge('requirements', 'have', row.fields.have)) },
    ':due': { label: t.dueLabel, klass: 'ws-col-narrow', html: (row) => `<span class="${isLate(row, asOf) ? 'tn-bad' : ''}">${esc(ctx.date(row.fields['due-on']))}</span>` },
  });
}

export function detailHtml(ctx, row, attentionReason) {
  const { t, records, asOf } = ctx;
  if (row.baseKey === 'tenders') {
    const reason = attentionReason || (isAtRisk(records, row, asOf) ? 'risk' : bondOverdue(row, asOf) ? 'bond' : '');
    const ready = readiness(records, row);
    const active = ['found', 'deciding', 'preparing'].includes(row.fields.stage);
    const facts = [];
    if (active && row.fields.deadline) facts.push(`<div><span>${esc(t.deadlineLabel)}</span><strong class="${isAtRisk(records, row, asOf) ? 'tn-bad' : ''}">${esc(ctx.date(row.fields.deadline))} · ${esc(left(ctx, daysLeft(row, asOf)))}</strong></div>`);
    if (row.fields.stage === 'submitted') facts.push(`<div><span>${esc(t.opening)}</span><strong>${esc(ctx.date(row.fields['opening-on']))}</strong></div>`);
    facts.push(`<div><span>${esc(t.budgetLabel)}</span><strong>${esc(ctx.money(row.fields.budget))}</strong></div>`);
    if (row.fields['our-price']) facts.push(`<div><span>${esc(t.ourPriceLabel)}</span><strong>${esc(ctx.money(row.fields['our-price']))}</strong></div>`);
    if (row.fields.stage === 'lost' && row.fields['winning-price']) facts.push(`<div><span>${esc(t.winnerLabel)}</span><strong class="tn-bad">${esc(safeDisplay(row.fields.winner))} · ${esc(ctx.money(row.fields['winning-price']))}</strong></div>`);
    if (row.fields.bond) facts.push(`<div><span>${esc(t.bondLabel)}</span><strong class="${bondOverdue(row, asOf) ? 'tn-bad' : ''}">${esc(ctx.money(row.fields.bond))} · ${esc(bondOut(row) ? t.bondOut : row.fields['bond-back-on'] ? t.bondBack(ctx.date(row.fields['bond-back-on'])) : t.bondNotPaid)}</strong></div>`);
    const sections = ready.sections.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${ctx.badge('sections', 'status', item.fields.status)} ${esc(safeDisplay(item.fields.owner))} · <span class="${isLate(item, asOf) ? 'tn-bad' : ''}">${esc(ctx.date(item.fields['due-on']))}</span></span></li>`);
    const reqs = ready.requirements.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${item.fields.have === 'yes' && requirementFails(records, item) ? `<span class="badge danger">${esc(t.expiresBefore)}</span>` : ctx.badge('requirements', 'have', item.fields.have)}${item.fields['expires-on'] ? ` ${esc(t.validUntil(ctx.date(item.fields['expires-on'])))}` : ''}</span></li>`);
    return recordDetail(ctx, row, {
      why: reason ? reasonBadge(ctx, TONES, reason) : '',
      head: `<section class="hc-head"><div class="tn-facts">${facts.join('')}</div></section>`,
      hide: ['short', 'deadline', 'budget', 'our-price', 'winner', 'winning-price', 'bond', 'go-reason', 'note'],
      after: `<div class="tn-two">${relatedList(t.sectionsTitle(ready.done, ready.sections.length), sections)}${relatedList(t.requirementsTitle(ready.met, ready.requirements.length), reqs)}</div>`
        + ['go-reason', 'note'].filter((slug) => row.fields[slug]).map((slug) => `<section class="detail-section"><h3>${esc(ctx.local(baseByKey('tenders').fields.find((item) => item.slug === slug).localizedName))}</h3><div class="md">${renderMarkdown(row.fields[slug])}</div></section>`).join(''),
    });
  }
  if (row.baseKey === 'requirements') {
    const fails = requirementFails(records, row);
    const tender = tenderOf(records, row);
    const expiring = fails && row.fields.have === 'yes';
    const state = expiring ? `<span class="badge danger">${esc(t.expiresBefore)}</span>` : ctx.badge('requirements', 'have', row.fields.have);
    const head = `<section class="hc-head"><div class="detail-badge">${state}</div>${expiring && tender ? `<p class="tn-bad">${esc(t.expiresLong(ctx.date(row.fields['expires-on']), ctx.date(tender.fields['opening-on'] || tender.fields.deadline)))}</p>` : ''}</section>`;
    return recordDetail(ctx, row, { why: fails && tender && ['found', 'deciding', 'preparing'].includes(tender.fields.stage) ? reasonBadge(ctx, TONES, 'requirement') : '', head, hide: ['have'], statusAsFact: true });
  }
  if (row.baseKey === 'sections') return recordDetail(ctx, row, { why: isLate(row, asOf) ? reasonBadge(ctx, TONES, 'late') : '' });
  return recordDetail(ctx, row);
}
