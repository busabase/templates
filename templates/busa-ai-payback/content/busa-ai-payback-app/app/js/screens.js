// What this app shows, built from loaded records. Formatting, tables and the
// detail layout come from context.js; the rules come from model.js.
import {
  attentionList, attentionTable, esc, reasonBadge, recordDetail, recordTable, relatedList, tile,
} from './context.js';
import {
  attentionItems, beforeSplit, byVerdict, daysBetween, faster, isLateFix, linkedFrom, nowSplit, overviewMetrics,
  payback, safeDisplay, spendByDepartment, verdict, workOf,
} from './model.js';

export { baseByKey, createContext, esc } from './context.js';

const TONES = { 'late-fix': 'danger', losing: 'danger', busy: 'warning', unmeasured: '' };
const VERDICT_TONE = { faster: 'positive', busy: 'warning', losing: 'danger', unmeasured: '' };

/** The person answerable for a row: its own owner, or its workflow's. */
export const ownerOf = (records, row) => row.fields.owner || workOf(records, row)?.fields.owner || '';

const verdictBadge = (ctx, work) => {
  const key = verdict(work, ctx.asOf);
  return `<span class="badge ${VERDICT_TONE[key]}">${esc(ctx.t.verdict[key])}</span>`;
};

/** One bar for a job: the days somebody works on it, then the days it waits. */
function dayBar(ctx, part, scale, label) {
  if (!part) return `<div class="pb-line"><span class="pb-when">${esc(label)}</span><span class="pb-none">${esc(ctx.t.neverTimed)}</span></div>`;
  const width = (value) => Math.max(0, (value / scale) * 100).toFixed(1);
  return `<div class="pb-line"><span class="pb-when">${esc(label)}</span><span class="pb-track"><i class="pb-work" style="width:${width(part.working)}%"></i><i class="pb-wait" style="width:${width(part.waiting)}%"></i></span><strong>${esc(ctx.t.days(ctx.n(part.days)))}</strong></div>`;
}
function bars(ctx, work) {
  const before = beforeSplit(work), now = nowSplit(work);
  const scale = Math.max(before?.days || 0, now?.days || 0) || 1;
  return `<div class="pb-bars">${dayBar(ctx, before, scale, ctx.t.before)}${dayBar(ctx, now, scale, ctx.t.now)}</div>`;
}
/** One sentence, in plain words, on what happened to this piece of work. */
function sentence(ctx, work) {
  const { t } = ctx;
  const key = verdict(work, ctx.asOf);
  const f = work.fields, money = payback(work), now = nowSplit(work);
  if (key === 'unmeasured') return f['before-days'] == null ? t.say.noBefore : t.say.old(ctx.date(f['measured-on']));
  const hands = t.hands(ctx.n(f['before-hours']), ctx.n(f['now-hours']));
  if (key === 'faster') return t.say.faster(hands, ctx.pct(faster(work)), ctx.money(money.net));
  if (key === 'losing') return t.say.losing(hands, ctx.money(-money.net));
  return t.say.busy(hands, ctx.pct(now.waitShare));
}

export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const m = overviewMetrics(records, asOf);
  const band = [
    tile(t.spend, ctx.money(m.spend), t.spendDetail(ctx.money(m.untied)), m.untied ? 'tile-warning' : ''),
    tile(t.fasterTile, t.outOf(m.faster, m.total), t.fasterDetail, 'tile-positive'),
    tile(t.busyTile, t.outOf(m.busy, m.total), m.busyWait == null ? '' : t.busyDetail(ctx.pct(m.busyWait)), m.busy ? 'tile-danger' : ''),
    tile(t.saved, t.hoursValue(ctx.n(m.hours)), t.savedDetail(ctx.money(m.worth)), ''),
  ].join('');

  const work = records.filter((row) => row.baseKey === 'workflows').sort(byVerdict(asOf));
  const main = work.length
    ? `<div class="pb-legend"><span><i class="pb-work"></i>${esc(t.working)}</span><span><i class="pb-wait"></i>${esc(t.waiting)}</span></div><ul class="pb-list">${work.map((row) => `<li><a href="${ctx.peekUrl(row)}"><span class="pb-name"><strong>${esc(ctx.title(row))}</strong><small>${esc(safeDisplay(row.fields.department))}</small></span>${bars(ctx, row)}<span class="pb-say">${verdictBadge(ctx, row)}<small>${esc(sentence(ctx, row))}</small></span></a></li>`).join('')}</ul>`
    : `<div class="empty-state"><strong>${esc(t.empty)}</strong><span>${esc(t.askFirst)}</span></div>`;

  const why = (item) => {
    const f = item.record.fields;
    if (item.reason === 'late-fix') return `${safeDisplay(f.owner)} · ${t.lateBy(daysBetween(f['due-date'], asOf))}`;
    if (item.reason === 'unmeasured') return t.aCost(ctx.money(f['ai-cost']));
    if (item.reason === 'losing') return t.aCost(ctx.money(f['ai-cost']));
    return t.noFix;
  };
  const left = attentionList(ctx, attentionItems(records, asOf), TONES, why);

  const spend = spendByDepartment(records);
  const top = spend[0]?.amount || 1;
  const right = spend.length
    ? `<ul class="pb-spend">${spend.map((row) => `<li><span>${esc(row.department)}</span><span class="pb-track"><i class="pb-money" style="width:${((row.amount / top) * 100).toFixed(1)}%"></i></span><strong>${esc(ctx.money(row.amount))}</strong><small class="${row.seats && row.used / row.seats < 0.5 ? 'bad' : ''}">${esc(row.seats ? t.seats(row.used, row.seats) : '')}</small></li>`).join('')}</ul>`
    : `<p class="muted">${esc(t.empty)}</p>`;

  return {
    context: t.heroContext(ctx.date(m.month), m.total), summary: t.hero(ctx.money(m.spend), m.faster, m.busy, m.busyWait == null ? '' : ctx.pct(m.busyWait)),
    band, main, left, right, mainTitle: t.mainTitle, leftTitle: t.needsYou, rightTitle: t.spendTitle,
  };
}

const COLUMNS = {
  workflows: ['name', ':verdict', ':days', ':hours', ':net', 'ai-cost', 'ai-mode', 'department'],
  timings: ['title', 'period', 'workflow', 'sample', 'timed-on'],
  bills: ['title', 'kind', 'amount', 'seats', 'seats-used'],
  fixes: ['title', 'status', 'blocker', 'owner', 'due-date'],
};
export function tableHtml(ctx, baseKey, rows) {
  const { t } = ctx;
  if (baseKey === 'attention') return attentionTable(ctx, rows, TONES, ownerOf);
  const arrow = (from, to) => (from == null ? `? → ${ctx.n(to)}` : `${ctx.n(from)} → ${ctx.n(to)}`);
  return recordTable(ctx, baseKey, baseKey === 'workflows' ? [...rows].sort(byVerdict(ctx.asOf)) : rows, COLUMNS[baseKey], {
    ':verdict': { label: t.verdictLabel, klass: 'col-status', html: (row) => verdictBadge(ctx, row) },
    ':days': { label: t.daysLabel, klass: 'ws-col-num', html: (row) => esc(arrow(row.fields['before-days'], row.fields['now-days'])) },
    ':hours': { label: t.hoursLabel, klass: 'ws-col-num', html: (row) => esc(arrow(row.fields['before-hours'], row.fields['now-hours'])) },
    ':net': { label: t.net, klass: 'ws-col-num', html: (row) => { const money = verdict(row, ctx.asOf) === 'unmeasured' ? null : payback(row); return money ? `<strong class="${money.net > 0 ? 'pb-good' : 'pb-bad'}">${esc(ctx.money(money.net))}</strong>` : '-'; } },
  });
}

export function detailHtml(ctx, row, attentionReason) {
  const { t, records, asOf } = ctx;
  if (row.baseKey !== 'workflows') {
    const reason = attentionReason || (row.baseKey === 'fixes' && isLateFix(row, asOf) ? 'late-fix' : '');
    return recordDetail(ctx, row, { why: reason ? reasonBadge(ctx, TONES, reason) : '' });
  }
  const f = row.fields, money = payback(row), now = nowSplit(row);
  const card = (label, value, note, tone = '') => `<div class="ar-card ${tone}"><span class="muted">${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></div>`;
  const key = verdict(row, asOf);
  const cards = [
    card(t.waitCard, now ? ctx.pct(now.waitShare) : '-', now ? t.waitNote(ctx.n(now.waiting), ctx.n(now.days)) : '', key === 'busy' ? 'warn' : ''),
    card(t.worthCard, money ? ctx.money(money.worth) : '-', money ? t.worthNote(ctx.n(money.hours), ctx.n(f['jobs-per-month'])) : t.neverTimed),
    card(t.net, key === 'unmeasured' || !money ? '-' : ctx.money(money.net), t.aCost(ctx.money(f['ai-cost'])), key === 'unmeasured' || !money ? '' : money.net > 0 ? 'win' : 'bad'),
  ].join('');
  const head = `<section class="hc-head"><p class="pb-lead">${esc(sentence(ctx, row))}</p>${bars(ctx, row)}<div class="pb-legend"><span><i class="pb-work"></i>${esc(t.working)}</span><span><i class="pb-wait"></i>${esc(t.waiting)}</span></div><div class="ar-cards">${cards}</div></section>`;
  const fixes = linkedFrom(records, 'fixes', 'workflow', row.id).map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(safeDisplay(item.fields.owner))} · ${esc(ctx.date(item.fields['due-date']))} ${ctx.badge('fixes', 'status', item.fields.status)}</span></li>`);
  const timings = linkedFrom(records, 'timings', 'workflow', row.id).sort((a, b) => String(b.fields['timed-on']).localeCompare(String(a.fields['timed-on'])))
    .map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(ctx.date(item.fields['timed-on']))} · ${esc(t.sample(ctx.n(item.fields.sample)))} ${ctx.badge('timings', 'period', item.fields.period)}</span></li>`);
  return recordDetail(ctx, row, {
    why: verdictBadge(ctx, row), head, statusAsFact: true, hide: ['before-days', 'before-hours', 'now-days', 'now-hours', 'ai-cost'],
    after: relatedList(t.fixes, fixes) + relatedList(t.timings, timings),
  });
}
