// What this app shows, built from loaded records. Formatting, tables and the
// detail layout come from context.js; the rules come from model.js.
import { attentionTable, baseByKey, esc, fieldOf, reasonBadge, recordDetail, recordTable, relatedList } from './context.js';
import { renderMarkdown } from './markdown.js';
import {
  basisOf, blockOf, byPerson, proofState, citedBy, flagOf, isOpen, isUsable, latestReview,
  openQuestionnaires, overviewMetrics, progress, questionnaireOf, safeDisplay,
} from './model.js';

export { baseByKey, createContext, esc } from './context.js';

const TONES = { late: 'danger', risk: 'danger', expired: 'danger', lapsed: 'danger', nobasis: 'warning', expiring: 'warning', ready: 'positive' };
const STATES = ['confirmed', 'drafted', 'no-basis', 'blocked', 'missing'];

/** Who answers for a row. */
export const ownerOf = (records, row) => row.fields.owner || '';

/** One square per question, in the questionnaire's own order. Outdated proof has its own colour. */
function squares(ctx, info) {
  const cells = info.rows.length === info.total - info.missing
    ? info.rows.map((row) => (blockOf(ctx.records, row, ctx.asOf) ? 'blocked' : row.fields.status))
    : [['confirmed', info.confirmed], ['drafted', info.drafted], ['no-basis', info.noBasis], ['blocked', info.blocked]].flatMap(([state, count]) => Array.from({ length: count }, () => state));
  for (let index = 0; index < info.missing; index += 1) cells.push('missing');
  return `<span class="qa-squares" aria-hidden="true">${cells.map((state) => `<i class="${state}"></i>`).join('')}</span>`;
}
function tally(ctx, info, row) {
  const { t } = ctx;
  if (info.missing && info.missing === info.total) return `<span class="qa-tally"><span>${esc(t.notEntered(info.missing, row.fields.owner))}</span></span>`;
  const parts = [`<span>${esc(t.confirmedOf(info.confirmed, info.total))}</span>`];
  if (info.drafted) parts.push(`<span>${esc(t.drafted(info.drafted))}</span>`);
  if (info.noBasis) parts.push(`<span class="qa-none">${esc(t.noBasis(info.noBasis))}</span>`);
  if (info.missing) parts.push(`<span>${esc(t.missing(info.missing))}</span>`);
  if (info.blocked) parts.push(`<span class="qa-bad">${esc(t.blocked(info.blocked))}</span>`);
  return `<span class="qa-tally">${parts.join('')}</span>`;
}
const standingBadge = (ctx, info) => {
  const { t } = ctx;
  if (info.late) return `<span class="badge danger">${esc(t.lateBadge)}</span>`;
  if (info.atRisk) return `<span class="badge danger">${esc(t.may)}</span>`;
  return info.ready ? `<span class="badge positive">${esc(t.readyBadge)}</span>` : '';
};
const legend = (ctx) => `<p class="qa-legend">${STATES.map((state) => `<span><i class="${state}"></i>${esc(ctx.t.legend[state])}</span>`).join('')}</p>`;

export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const m = overviewMetrics(records, asOf);
  const open = openQuestionnaires(records);
  const main = open.length
    ? `${legend(ctx)}<ol class="qa-queue">${open.map((row) => {
      const info = progress(records, row, asOf);
      const tone = info.late || info.atRisk ? 'risk' : info.ready ? 'ready' : '';
      const days = info.days ?? 0;
      return `<li><a href="${ctx.peekUrl(row)}" class="${tone}"><span class="qa-days"><strong>${esc(days === 0 ? t.today : Math.abs(days))}</strong><small>${esc(days === 0 ? t.dueToday : days < 0 ? t.lateUnit(-days) : t.daysUnit(days))}</small></span><span class="qa-what"><span class="qa-name"><strong>${esc(ctx.title(row))}</strong>${standingBadge(ctx, info)}</span>${squares(ctx, info)}${tally(ctx, info, row)}</span><span class="qa-value"><strong>${esc(ctx.money(row.fields['order-value']))}</strong><small>${esc(t.orderWaiting)}</small><small>${esc(safeDisplay(row.fields.owner))}</small></span></a></li>`;
    }).join('')}</ol>`
    : `<div class="empty-state"><strong>${esc(t.nothingOpen)}</strong><span>${esc(t.askFirst)}</span></div>`;

  const people = byPerson(records, asOf).filter((person) => person.noBasis.length);
  const left = people.length
    ? `<ul class="qa-people">${people.map((person) => `<li><p class="qa-person"><strong>${esc(person.name || t.nobody)}</strong><span class="qa-count">${esc(t.noBasisLabel(person.noBasis.length))}</span>${person.drafted.length ? `<span class="muted">${esc(t.toConfirm(person.drafted.length))}</span>` : ''}</p><ul>${person.noBasis.map((row) => `<li><a href="${ctx.peekUrl(row)}"><span>${esc(ctx.title(row))}</span><small>${esc(safeDisplay(questionnaireOf(records, row)?.fields.customer))}</small></a></li>`).join('')}</ul></li>`).join('')}</ul>`
    : `<p class="muted">${esc(t.nobodyWaiting)}</p>`;
  const review = latestReview(records);
  const right = review ? `<div class="qa-brief md">${renderMarkdown(review.fields.body || '')}</div><a class="card-link" href="${ctx.peekUrl(review)}">${esc(t.openReview)} →</a>` : `<p class="muted">${esc(t.empty)}</p>`;

  return {
    context: t.heroContext(ctx.date(asOf), m.open), band: '', main, left, right, mainTitle: t.mainTitle, leftTitle: t.peopleTitle, rightTitle: review ? t.reviewTitle(ctx.title(review)) : t.reviewTitle(''),
    summary: t.hero(ctx.money(m.value), m.atRisk, ctx.money(m.valueAtRisk)),
  };
}

// Certificates run for years, so dates about proof always carry theirs.
const fullDate = (ctx, iso) => (iso ? new Intl.DateTimeFormat(ctx.locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`)) : '-');
const withYears = (ctx) => ({ ...ctx, cell: (row, slug) => (['approved-on', 'review-by', 'evidence-expires'].includes(slug) ? esc(fullDate(ctx, row.fields[slug])) : ctx.cell(row, slug)) });
const STOPS = new Set(['expired', 'lapsed']);
const stopLine = (ctx, answer, flag) => (STOPS.has(flag) ? `<p class="qa-stop">${esc(flag === 'expired' ? ctx.t.stopExpired(fullDate(ctx, answer.fields['evidence-expires'])) : ctx.t.stopLapsed(fullDate(ctx, answer.fields['review-by'])))}</p>` : '');
const flagText = (ctx, answer, flag) => (flag ? ctx.t.flag[flag](fullDate(ctx, answer.fields[flag === 'lapsed' ? 'review-by' : 'evidence-expires'])) : '');
const flagBadge = (ctx, answer, flag) => (flag ? `<span class="badge ${TONES[flag]}">${esc(flagText(ctx, answer, flag))}</span>` : '');
const answerFlag = (ctx, answer) => (proofState(answer, ctx.asOf) === 'expired' ? 'expired' : answer.fields.status === 'approved' && !isUsable(answer, ctx.asOf) ? 'lapsed' : proofState(answer, ctx.asOf));

/** The status pill of a question or an answer. Outdated proof replaces it, so nothing outdated reads as confirmed or approved. */
function stateBadge(ctx, row, { dated = false } = {}) {
  const { t, records, asOf } = ctx;
  if (row.baseKey === 'questions') {
    const form = questionnaireOf(records, row);
    if (form && !isOpen(form)) return `<span class="badge">${esc(t.sentThen(ctx.date(form.fields['sent-on'])))}</span>`;
  }
  const flag = row.baseKey === 'answers' ? answerFlag(ctx, row) : blockOf(records, row, asOf);
  if (!STOPS.has(flag)) return ctx.badge(row.baseKey, 'status', row.fields.status);
  return dated ? flagBadge(ctx, row.baseKey === 'answers' ? row : basisOf(records, row), flag) : `<span class="badge ${TONES[flag]}">${esc(t.short[flag])}</span>`;
}
/** The same pill where recordDetail draws the status of the open record. */
const withState = (ctx, row) => ({ ...ctx, badge: (baseKey, slug, value) => (slug === 'status' && baseKey === row.baseKey ? stateBadge(ctx, row, { dated: true }) : ctx.badge(baseKey, slug, value)) });

const COLUMNS = {
  questionnaires: ['title', 'status', 'due-on', ':progress', 'order-value', 'owner'],
  questions: ['title', ':state', 'questionnaire', 'owner', ':proof'],
  answers: ['title', ':state', 'owner', 'evidence', ':proof', ':cited'],
  reviews: ['title', 'status', 'open-count', 'order-value', 'no-basis'],
};
export function tableHtml(ctx, baseKey, rows) {
  const { t, asOf, records } = ctx;
  if (baseKey === 'attention') return attentionTable(ctx, rows, TONES, ownerOf);
  const due = (row) => String(row.fields['due-on'] || '9');
  const order = { answers: ['expired', 'lapsed', 'expiring', ''], questions: ['no-basis', 'drafted', 'confirmed'] };
  const sorted = baseKey === 'questionnaires' ? [...rows].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || (isOpen(a) ? due(a).localeCompare(due(b)) : due(b).localeCompare(due(a))))
    : baseKey === 'questions' ? [...rows].sort((a, b) => order.questions.indexOf(a.fields.status) - order.questions.indexOf(b.fields.status))
      : baseKey === 'answers' ? [...rows].sort((a, b) => order.answers.indexOf(answerFlag(ctx, a)) - order.answers.indexOf(answerFlag(ctx, b)) || String(ctx.title(a)).localeCompare(ctx.title(b))) : rows;
  return recordTable(ctx, baseKey, sorted, COLUMNS[baseKey], {
    ':state': { label: ctx.local(fieldOf(baseByKey('answers'), 'status').localizedName), klass: 'col-status', html: (row) => stateBadge(ctx, row) },
    ':progress': { label: t.progressLabel, klass: 'ws-col-num', html: (row) => { const info = progress(records, row, asOf); return esc(isOpen(row) ? `${info.confirmed} / ${info.total}` : t.questionTotal(info.total)); } },
    ':proof': { label: t.proofLabel, klass: 'qa-proof', html: (row) => {
      if (row.baseKey === 'answers') return flagBadge(ctx, row, answerFlag(ctx, row)) || esc(fullDate(ctx, row.fields['evidence-expires']));
      const form = questionnaireOf(records, row);
      const flag = form && !isOpen(form) ? '' : flagOf(records, row, asOf);
      return flag ? flagBadge(ctx, basisOf(records, row), flag) : '-';
    } },
    ':cited': { label: t.citedLabel, klass: 'ws-col-num', html: (row) => esc(citedBy(records, row).length || '-') },
  });
}

/** One question inside its questionnaire: answer, what it rests on, what to attach. */
function questionItem(ctx, row) {
  const { t, records, asOf } = ctx;
  const answer = basisOf(records, row);
  const stop = Boolean(blockOf(records, row, asOf));
  const flag = stop || isOpen(questionnaireOf(records, row)) ? flagOf(records, row, asOf) : '';
  const facts = [];
  if (answer) facts.push(`<span>${esc(t.basis)}${t.colon}<a class="rel-link" href="${ctx.peekUrl(answer)}">${esc(ctx.title(answer))}</a></span>`);
  if (row.fields.evidence) facts.push(`<span${stop ? ' class="qa-bad"' : ''}>${esc(stop ? t.noAttach : t.attach)}${t.colon}${esc(safeDisplay(row.fields.evidence))}</span>`);
  if (row.fields.needs) facts.push(`<span>${esc(t.needs)}${t.colon}${esc(safeDisplay(row.fields.needs))}</span>`);
  return `<li class="${stop ? 'blocked' : esc(row.fields.status)}"><div class="qa-q"><a href="${ctx.peekUrl(row)}">${row.fields.number ? `<i>${esc(row.fields.number)}</i>` : ''}${esc(ctx.title(row))}</a><span class="qa-q-side">${stateBadge(ctx, row)}<small>${esc(safeDisplay(row.fields.owner))}</small></span></div>${stopLine(ctx, answer, flag)}${row.fields['draft-answer'] ? `<p class="qa-a${stop ? ' old' : ''}">${esc(safeDisplay(row.fields['draft-answer']))}</p>` : `<p class="qa-a none">${esc(t.noAnswer)}</p>`}<p class="qa-facts">${stop ? '' : flagBadge(ctx, answer, flag)}${facts.join('')}</p></li>`;
}

export function detailHtml(ctx, row, attentionReason) {
  const { t, records, asOf } = ctx;
  if (row.baseKey === 'questionnaires') {
    const info = progress(records, row, asOf);
    const open = isOpen(row);
    const head = `<section class="hc-head"><div class="qa-big"><strong class="${info.late || info.atRisk ? 'qa-bad' : ''}">${esc(open ? t.confirmedOf(info.confirmed, info.total) : t.questionTotal(info.total))}</strong><span>${esc(open ? t.dueLine(ctx.date(row.fields['due-on']), info.days ?? 0) : t.sentLine(ctx.date(row.fields['sent-on'])))} · ${esc(ctx.money(row.fields['order-value']))}</span></div>${open ? `${squares(ctx, info)}${tally(ctx, info, row)}` : ''}</section>`;
    const sections = [...new Set(info.rows.map((item) => item.fields.section || ''))];
    const list = sections.map((name) => `<section class="qa-section"><h3>${esc(name)}</h3><ul>${info.rows.filter((item) => (item.fields.section || '') === name).map((item) => questionItem(ctx, item)).join('')}</ul></section>`).join('');
    const entered = info.total - info.missing;
    const notes = !open && !info.rows.length ? t.sentNoRows(info.total) : info.rows.length < entered ? t.someLoaded(info.rows.length, info.total) : open && info.missing && info.missing < info.total ? t.notEntered(info.missing, row.fields.owner) : '';
    return recordDetail(ctx, row, { why: open ? standingBadge(ctx, info) : '', head, statusAsFact: true, hide: ['questions', 'confirmed', 'drafted', 'no-basis', 'blocked', 'order-value', 'due-on', 'sent-on'], after: `${list}${notes ? `<p class="qa-note">${esc(notes)}</p>` : ''}` });
  }
  if (row.baseKey === 'questions') {
    const answer = basisOf(records, row);
    const form = questionnaireOf(records, row);
    const stop = Boolean(blockOf(records, row, asOf));
    const flag = !form || isOpen(form) ? flagOf(records, row, asOf) : '';
    const head = `<section class="hc-head">${row.fields['draft-answer'] ? `${stopLine(ctx, answer, flag)}<blockquote class="qa-quote${stop ? ' old' : ''}">${esc(safeDisplay(row.fields['draft-answer']))}<cite>${esc((stop ? t.oldAnswer : t.quoted)(answer ? ctx.title(answer) : ''))}</cite></blockquote>${stop && row.fields.evidence ? `<p class="qa-facts"><span class="qa-bad">${esc(t.noAttach)}${t.colon}${esc(safeDisplay(row.fields.evidence))}</span></p>` : ''}` : `<p class="qa-a none">${esc(t.noAnswer)}</p>`}</section>`;
    return recordDetail(withState(ctx, row), row, { why: flag && !stop ? flagBadge(ctx, answer, flag) : '', head, hide: stop ? ['draft-answer', 'evidence'] : ['draft-answer'] });
  }
  if (row.baseKey === 'answers') {
    const flag = answerFlag(ctx, row);
    const canQuote = isUsable(row, asOf) && flag !== 'expired';
    const head = `<section class="hc-head"><blockquote class="qa-quote${canQuote ? '' : ' old'}">${esc(safeDisplay(row.fields.answer))}<cite>${esc(canQuote ? t.usable : t.notUsable)}</cite></blockquote></section>`;
    const cited = citedBy(records, row).map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${stateBadge(ctx, item)}</span></li>`);
    return recordDetail(withState(withYears(ctx), row), row, { why: flag && !STOPS.has(flag) ? flagBadge(ctx, row, flag) : '', head, hide: ['answer'], after: relatedList(t.citedTitle, cited) });
  }
  return recordDetail(ctx, row, { why: attentionReason ? reasonBadge(ctx, TONES, attentionReason) : '' });
}
