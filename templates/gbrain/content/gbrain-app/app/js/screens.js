// What this app shows, built from loaded records. Formatting, tables and the
// detail layout come from context.js; the rules come from model.js.
import {
  attentionList, attentionTable, esc, reasonBadge, recordDetail, recordTable, relatedList,
} from './context.js';
import {
  attentionItems, attendees, briefFor, changes, companyOf, daysBetween, factsOf, hasNoSource, isLate, isPromise, linkedFrom, meetingsOf,
  overviewMetrics, pagesOf, peopleOf, replacedByThis, replacementOf, rowReason, safeDisplay, sourceOf, upcoming,
} from './model.js';

export { baseByKey, createContext, esc } from './context.js';

const TONES = { ours: 'danger', theirs: 'warning', unlogged: 'warning', nosource: 'warning', confirm: '' };

// These rows name their own keeper; the rest belong to whoever looks after the company.
const OWN_OWNER = new Set(['projects', 'pages', 'questions']);
/** Who answers for a row on our side: the person who looks after the company. */
export const ownerOf = (records, row) => (OWN_OWNER.has(row.baseKey) && row.fields.owner) || companyOf(records, row)?.fields.owner || '';

const link = (ctx, row, text = ctx.title(row)) => `<a href="${ctx.peekUrl(row)}">${esc(text)}</a>`;
const when = (ctx, iso) => {
  const days = daysBetween(ctx.asOf, iso);
  return days === 0 ? ctx.t.today : days === 1 ? ctx.t.tomorrow : days > 1 ? ctx.t.inDays(days) : ctx.t.daysAgo(-days);
};
/** The meeting a fact came from: the line that makes it worth trusting. */
const sourceLine = (ctx, fact) => {
  const meeting = sourceOf(ctx.records, fact);
  if (meeting) return `<a class="gb-source" href="${ctx.peekUrl(meeting)}">${esc(ctx.t.from(ctx.date(meeting.fields.on), ctx.title(meeting)))}</a>`;
  return `<span class="gb-source none">${esc(hasNoSource(fact) ? ctx.t.noSource : ctx.t.notLoaded)}</span>`;
};
const dueText = (ctx, fact) => (fact.fields['due-on'] ? (isLate(fact, ctx.asOf) ? ctx.t.lateSince(ctx.date(fact.fields['due-on'])) : ctx.t.dueOn(ctx.date(fact.fields['due-on']))) : '');

function factLine(ctx, fact) {
  const before = replacedByThis(ctx.records, fact).map((old) => `<span class="gb-was">${esc(ctx.t.was)} <s>${esc(ctx.title(old))}</s></span>`).join('');
  const due = isPromise(fact) ? `<em class="${isLate(fact, ctx.asOf) ? 'bad' : ''}">${esc(dueText(ctx, fact))}</em>` : '';
  return `<li><div class="gb-line">${link(ctx, fact)}${due}</div>${before}${sourceLine(ctx, fact)}</li>`;
}
const group = (ctx, title, rows, klass = '') => (rows.length ? `<section class="gb-group ${klass}"><h3>${esc(title)} <span>${rows.length}</span></h3><ul>${rows.map((row) => factLine(ctx, row)).join('')}</ul></section>` : '');
const gapText = (ctx, gap) => ({
  never: () => ctx.t.gapNever,
  stale: () => ctx.t.gapStale(gap.days),
  'new-person': () => ctx.t.gapPerson(ctx.title(gap.row), safeDisplay(gap.row.fields.role)),
  'no-source': () => ctx.t.gapSource(ctx.title(gap.row)),
}[gap.type]());

/** The page you read before you walk in. */
function briefHtml(ctx, brief, company) {
  const { t } = ctx;
  const people = brief.people.map((person) => `<li><strong>${link(ctx, person)}</strong><span>${esc(safeDisplay(person.fields.role))}</span><p>${esc(person.fields['cares-about'] ? safeDisplay(person.fields['cares-about']) : t.nothingKnown)}</p></li>`).join('');
  const gaps = brief.gaps.length ? `<section class="gb-group gaps"><h3>${esc(t.gapsTitle)} <span>${brief.gaps.length}</span></h3><ul>${brief.gaps.map((gap) => `<li>${esc(gapText(ctx, gap))}</li>`).join('')}</ul></section>` : '';
  const past = brief.past.map((meeting) => `<li>${link(ctx, meeting)}<span>${esc(ctx.date(meeting.fields.on))}</span></li>`);
  return `<div class="gb-brief">
    <div>${group(ctx, t.oursTitle, brief.ours, 'ours')}${group(ctx, t.theirsTitle, brief.theirs)}${group(ctx, t.confirmTitle, brief.toConfirm)}</div>
    <div>${group(ctx, t.decisionsTitle, brief.decisions)}${gaps}</div>
  </div>
  ${people ? `<section class="detail-section"><h3>${esc(t.peopleTitle)}</h3><ul class="gb-people">${people}</ul></section>` : ''}
  ${relatedList(t.pastTitle, past)}${relatedList(t.pagesTitle, pagesOf(ctx.records, company).map((page) => `<li>${link(ctx, page)}<span>${esc(ctx.choiceText(page.baseKey, 'kind', page.fields.kind))}</span></li>`))}`;
}
const briefHead = (ctx, brief) => `<section class="hc-head"><div class="gb-big"><strong>${brief.known}</strong><span>${esc(ctx.t.thingsToKnow(brief.known))}</span><small>${esc(brief.cited === brief.known ? ctx.t.allCited(brief.past.length) : ctx.t.someCited(brief.cited, brief.known))}</small></div></section>`;

function nextRow(ctx, meeting) {
  const { t, records, asOf } = ctx;
  const company = companyOf(records, meeting);
  const brief = company ? briefFor(records, company, asOf, meeting) : null;
  const lateOurs = brief ? brief.ours.filter((row) => isLate(row, asOf)).length : 0;
  const chips = brief ? [
    brief.ours.length && `<span class="gb-chip${lateOurs ? ' bad' : ''}">${esc(t.weOwe(brief.ours.length, lateOurs))}</span>`,
    brief.theirs.length && `<span class="gb-chip">${esc(t.theyOwe(brief.theirs.length))}</span>`,
    brief.changed && `<span class="gb-chip">${esc(t.changedCount(brief.changed))}</span>`,
    brief.gaps.length && `<span class="gb-chip warn">${esc(t.gapCount(brief.gaps.length))}</span>`,
  ].filter(Boolean).join('') : '';
  const soon = daysBetween(asOf, meeting.fields.on) <= 1;
  return `<li><a href="${ctx.peekUrl(meeting)}">
    <div class="gb-when${soon ? ' soon' : ''}"><strong>${esc(when(ctx, meeting.fields.on))}</strong><span>${esc(ctx.date(meeting.fields.on))}</span></div>
    <div class="gb-who"><strong>${esc(ctx.title(meeting))}</strong><span>${esc(attendees(records, meeting).map((person) => ctx.title(person)).join(t.comma) || '-')}</span></div>
    <div class="gb-chips">${chips}</div>
    <span class="gb-open">${esc(t.openBrief)} →</span>
  </a></li>`;
}

export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const m = overviewMetrics(records, asOf);
  const band = [
    [t.tilePlanned, ctx.n(m.planned), t.plannedDetail(m.meetings, m.companies), ''],
    [t.tileOurs, ctx.n(m.ours), t.lateDetail(m.oursLate), m.oursLate ? 'tile-danger' : ''],
    [t.tileTheirs, ctx.n(m.theirs), t.lateDetail(m.theirsLate), m.theirsLate ? 'tile-warning' : ''],
    [t.tileCited, `${ctx.n(m.cited)} / ${ctx.n(m.kept)}`, t.citedDetail(m.toConfirm), ''],
  ].map(([label, value, detail, tone]) => `<div class="${tone}"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(detail)}</small></div>`).join('');

  const next = upcoming(records, asOf);
  const main = next.length
    ? `<ul class="gb-next">${next.slice(0, 5).map((row) => nextRow(ctx, row)).join('')}</ul>`
    : `<div class="empty-state"><strong>${esc(t.nothingPlanned)}</strong><span>${esc(t.askFirst)}</span></div>`;

  const why = ({ record }) => {
    const company = companyOf(records, record);
    return [company ? ctx.title(company) : '', record.baseKey === 'facts' ? dueText(ctx, record) : ctx.date(record.fields.on)].filter(Boolean).join(' · ');
  };
  const left = attentionList(ctx, attentionItems(records, asOf), TONES, why, { limit: 7 });
  const changed = changes(records);
  const right = changed.length
    ? `<ul class="gb-changes">${changed.slice(0, 4).map(({ old, now }) => { const company = companyOf(records, now); return `<li><span class="gb-tag">${esc(company ? ctx.title(company) : '-')}</span><s>${esc(ctx.title(old))}</s><strong>${link(ctx, now)}</strong>${sourceLine(ctx, now)}</li>`; }).join('')}</ul>`
    : `<p class="muted">${esc(t.empty)}</p>`;
  const nearest = next[0];
  const company = nearest ? companyOf(records, nearest) : null;
  const brief = company ? briefFor(records, company, asOf, nearest) : null;
  return {
    context: ctx.date(asOf), band, main, left, right,
    mainTitle: t.mainTitle, leftTitle: t.attention, rightTitle: t.changesTitle,
    summary: brief ? t.hero(when(ctx, nearest.fields.on), esc(ctx.title(company)), brief.known, brief.changed) : t.heroNone,
  };
}

const COLUMNS = {
  companies: ['name', 'kind', 'owner', ':ours', ':theirs', ':last'],
  people: ['name', 'company', 'role', 'met'],
  meetings: ['title', 'on', 'status', 'company', 'people', 'ours'],
  facts: ['statement', 'kind', 'status', 'company', ':state'],
  projects: ['title', 'status', 'company', 'owner', 'next-step', 'next-on'],
  pages: ['title', 'kind', 'status', 'company', 'owner', 'updated-on'],
  sources: ['title', 'kind', 'status', 'author', 'company', 'added-on'],
  takes: ['claim', 'kind', 'holder', 'sure', 'status', 'check-on'],
  questions: ['question', 'status', 'owner', 'checked-on'],
};
export function tableHtml(ctx, baseKey, rows) {
  const { t, records, asOf } = ctx;
  if (baseKey === 'attention') return attentionTable(ctx, rows, TONES, ownerOf);
  const promises = (row, kind) => factsOf(records, row).filter((fact) => fact.fields.kind === kind && fact.fields.status === 'current');
  const count = (row, kind) => { const list = promises(row, kind); const late = list.some((fact) => isLate(fact, asOf)); return `<span class="${late ? 'gb-bad' : list.length ? '' : 'muted'}">${esc(ctx.n(list.length))}</span>`; };
  return recordTable(ctx, baseKey, rows, COLUMNS[baseKey], {
    ':ours': { label: t.oursColumn, klass: 'ws-col-num', html: (row) => count(row, 'we-promised') },
    ':theirs': { label: t.theirsColumn, klass: 'ws-col-num', html: (row) => count(row, 'they-promised') },
    ':last': { label: t.lastMet, klass: 'ws-col-narrow', html: (row) => { const last = meetingsOf(records, row).find((meeting) => meeting.fields.status === 'done'); return esc(last ? ctx.date(last.fields.on) : '-'); } },
    ':state': { label: t.sourceColumn, klass: '', html: (row) => { const meeting = sourceOf(records, row); return meeting ? esc(`${ctx.date(meeting.fields.on)} · ${ctx.title(meeting)}`) : `<span class="gb-bad">${esc(t.noSource)}</span>`; } },
  });
}

export function detailHtml(ctx, row, attentionReason) {
  const { t, records, asOf } = ctx;
  const reason = attentionReason || rowReason(row, asOf);
  const why = reason ? reasonBadge(ctx, TONES, reason) : '';
  if (row.baseKey === 'meetings') {
    const company = companyOf(records, row);
    if (row.fields.status === 'planned' && company) {
      const brief = briefFor(records, company, asOf, row);
      return recordDetail(ctx, row, { why, head: briefHead(ctx, brief), hide: ['people', 'source'], after: briefHtml(ctx, brief, company) });
    }
    const facts = linkedFrom(records, 'facts', 'meeting', row.id);
    const list = facts.length ? `<section class="gb-group"><h3>${esc(t.fromMeeting)} <span>${facts.length}</span></h3><ul>${facts.map((fact) => `<li><div class="gb-line">${link(ctx, fact)}<em>${ctx.badge('facts', 'status', fact.fields.status)}</em></div>${fact.fields.quote ? `<span class="gb-quote">${esc(fact.fields.quote)}</span>` : ''}</li>`).join('')}</ul></section>` : '';
    return recordDetail(ctx, row, { why, after: list });
  }
  if (row.baseKey === 'companies') {
    const brief = briefFor(records, row, asOf);
    return recordDetail(ctx, row, { head: briefHead(ctx, brief), after: briefHtml(ctx, { ...brief, people: peopleOf(records, row) }, row) });
  }
  if (row.baseKey === 'facts') {
    const now = replacementOf(records, row);
    const old = replacedByThis(records, row);
    const quote = row.fields.quote ? `<blockquote class="gb-big-quote">${esc(row.fields.quote)}</blockquote>` : '';
    const chain = [now && `<p class="gb-chain">${esc(t.nowIs)} ${link(ctx, now)}</p>`, ...old.map((item) => `<p class="gb-chain">${esc(t.was)} <s>${link(ctx, item)}</s></p>`)].filter(Boolean).join('');
    return recordDetail(ctx, row, { why, head: `${quote}${hasNoSource(row) ? '' : `<p class="gb-src">${sourceLine(ctx, row)}</p>`}${chain}`, hide: ['quote', 'meeting', 'replaced-by'], statusAsFact: Boolean(reason) });
  }
  if (row.baseKey !== 'people') return recordDetail(ctx, row);
  const company = companyOf(records, row);
  const seen = linkedFrom(records, 'meetings', 'people', row.id).sort((a, b) => String(b.fields.on).localeCompare(String(a.fields.on))).map((meeting) => `<li>${link(ctx, meeting)}<span>${esc(ctx.date(meeting.fields.on))}</span></li>`);
  return recordDetail(ctx, row, { after: `${relatedList(t.meetingsTitle, seen)}${company ? `<p class="gb-chain"><a class="card-link" href="${ctx.peekUrl(company)}">${esc(t.openCompany(ctx.title(company)))} →</a></p>` : ''}` });
}
