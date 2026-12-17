// What this app shows, built from loaded records. Formatting, tables and the
// detail layout come from context.js; the rules come from model.js.
import {
  attentionList, attentionTable, esc, reasonBadge, recordDetail, recordTable, relatedList, tile,
} from './context.js';
import {
  approvedShare, attentionItems, byHands, canHandOver, currentStop, daysBetween, daysHeld, daysWaited, isLate, isMoving, isOpen,
  isStuck, jobOf, overviewMetrics, safeDisplay, stopsOf,
} from './model.js';

export { baseByKey, createContext, esc } from './context.js';

const TONES = { decide: 'danger', stuck: 'warning', late: 'warning', 'hand-over': 'active' };

/** Whose hands a row is in: the holder of a handoff, or of the job's current stop. */
export const ownerOf = (records, row) => {
  if (row.baseKey === 'handoffs') return row.fields.person || '';
  if (row.baseKey === 'jobs') return currentStop(records, row)?.fields.person || '';
  return '';
};
/** A handoff on its own says little; name the job first. */
const titleOf = (ctx) => (row) => {
  const job = row.baseKey === 'handoffs' ? jobOf(ctx.records, row) : null;
  return job ? ctx.t.jobAndStep(ctx.title(job), ctx.title(row)) : ctx.title(row);
};

export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const m = overviewMetrics(records, asOf);
  const band = [
    tile(t.stuckTile, t.outOf(m.stuck, m.moving), t.stuckDetail, m.stuck ? 'tile-danger' : 'tile-positive'),
    tile(t.moneyTile, ctx.money(m.value), t.moneyDetail, ''),
    tile(t.decideTile, t.decideValue(m.decisions), t.decideDetail, m.decisions ? 'tile-warning' : ''),
    tile(t.waitTile, t.daysValue(ctx.n(m.daysWaited)), t.waitDetail(m.handOver), ''),
  ].join('');

  const hands = byHands(records, asOf);
  const main = hands.length
    ? `<ul class="ho-hands">${hands.map((entry) => `<li class="${entry.stuck ? 'stuck' : ''}"><div class="ho-who"><strong>${esc(entry.person)}</strong><small>${esc(entry.stuck ? t.holding(entry.stuck, ctx.money(entry.value), entry.value) : t.onTime)}</small></div><div class="ho-jobs">${entry.jobs.map(({ job, stop, days, stuck }) => `<a class="ho-job${stuck ? ' stuck' : ''}" href="${ctx.peekUrl(job)}"><b>${esc(t.daysValue(days))}</b><span>${esc(ctx.title(job))}<small>${esc(ctx.title(stop))}</small></span></a>`).join('')}</div></li>`).join('')}</ul>`
    : `<div class="empty-state"><strong>${esc(t.empty)}</strong><span>${esc(t.askFirst)}</span></div>`;

  const why = (item) => {
    const row = item.record;
    if (item.reason === 'decide') return row.fields.advice ? t.adviceShort(ctx.choiceText('handoffs', 'advice', row.fields.advice)) : t.held(daysHeld(row, asOf));
    if (item.reason === 'stuck') return `${safeDisplay(row.fields.person)} · ${t.held(daysHeld(row, asOf))}`;
    if (item.reason === 'late') return t.lateBy(daysBetween(row.fields['due-date'], asOf));
    return t.askedYes(ctx.n(row.fields.asked), ctx.n(row.fields.approved));
  };
  const queue = attentionItems(records, asOf).filter((item) => item.reason !== 'hand-over');
  const left = attentionList(ctx, queue, TONES, why, { limit: 6, titleOf: titleOf(ctx) });

  const limits = records.filter((row) => row.baseKey === 'limits' && canHandOver(row)).sort((a, b) => daysWaited(b) - daysWaited(a));
  const right = limits.length
    ? `<ul class="ho-limits">${limits.map((row) => `<li><a href="${ctx.peekUrl(row)}"><strong>${esc(ctx.title(row))}${row.fields.limit ? `<em>${esc(safeDisplay(row.fields.limit))}</em>` : ''}</strong><p>${esc(t.handOverLine(ctx.n(row.fields.asked), ctx.n(row.fields.approved), ctx.n(row.fields['wait-days'])))}</p><small>${esc(t.giveTo(safeDisplay(row.fields['could-decide'])))}</small></a></li>`).join('')}</ul>`
    : `<p class="muted">${esc(t.nothingToHandOver)}</p>`;

  return {
    context: t.heroContext(ctx.date(asOf), m.moving), band, main, left, right, mainTitle: t.mainTitle, leftTitle: t.needsYou, rightTitle: t.limitsTitle,
    summary: t.hero(m.moving, m.stuck, ctx.money(m.value), m.most ? esc(m.most.person) : '', m.most?.stuck || 0),
  };
}

const COLUMNS = {
  jobs: ['title', ':hands', ':held', 'kind', 'value', 'due-date', 'status'],
  handoffs: [':job', 'need', 'person', ':held', 'received-on'],
  limits: ['title', 'status', 'asked', ':share', 'wait-days', 'could-decide'],
  weeklies: ['title', 'status', 'finished', 'stuck', 'money-stuck'],
};
export function tableHtml(ctx, baseKey, rows) {
  const { t, records, asOf } = ctx;
  if (baseKey === 'attention') return attentionTable(ctx, rows, TONES, ownerOf, titleOf(ctx));
  const held = (stop) => (stop ? `<span class="${isStuck(stop, asOf) ? 'ho-bad' : ''}">${esc(t.daysValue(daysHeld(stop, asOf)))}</span>` : '-');
  const stopOf = (row) => (row.baseKey === 'jobs' ? currentStop(records, row) : row);
  const ordered = baseKey === 'jobs' ? [...rows].sort((a, b) => Number(isMoving(b)) - Number(isMoving(a)) || (daysHeld(stopOf(b) || a, asOf) || 0) - (daysHeld(stopOf(a) || a, asOf) || 0)) : rows;
  return recordTable(ctx, baseKey, ordered, COLUMNS[baseKey], {
    ':job': { label: t.jobLabel, klass: 'cell-primary', html: (row) => esc(titleOf(ctx)(row)) },
    ':hands': { label: t.handsLabel, html: (row) => esc(safeDisplay(currentStop(records, row)?.fields.person)) },
    ':held': { label: t.heldLabel, klass: 'ws-col-num', html: (row) => held(stopOf(row)) },
    ':share': { label: t.shareLabel, klass: 'ws-col-num', html: (row) => esc(approvedShare(row) == null ? '-' : `${Math.floor(approvedShare(row) * 100)}%`) },
  });
}

/** A job as a relay: each pair of hands, what they had to do, how long it sat there. */
function relay(ctx, job) {
  const { t, records, asOf } = ctx;
  const stops = stopsOf(records, job);
  if (!stops.length) return '';
  const most = Math.max(1, ...stops.map((stop) => daysHeld(stop, asOf)));
  return `<ol class="ho-relay">${stops.map((stop) => {
    const days = daysHeld(stop, asOf), stuck = isStuck(stop, asOf);
    return `<li class="${isOpen(stop) ? 'here' : ''}${stuck ? ' stuck' : ''}"><a href="${ctx.peekUrl(stop)}"><span class="ho-step"><strong>${esc(safeDisplay(stop.fields.person))}</strong><small>${esc(ctx.title(stop))}</small></span><span class="ho-len"><i style="width:${Math.max(3, (days / most) * 100).toFixed(0)}%"></i></span><b>${esc(days ? t.daysValue(days) : t.sameDay)}</b>${ctx.badge('handoffs', 'need', stop.fields.need)}</a></li>`;
  }).join('')}</ol>`;
}
const briefBox = (ctx, stop) => (stop?.fields.brief && isOpen(stop) ? `<div class="ho-brief"><span>${esc(ctx.t.briefTitle)}</span><p>${esc(safeDisplay(stop.fields.brief))}</p>${stop.fields.advice ? `<strong>${esc(ctx.t.adviceIs)} ${ctx.badge('handoffs', 'advice', stop.fields.advice)}</strong>` : ''}</div>` : '');

export function detailHtml(ctx, row, attentionReason) {
  const { t, records, asOf } = ctx;
  if (row.baseKey === 'jobs') {
    const stop = currentStop(records, row);
    const lead = stop ? t.nowWith(safeDisplay(stop.fields.person), daysHeld(stop, asOf), ctx.title(stop)) : row.fields['done-on'] ? t.doneIn(daysBetween(row.fields['started-on'], row.fields['done-on'])) : '';
    const reason = stop && isStuck(stop, asOf) ? (stop.fields.need === 'decision' ? 'decide' : 'stuck') : isLate(row, asOf) ? 'late' : '';
    return recordDetail(ctx, row, {
      why: reason ? reasonBadge(ctx, TONES, reason) : '',
      head: `<section class="hc-head">${lead ? `<p class="ho-lead">${esc(lead)}</p>` : ''}${briefBox(ctx, stop)}<h3>${esc(t.relayTitle)}</h3>${relay(ctx, row)}</section>`,
    });
  }
  if (row.baseKey === 'handoffs') {
    const job = jobOf(records, row);
    const reason = attentionReason || (isStuck(row, asOf) ? (row.fields.need === 'decision' ? 'decide' : 'stuck') : '');
    const head = `<section class="hc-head"><p class="ho-lead">${esc(isOpen(row) ? t.heldLong(safeDisplay(row.fields.person), daysHeld(row, asOf)) : t.tookDays(safeDisplay(row.fields.person), daysHeld(row, asOf)))}</p>${briefBox(ctx, row)}</section>`;
    const others = job ? stopsOf(records, job).filter((item) => item.id !== row.id).map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(safeDisplay(item.fields.person))} · ${esc(daysHeld(item, asOf) ? t.daysValue(daysHeld(item, asOf)) : t.sameDay)}</span></li>`) : [];
    return recordDetail(ctx, row, { why: reason ? reasonBadge(ctx, TONES, reason) : '', head, hide: isOpen(row) && row.fields.brief ? ['brief', 'advice'] : [], after: relatedList(t.otherStops, others) });
  }
  if (row.baseKey === 'limits') {
    const head = `<section class="hc-head"><p class="ho-lead">${esc(t.handOverLine(ctx.n(row.fields.asked), ctx.n(row.fields.approved), ctx.n(row.fields['wait-days'])))}${canHandOver(row) ? ` ${esc(t.canGive(safeDisplay(row.fields['could-decide']), ctx.n(daysWaited(row))))}` : ''}</p></section>`;
    return recordDetail(ctx, row, { why: canHandOver(row) ? reasonBadge(ctx, TONES, 'hand-over') : '', head });
  }
  return recordDetail(ctx, row);
}
