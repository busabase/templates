// What this app shows, built from loaded records. Formatting, tables and the
// detail layout come from context.js; the rules come from model.js.
import {
  attentionList, attentionTable, esc, reasonBadge, recordDetail, recordTable, relatedList,
} from './context.js';
import { renderMarkdown } from './markdown.js';
import {
  aboveThreshold, attentionItems, collectedBefore, confirmDay, daysUnconfirmed, entriesOf, hasNoRule, heldFor, isQuestioned, isSplitWrong, latestReview, linkedFrom, num, overviewMetrics,
  planOf, reasonOf, safeDisplay, sharedMoney, splitOf, splitTotal, stateOf, statementOf, statementsIn, statementTotals,
} from './model.js';

export { baseByKey, createContext, esc } from './context.js';

const TONES = { question: 'danger', norule: 'danger', split: 'warning', late: 'warning', held: '' };

/** Who a row belongs to: the salesperson of its statement. */
export const ownerOf = (records, row) => {
  if (row.baseKey === 'statements') return row.fields.salesperson || '';
  if (row.baseKey === 'entries') return statementOf(records, row)?.fields.salesperson || '';
  return '';
};

const monthName = (ctx, iso) => (iso ? new Intl.DateTimeFormat(ctx.locale, { month: ctx.locale === 'zh-CN' ? 'short' : 'long', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`)) : '-');
const rateText = (ctx, value) => `${ctx.n(value)}%`;
const minus = (ctx, value) => `−${ctx.money(Math.abs(value))}`;
const signed = (ctx, value) => (num(value) == null ? '-' : value < 0 ? minus(ctx, value) : ctx.money(value));

/** earned − taken back = to pay, with what is not settled and what is held set apart. */
function sumHtml(ctx, totals, notes = {}) {
  const { t } = ctx;
  const part = (klass, label, value, note = '') => `<div class="cm-part ${klass}"><span>${esc(label)}</span><strong>${esc(value)}</strong>${note ? `<small>${esc(note)}</small>` : ''}</div>`;
  return `${part('', t.earned, ctx.money(totals.earned))}<span class="cm-op" aria-hidden="true">−</span>${part(totals.back ? 'back' : '', t.takenBack, ctx.money(totals.back))}<span class="cm-op" aria-hidden="true">=</span>${part('total', t.toPay, ctx.money(totals.toPay), notes.toPay)}${part(totals.unsettled ? 'unsettled' : 'unsettled zero', t.unsettled, ctx.money(totals.unsettled), t.unsettledNote)}${part('held', t.held, ctx.money(totals.held), t.heldNote)}`;
}

/** The working, written out so a person can check it: money × share × rate. */
export function workingText(ctx, entry, plan) {
  const share = num(entry.fields.share) ?? 100, above = num(entry.fields.above) ?? 0, low = sharedMoney(entry) - above;
  const rate = hasNoRule(entry) || num(entry.fields.rate) == null ? '?' : rateText(ctx, entry.fields.rate);
  const whole = share === 100 ? signed(ctx, entry.fields.money) : `${signed(ctx, entry.fields.money)} × ${ctx.n(share)}%`;
  if (!above) return `${whole} × ${rate}`;
  const high = rateText(ctx, plan?.fields['higher-rate'] ?? entry.fields.rate);
  if (!low) return `${whole} × ${high}`;
  return `${ctx.money(low)} × ${rate} + ${ctx.money(above)} × ${high}`;
}

export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const m = overviewMetrics(records, asOf);
  const month = monthName(ctx, m.month);
  const people = m.month ? statementsIn(records, m.month).map((row) => ({ row, totals: statementTotals(records, row) })) : [];
  const scale = Math.max(1, ...people.map(({ totals }) => totals.toPay + totals.back + totals.unsettled + totals.held));
  const seg = (klass, value) => (value > 0 ? `<i class="${klass}" style="width:${((value / scale) * 100).toFixed(1)}%"></i>` : '');
  const main = people.length
    ? `<p class="cm-legend">${['payable', 'clawback', 'unsettled', 'held'].map((key) => `<span class="${key}">${esc(t.legend[key])}</span>`).join('')}</p><ul class="cm-rows">${people.map(({ row, totals }) => `<li><a href="${ctx.peekUrl(row)}"><span class="cm-who"><strong>${esc(safeDisplay(row.fields.salesperson))}</strong>${ctx.badge('statements', 'status', row.fields.status)}</span><span class="cm-track"><span class="cm-bar" aria-hidden="true">${seg('payable', totals.toPay)}${seg('clawback', totals.back)}${seg('unsettled', totals.unsettled)}${seg('held', totals.held)}</span><span class="cm-side">${totals.unsettled ? `<span class="unsettled">${esc(t.unsettledShort(ctx.money(totals.unsettled)))}</span>` : ''}${totals.held ? `<span>${esc(t.heldShort(ctx.money(totals.held)))}</span>` : ''}${totals.back ? `<span class="back">${esc(t.backShort(ctx.money(totals.back)))}</span>` : ''}</span></span><strong class="cm-pay">${esc(ctx.money(totals.toPay))}</strong></a></li>`).join('')}</ul>`
    : `<div class="empty-state"><strong>${esc(t.nobody)}</strong><span>${esc(t.askFirst)}</span></div>`;

  const why = ({ record, reason }) => {
    if (reason === 'norule') return t.noruleWhy(ctx.money(record.fields.money));
    if (reason === 'split') return t.splitWhy(`${ctx.n(splitTotal(records, record))}%`);
    if (reason === 'late') return t.lateWhy(daysUnconfirmed(record, asOf));
    if (reason === 'held') return t.heldWhy(ctx.money(record.fields.commission), heldFor(record, asOf));
    return t.questionWhy(signed(ctx, record.fields.commission));
  };
  const left = attentionList(ctx, attentionItems(records, asOf), TONES, why, { limit: 9 });
  const review = latestReview(records);
  const right = review ? `<div class="cm-note md">${renderMarkdown(review.fields.body || '')}</div><a class="card-link" href="${ctx.peekUrl(review)}">${esc(t.openReview)} →</a>` : `<p class="muted">${esc(t.empty)}</p>`;
  const rates = records.filter((row) => row.baseKey === 'plans' && row.fields.status === 'active').sort((a, b) => (num(b.fields.rate) ?? 0) - (num(a.fields.rate) ?? 0));
  const rules = rates.length
    ? `<ul class="cm-rates">${rates.map((row) => `<li><a href="${ctx.peekUrl(row)}"><b>${esc(rateText(ctx, row.fields.rate))}</b><span><strong>${esc(ctx.title(row))}</strong><small>${esc(num(row.fields.threshold) == null ? t.flat : t.aboveRate(rateText(ctx, row.fields['higher-rate']), ctx.money(row.fields.threshold)))}</small></span></a></li>`).join('')}</ul>`
    : `<p class="muted">${esc(t.empty)}</p>`;

  return {
    context: t.heroContext(ctx.date(asOf), month),
    summary: m.month ? `${t.hero(esc(month), esc(ctx.money(m.toPay)))} ${m.confirmed === m.statements ? t.allConfirmed(m.statements) : t.notConfirmed(m.statements - m.confirmed, m.statements, esc(ctx.date(confirmDay(m.month))), m.late)}` : esc(t.nobody),
    band: sumHtml(ctx, m, { toPay: m.running ? t.runningNote(m.runningMonths.map((iso) => monthName(ctx, iso)).join(' + '), ctx.money(m.running)) : t.confirmedNote(m.confirmed, m.statements) }),
    main, left, right, rules,
    mainTitle: t.mainTitle(month), leftTitle: t.attention, rightTitle: t.reviewTitle(review ? ctx.title(review) : ''), rulesTitle: t.rulesTitle,
  };
}

const COLUMNS = {
  plans: ['name', 'status', 'rate', 'threshold', 'higher-rate'],
  statements: ['title', 'status', 'earned', 'clawed-back', 'to-pay', 'unsettled', 'held'],
  entries: ['title', 'state', ':working', 'commission'],
  reviews: ['title', 'status', 'to-pay', 'unsettled', 'held', 'clawed-back'],
};
export function tableHtml(ctx, baseKey, rows) {
  const { t, records } = ctx;
  if (baseKey === 'attention') return attentionTable(ctx, rows, TONES, ownerOf);
  return recordTable(ctx, baseKey, rows, COLUMNS[baseKey], {
    ':working': { label: t.working, html: (row) => `<span class="cm-work">${esc(workingText(ctx, row, planOf(records, row)))}</span>` },
  });
}

function linesTable(ctx, statement, state) {
  const { t, records, asOf } = ctx;
  const lines = entriesOf(records, statement).filter((row) => stateOf(records, row) === state);
  if (!lines.length) return '';
  const when = (row) => (row.fields.state === 'held' ? t.heldDays(heldFor(row, asOf)) : num(row.fields.money) < 0 ? t.returned(ctx.date(row.fields.on)) : t.arrived(ctx.date(row.fields.on)));
  const body = lines.map((row) => {
    const reason = reasonOf(records, row, asOf);
    const plan = planOf(records, row);
    return `<tr><td><a href="${ctx.peekUrl(row)}">${esc(ctx.title(row))}</a>${reason ? reasonBadge(ctx, TONES, reason) : ''}<small>${esc(when(row))}</small></td><td class="cm-work">${esc(workingText(ctx, row, plan))}${plan ? `<small>${esc(ctx.title(plan))}</small>` : ''}</td><td class="${num(row.fields.commission) < 0 ? 'cm-minus' : ''}">${esc(signed(ctx, row.fields.commission))}</td></tr>`;
  }).join('');
  const total = lines.reduce((acc, row) => acc + (state === 'unsettled' ? Math.abs(num(row.fields.commission) ?? 0) : num(row.fields.commission) ?? 0), 0);
  return `<table class="cm-lines"><caption>${esc(t.groups[state])}</caption><tbody>${body}</tbody><tfoot><tr><th colspan="2">${esc(state === 'unsettled' ? t.atStake : t.subtotal)}</th><td>${esc(signed(ctx, total))}</td></tr></tfoot></table>`;
}

/** A line past the threshold: what had come in, where the threshold lies, and which part gets which rate. */
function tierHtml(ctx, row) {
  const { t, records } = ctx;
  const above = num(row.fields.above) ?? 0, plan = planOf(records, row);
  if (!above || !plan) return '';
  const money = sharedMoney(row), low = money - above, high = plan.fields['higher-rate'];
  const line = (label, value, result) => `<li><span>${esc(label)}</span><strong>${esc(ctx.money(value))}</strong><em>${result == null ? '' : esc(`= ${ctx.money(result)}`)}</em></li>`;
  return `<section class="cm-tier"><h3>${esc(t.tierTitle)}</h3><ul>${line(t.tierBefore, collectedBefore(records, row))}${line(t.tierMoney, money)}${line(t.tierThreshold, num(plan.fields.threshold))}${line(t.tierLow(rateText(ctx, row.fields.rate)), low, (low * row.fields.rate) / 100)}${line(t.tierHigh(rateText(ctx, high)), above, (above * high) / 100)}</ul></section>`;
}

function talkHtml(ctx, row) {
  const { t } = ctx;
  if (!row.fields.question) return '';
  const open = isQuestioned(row);
  return `<section class="cm-talk"><p class="${open ? 'open' : ''}"><b>${esc(t.question)} · ${esc(ownerOf(ctx.records, row))}</b>${esc(row.fields.question)}</p>${open ? `<p class="none">${esc(t.noAnswer)}</p>` : `<p class="answer"><b>${esc(t.answer)}</b>${esc(row.fields.answer)}</p>`}</section>`;
}

export function detailHtml(ctx, row, attentionReason) {
  const { t, records, asOf } = ctx;
  if (row.baseKey === 'statements') {
    const late = daysUnconfirmed(row, asOf);
    const head = `<div class="cm-sum">${sumHtml(ctx, statementTotals(records, row))}</div>${['payable', 'clawback', 'unsettled', 'held'].map((state) => linesTable(ctx, row, state)).join('')}`;
    return recordDetail(ctx, row, { why: late ? `${reasonBadge(ctx, TONES, 'late')} <span class="muted">${esc(t.lateWhy(late))}</span>` : '', head, hide: ['earned', 'clawed-back', 'to-pay', 'unsettled', 'held'] });
  }
  if (row.baseKey === 'entries') {
    const reason = attentionReason || reasonOf(records, row, asOf);
    const value = row.fields.commission;
    const head = `<section class="hc-head"><div class="cm-big"><strong class="${num(value) < 0 ? 'cm-minus' : ''}">${esc(signed(ctx, value))}</strong><span class="cm-work">${esc(workingText(ctx, row, planOf(records, row)))}</span></div>${tierHtml(ctx, row)}${talkHtml(ctx, row)}</section>`;
    const kind = row.fields.state === 'held' ? 'held' : num(row.fields.money) < 0 ? 'returned' : 'arrived';
    const facts = `<div class="detail-fields"><div class="field-row"><span>${esc(t.moneyLabel[kind])}</span><strong>${esc(ctx.money(Math.abs(num(row.fields.money) ?? 0)))}</strong></div><div class="field-row"><span>${esc(t.dateLabel[kind])}</span><strong>${esc(ctx.date(row.fields.on))}</strong></div></div>`;
    const split = splitOf(records, row);
    const sharers = split.length > 1 ? relatedList(`${t.whoSplits} · ${t.splitSum(`${ctx.n(splitTotal(records, row))}%`)}`, split.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ownerOf(records, item))}</a><span class="${isSplitWrong(records, row) ? 'cm-minus' : ''}">${esc(ctx.n(item.fields.share))}%</span></li>`)) : '';
    return recordDetail(ctx, row, { why: reason ? reasonBadge(ctx, TONES, reason) : '', head, hide: ['question', 'answer', 'commission', 'money', 'on', ...(num(row.fields.above) ? ['rate', 'above'] : []), ...(split.length > 1 || num(row.fields.share) !== 100 ? [] : ['share'])], after: facts + sharers });
  }
  if (row.baseKey === 'plans') {
    const threshold = num(row.fields.threshold);
    let head = '';
    if (threshold != null) {
      const money = threshold * 1.25, above = aboveThreshold(row, 0, money);
      const sample = { fields: { plan: row.id, money, share: 100, above, rate: row.fields.rate } };
      const total = ((money - above) * row.fields.rate + above * row.fields['higher-rate']) / 100;
      head = `<section class="hc-head cm-talk"><p><b>${esc(t.example)} · ${esc(t.examplePlain(ctx.money(money)))}</b>${esc(workingText(ctx, sample, row))} = ${esc(ctx.money(total))}</p></section>`;
    }
    const lines = linkedFrom(records, 'entries', 'plan', row.id).map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(signed(ctx, item.fields.commission))}</span></li>`);
    return recordDetail(ctx, row, { head, after: relatedList(t.linesUnder, lines) });
  }
  return recordDetail(ctx, row);
}
