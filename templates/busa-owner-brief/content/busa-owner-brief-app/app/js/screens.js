// What this app shows, built from loaded records. Formatting, tables and the
// detail layout come from context.js; the rules come from model.js.
import {
  attentionList, attentionTable, esc, reasonBadge, recordDetail, recordTable, relatedList,
} from './context.js';
import { renderMarkdown } from './markdown.js';
import {
  attentionItems, byMoney, change, frontPage, gap, historyOf, isAlarm, isMissing, isOpenConflict, isOverdue, isWorse, latestBrief,
  needsOwner, overviewMetrics, relationIds, safeDisplay, sideOf,
} from './model.js';

export { baseByKey, createContext, esc } from './context.js';

const TONES = { owner: 'danger', conflict: 'warning', alarm: 'danger', missing: '', moved: 'warning' };

/** Who answers for a row: the department that reports a number, or who settles a conflict. */
export const ownerOf = (records, row) => {
  if (row.baseKey === 'numbers') return row.fields.department || '';
  if (row.baseKey === 'reports') return records.find((item) => item.baseKey === 'numbers' && relationIds(row.fields.number).includes(item.id))?.fields.department || '';
  return '';
};

const amount = (ctx, number, value = number.fields.value) => (number.fields.unit === 'money' ? ctx.money(value) : ctx.n(value));
const size = (ctx, share) => `${Math.abs(share * 100) < 10 ? ctx.n(Math.abs(share * 100)) : Math.round(Math.abs(share * 100))}%`;
/** “4.1% down on the same day last week”. */
const versus = (ctx, number) => {
  const share = change(number);
  return share == null ? '' : ctx.t.versus(size(ctx, share), share > 0, safeDisplay(number.fields['compare-what']));
};

/** The last seven reports as a small line, with the alarm line when it is in range. */
function spark(records, number) {
  const points = historyOf(records, number).slice(-7).map((row) => Number(row.fields.value));
  if (points.length < 3) return '';
  const low = Math.min(...points), high = Math.max(...points), range = high - low || 1;
  const xy = points.map((value, index) => `${((index / (points.length - 1)) * 96 + 2).toFixed(1)},${(26 - ((value - low) / range) * 22).toFixed(1)}`);
  const [cx, cy] = xy.at(-1).split(',');
  return `<svg class="ob-spark" viewBox="0 0 100 30" aria-hidden="true"><polyline points="${xy.join(' ')}"/><circle cx="${cx}" cy="${cy}" r="2.6"/></svg>`;
}

/** What each department says, side by side, and what lies between. */
function sides(ctx, conflict) {
  const { t, records } = ctx;
  const side = (key) => {
    const number = sideOf(records, conflict, key);
    return `<div class="ob-side"><span>${esc(number ? t.deptSays(safeDisplay(number.fields.department)) : t.oneSays)}</span><p>${esc(safeDisplay(conflict.fields[`${key}-says`]))}</p></div>`;
  };
  const between = gap(records, conflict);
  const left = sideOf(records, conflict, 'left');
  const middle = between && conflict.fields.kind === 'numbers' ? t.apart(`${amount(ctx, left, between.difference)}${left.fields['counted-in'] ? ` ${left.fields['counted-in']}` : ''}`) : t.collide;
  return `<div class="ob-sides">${side('left')}<div class="ob-gap">${esc(middle)}</div>${side('right')}</div>`;
}

export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const m = overviewMetrics(records, asOf);
  const band = frontPage(records).slice(0, 4).map((number) => {
    const alarm = isAlarm(number);
    const tone = alarm ? 'tile-danger' : isWorse(number) ? 'tile-warning' : '';
    return `<div class="${tone}"><span>${esc(ctx.title(number))}</span><strong>${esc(amount(ctx, number))}</strong><small>${esc(alarm ? t.pastLine(amount(ctx, number, number.fields.alarm)) : versus(ctx, number))}</small>${spark(records, number)}</div>`;
  }).join('');

  const conflicts = records.filter((row) => row.baseKey === 'conflicts' && isOpenConflict(row)).sort(byMoney);
  const main = conflicts.length
    ? `<ul class="ob-conflicts">${conflicts.map((row) => `<li class="${needsOwner(row) ? 'owner' : ''}"><a href="${ctx.peekUrl(row)}">${sides(ctx, row)}<div class="ob-why"><p>${esc(safeDisplay(row.fields.why))}</p>${needsOwner(row) ? `<p class="ob-ask"><b>${esc(t.youDecide)}</b> ${esc(safeDisplay(row.fields.question))}</p>` : `<p class="ob-who">${esc(t.settling(safeDisplay(row.fields.who), ctx.date(row.fields['settle-by'])))}</p>`}</div><strong class="ob-money">${esc(ctx.money(row.fields.money))}</strong></a></li>`).join('')}</ul>`
    : `<div class="empty-state"><strong>${esc(t.allAgree)}</strong><span>${esc(t.askFirst)}</span></div>`;

  const why = (item) => {
    const row = item.record;
    if (item.reason === 'alarm') return `${amount(ctx, row)} · ${t.pastLine(amount(ctx, row, row.fields.alarm))}`;
    if (item.reason === 'missing') return `${safeDisplay(row.fields.department)} · ${t.lastOn(ctx.date(row.fields['reported-on']))}`;
    if (item.reason === 'moved') return versus(ctx, row);
    return ctx.money(row.fields.money);
  };
  const rest = attentionItems(records, asOf).filter((item) => !['owner', 'conflict'].includes(item.reason));
  const left = rest.length ? attentionList(ctx, rest, TONES, why) : `<p class="muted">${esc(t.nothingElse)}</p>`;
  const brief = latestBrief(records);
  const right = brief ? `<div class="ob-brief md">${renderMarkdown(brief.fields.body || '')}</div><a class="card-link" href="${ctx.peekUrl(brief)}">${esc(t.openBrief)} →</a>` : `<p class="muted">${esc(t.empty)}</p>`;

  return {
    context: t.heroContext(ctx.date(asOf), m.departments, m.numbers), band, main, left, right, mainTitle: t.mainTitle, leftTitle: t.alsoTitle, rightTitle: brief ? t.briefTitle(ctx.title(brief)) : t.briefTitle(''),
    summary: t.hero(m.conflicts, ctx.money(m.money), m.owner),
  };
}

const COLUMNS = {
  numbers: ['name', ':value', ':change', 'department', 'alarm', 'reported-on'],
  reports: ['title', 'written-by', 'source', 'reported-on'],
  conflicts: ['title', 'status', 'kind', 'money', 'who', 'settle-by'],
  briefs: ['title', 'status', 'open-conflicts', 'money'],
};
export function tableHtml(ctx, baseKey, rows) {
  const { t, asOf } = ctx;
  if (baseKey === 'attention') return attentionTable(ctx, rows, TONES, (records, row) => ownerOf(records, row) || row.fields.who || '');
  return recordTable(ctx, baseKey, baseKey === 'conflicts' ? [...rows].sort(byMoney) : rows, COLUMNS[baseKey], {
    ':value': { label: t.valueLabel, klass: 'ws-col-num', html: (row) => `<strong class="${isAlarm(row) ? 'ob-bad' : isMissing(row, asOf) ? 'ob-old' : ''}">${esc(amount(ctx, row))}</strong>` },
    ':change': { label: t.changeLabel, klass: 'ws-col-num', html: (row) => `<span class="${isWorse(row) ? 'ob-bad' : ''}">${esc(change(row) == null ? '-' : `${change(row) > 0 ? '+' : '−'}${size(ctx, change(row))}`)}</span>` },
  });
}

export function detailHtml(ctx, row, attentionReason) {
  const { t, records, asOf } = ctx;
  if (row.baseKey === 'conflicts') {
    const reason = isOpenConflict(row) ? (needsOwner(row) ? 'owner' : 'conflict') : '';
    const ask = needsOwner(row) ? `<p class="ob-ask"><b>${esc(t.youDecide)}</b> ${esc(safeDisplay(row.fields.question))}</p>` : '';
    const from = ['left', 'right'].map((key) => sideOf(records, row, key)).filter(Boolean)
      .map((number) => `<li><a href="${ctx.peekUrl(number)}">${esc(ctx.title(number))}</a><span>${esc(safeDisplay(number.fields.department))} · <strong>${esc(amount(ctx, number))}</strong> · ${esc(safeDisplay(number.fields.meaning))}</span></li>`);
    return recordDetail(ctx, row, { why: reason ? reasonBadge(ctx, TONES, reason) : '', head: `<section class="hc-head">${sides(ctx, row)}${ask}${isOverdue(row, asOf) ? `<p class="ob-bad">${esc(t.overdue)}</p>` : ''}</section>`, hide: ['left', 'right', 'left-says', 'right-says', 'question'], after: relatedList(t.fromTitle, from) });
  }
  if (row.baseKey === 'numbers') {
    const reason = attentionReason || (isAlarm(row) ? 'alarm' : isMissing(row, asOf) ? 'missing' : '');
    const history = historyOf(records, row).slice(-7).reverse().map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.date(item.fields['reported-on']))}</a><span><strong>${esc(amount(ctx, row, item.fields.value))}</strong> · ${esc(safeDisplay(item.fields['written-by']))}</span></li>`);
    const head = `<section class="hc-head"><div class="ob-big"><strong class="${isAlarm(row) ? 'ob-bad' : ''}">${esc(amount(ctx, row))}</strong>${spark(records, row)}</div>${change(row) == null ? '' : `<p class="${isWorse(row) ? 'ob-bad' : 'muted'}">${esc(t.versusLong(size(ctx, change(row)), change(row) > 0, amount(ctx, row, row.fields.compare), safeDisplay(row.fields['compare-what'])))}</p>`}</section>`;
    return recordDetail(ctx, row, { why: reason ? reasonBadge(ctx, TONES, reason) : '', head, hide: ['value', 'compare', 'compare-what'], after: relatedList(t.historyTitle, history) });
  }
  if (row.baseKey === 'reports') return recordDetail(ctx, row, { hide: ['value'] });
  return recordDetail(ctx, row);
}
