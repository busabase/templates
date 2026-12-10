// HTML for each screen, built from loaded records. Every function takes the
// render context `ctx` (locale, records, index, route helpers) and returns a
// string; app.js owns state, routing and events.
import { appConfig } from './config.js';
import { renderMarkdown, markdownText } from './markdown.js';
import {
  attentionItems, byBoard, daysBetween, experimentOf, iceScore, isOverrun, isReady, isStalled, linkedFrom, missingLearning,
  overviewMetrics, proposal, relationIds, safeDisplay, sampleProgress, sampleReached, testResult,
} from './model.js';

export const esc = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
export const baseByKey = (key) => appConfig.bases.find((base) => base.key === key);
const fieldOf = (base, slug) => base.fields.find((item) => item.slug === slug);
const TONE_CLASS = { positive: 'positive', warning: 'warning', danger: 'danger', accent: 'active', neutral: '' };
const PERCENT_FIELDS = new Set(['win-rate']);
// Results are shown only from the stage where they mean something.
const HAS_RESULT = new Set(['running', 'analyzing', 'decided']);

/** The owner of a row: the experiment's own, or its experiment's. */
export const ownerOf = (records, row) => experimentOf(records, row)?.fields.owner || '';

export function createContext({ locale, messages, records, asOf, route, totals }) {
  const t = messages[locale];
  const local = (value) => (value && typeof value === 'object' ? value[locale] || value.en : value);
  const index = new Map(records.map((row) => [row.id, row]));
  const title = (row) => safeDisplay(row.fields[baseByKey(row.baseKey).primary]);
  const peekUrl = (row) => (row.baseKey === 'experiments' ? `#/experiments/${encodeURIComponent(row.id)}` : `#/${row.baseKey}?peek=${encodeURIComponent(row.id)}`);
  const dateFormat = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const longDate = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const date = (iso) => {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '-';
    const value = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
    return (iso.slice(0, 4) === asOf.slice(0, 4) ? dateFormat : longDate).format(value);
  };
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const pct = (value, digits = 1) => `${(value * 100).toFixed(digits)}%`;
  const choice = (base, slug, value) => fieldOf(base, slug)?.options.choices?.find((item) => item.id === value);
  const choiceText = (base, slug, value) => local(choice(base, slug, value)?.localizedName) || safeDisplay(value);
  const badge = (base, slug, value) => (value ? `<span class="badge ${TONE_CLASS[choice(base, slug, value)?.tone] || ''}">${esc(choiceText(base, slug, value))}</span>` : '-');
  const relationLinks = (value) => {
    const ids = relationIds(value);
    if (!ids.length) return '-';
    return ids.map((id) => (index.has(id) ? `<a class="rel-link" href="${peekUrl(index.get(id))}">${esc(title(index.get(id)))}</a>` : `<span class="muted">${esc(t.notLoaded)}</span>`)).join(', ');
  };
  const relationText = (value) => relationIds(value).map((id) => (index.has(id) ? title(index.get(id)) : t.notLoaded)).join(', ') || '-';
  const urlLink = (value) => {
    if (!value || !/^https?:\/\//.test(value)) return '-';
    return `<a class="rel-link" href="${esc(value)}" target="_blank" rel="noopener noreferrer">${esc(value.replace(/^https?:\/\//, ''))}</a>`;
  };
  // The smaller arm against the target.
  const sampleCell = (row) => {
    if (!HAS_RESULT.has(row.fields.stage)) return '<span class="muted">-</span>';
    const progress = sampleProgress(row);
    if (progress == null) return `<span class="muted">${esc(t.noSample)}</span>`;
    const done = sampleReached(row);
    return `<span class="ex-sample"><span class="ex-bar${done ? ' done' : ''}"><span style="width:${(progress * 100).toFixed(1)}%"></span></span><span class="ex-sample-text">${esc(t.sampleOf(Math.round(progress * 100)))}</span></span>`;
  };
  // "+16.0% · p < 0.001", green or red only when significant.
  const resultCell = (row) => {
    if (!HAS_RESULT.has(row.fields.stage)) return '<span class="muted">-</span>';
    const result = testResult(row);
    if (!result || result.lift == null) return '<span class="muted">-</span>';
    const lift = Math.round(result.lift * 1000) / 10;
    const tone = result.significant ? (lift > 0 ? 'up' : 'down') : '';
    return `<span class="ex-result ${tone}"><strong>${esc(t.lift(lift))}</strong><span>${esc(t.pValue(result.p))}</span></span>`;
  };
  const iceCell = (row) => {
    const value = iceScore(row);
    return value == null ? '<span class="muted">-</span>' : `<span class="ex-ice">${esc(number.format(value))}</span>`;
  };
  const cell = (row, slug) => {
    const base = baseByKey(row.baseKey);
    const declared = fieldOf(base, slug);
    const value = row.fields[slug];
    if (!declared) return '-';
    if (declared.type === 'select') return badge(base, slug, value);
    if (declared.type === 'relation') return esc(relationText(value));
    if (declared.type === 'date') return esc(date(value));
    if (declared.type === 'url') return urlLink(value);
    if (declared.type === 'number' && PERCENT_FIELDS.has(slug)) return esc(value === '' || value == null ? '-' : `${number.format(Number(value))}%`);
    if (declared.type === 'number') return esc(value === '' || value == null ? '-' : number.format(Number(value)));
    if (declared.type === 'markdown') return esc(markdownText(value).slice(0, 140) || '-');
    return esc(safeDisplay(value));
  };
  return { locale, t, local, records, index, asOf, route, totals, title, peekUrl, date, number, pct, sampleCell, resultCell, iceCell, choiceText, badge, relationLinks, relationText, urlLink, cell };
}

const reasonTone = (reason) => ({ ready: 'positive', overrun: 'warning', stalled: 'warning', 'no-learning': 'active', draft: 'active' })[reason] || '';

// ── Overview ───────────────────────────────────────────────────────────────
export function overviewHtml(ctx) {
  const { t, records, asOf } = ctx;
  const metrics = overviewMetrics(records, asOf);
  const tile = (label, value, detail = '', tone = '') => `<div class="${tone}"><span title="${esc(label)}">${esc(label)}</span><strong>${esc(value)}</strong>${detail ? `<small title="${esc(detail)}">${esc(detail)}</small>` : ''}</div>`;
  const band = [
    tile(t.running, metrics.running, t.runningDetail(metrics.overrun), metrics.overrun ? 'tile-warning' : ''),
    tile(t.ready, metrics.ready, t.readyDetail(metrics.analyzing), metrics.ready ? 'tile-positive' : ''),
    tile(t.winRate, metrics.winRate == null ? '-' : `${metrics.winRate}%`, t.winDetail(metrics.shipped, metrics.decided), ''),
    tile(t.backlog, metrics.backlog, metrics.topIdea ? t.backlogDetail(ctx.number.format(iceScore(metrics.topIdea))) : '', ''),
  ].join('');

  const items = attentionItems(records, asOf);
  const why = (item) => {
    const row = item.record;
    if (item.reason === 'ready') { const r = testResult(row); return r ? `${t.lift(Math.round(r.lift * 1000) / 10)} · ${t.pValue(r.p)}` : ''; }
    if (item.reason === 'overrun' || item.reason === 'stalled') return t.pastEnd(daysBetween(row.fields['end-date'], asOf));
    if (item.reason === 'no-learning') return `${ctx.choiceText(baseByKey('experiments'), 'decision', row.fields.decision)} · ${ctx.date(row.fields['decided-on'])}`;
    return '';
  };
  const attention = items.length
    ? `<ul class="attention-list">${items.slice(0, 7).map((item) => `<li><a href="#/attention?peek=${encodeURIComponent(item.record.id)}"><span class="badge ${reasonTone(item.reason)}">${esc(t.reason[item.reason])}</span><span class="attention-title">${esc(ctx.title(item.record))}</span><span class="muted">${esc(why(item))}</span></a></li>`).join('')}</ul>${items.length > 7 ? `<a class="card-link" href="#/attention">${esc(t.seeAll(items.length))} →</a>` : ''}`
    : `<p class="muted">${esc(t.nothingWaiting)}</p>`;

  const feedRows = records.filter((row) => row.baseKey === 'learnings').sort((a, b) => String(b.fields['learned-on'] || '').localeCompare(String(a.fields['learned-on'] || ''))).slice(0, 6);
  const learnings = baseByKey('learnings');
  const feed = feedRows.length
    ? `<ul class="feed-list">${feedRows.map((row) => `<li><a href="${ctx.peekUrl(row)}"><span class="feed-title">${esc(ctx.title(row))}</span><span class="feed-meta">${ctx.badge(learnings, 'result', row.fields.result)}${ctx.badge(learnings, 'area', row.fields.area)}<span>${esc(ctx.date(row.fields['learned-on']))}</span></span></a></li>`).join('')}</ul><a class="card-link" href="#/learnings">${esc(t.allLearnings)} →</a>`
    : `<p class="muted">${esc(t.noLearnings)}</p>`;

  const experiments = records.filter((row) => row.baseKey === 'experiments').sort(byBoard);
  const base = baseByKey('experiments');
  const row = (item) => `<tr><td class="cell-primary"><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span class="ar-job">${esc(safeDisplay(item.fields.metric))}</span></td><td class="col-status">${ctx.badge(base, 'stage', item.fields.stage)}</td><td class="col-status">${ctx.badge(base, 'area', item.fields.area)}</td><td>${esc(safeDisplay(item.fields.owner))}</td><td class="ex-sample-col">${ctx.sampleCell(item)}</td><td class="ex-result-col">${ctx.resultCell(item)}</td><td class="ws-col-num">${ctx.iceCell(item)}</td></tr>`;
  const table = experiments.length
    ? `<table class="ws-table ex-experiments"><thead><tr><th>${esc(t.experiment)}</th><th class="col-status">${esc(t.stage)}</th><th class="col-status">${esc(t.area)}</th><th>${esc(t.owner)}</th><th class="ex-sample-col">${esc(t.sample)}</th><th class="ex-result-col">${esc(t.result)}</th><th class="ws-col-num">${esc(t.ice)}</th></tr></thead><tbody>${experiments.map(row).join('')}</tbody></table>`
    : `<div class="empty-state"><strong>${esc(t.empty)}</strong><span>${esc(t.askForExperiments)}</span></div>`;

  return { band, attention, attentionCount: items.length, feed, experimentTable: table, metrics };
}

// ── Lists ──────────────────────────────────────────────────────────────────
// Which columns each table shows, chosen for what people scan for — not the
// declaration order. In the narrow split queue only the first two survive.
const COLUMNS = {
  experiments: ['name', 'stage', ':result', ':sample', 'area', 'owner', ':ice'],
  readings: ['title', 'experiment', 'control-visitors', 'variant-visitors', 'written-by', 'recorded-on'],
  learnings: ['title', 'result', 'area', 'learned-on', 'applies-to'],
  reviews: ['title', 'status', 'period-end', 'win-rate', 'headline'],
};

export function tableHtml(ctx, baseKey, rows) {
  const { t } = ctx;
  if (baseKey === 'attention') {
    const head = `<th>${esc(t.item)}</th><th class="col-status">${esc(t.whyHere)}</th><th>${esc(t.table)}</th><th>${esc(t.owner)}</th>`;
    const body = rows.map((item) => `<tr data-record="${esc(item.record.id)}"${item.record.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}><td class="cell-primary">${esc(ctx.title(item.record))}</td><td class="col-status"><span class="badge ${reasonTone(item.reason)}">${esc(t.reason[item.reason])}</span></td><td>${esc(ctx.local(baseByKey(item.record.baseKey).localizedName))}</td><td>${esc(ownerOf(ctx.records, item.record) || '-')}</td></tr>`).join('');
    return `<table class="ws-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }
  const base = baseByKey(baseKey);
  const columns = COLUMNS[baseKey];
  const labels = { ':result': t.result, ':sample': t.sample, ':ice': t.ice };
  const label = (slug) => labels[slug] || ctx.local(fieldOf(base, slug).localizedName);
  const klass = (slug) => (slug === base.primary ? 'cell-primary'
    : slug === ':ice' || slug === 'win-rate' || fieldOf(base, slug)?.type === 'number' ? 'ws-col-num'
      : slug === ':sample' ? 'ex-sample-col'
        : slug === ':result' ? 'ex-result-col'
          : slug === base.status || fieldOf(base, slug)?.type === 'select' ? 'col-status'
            : fieldOf(base, slug)?.type === 'date' ? 'ws-col-narrow' : '');
  const computed = (row, slug) => {
    if (slug === ':result') return ctx.resultCell(row);
    if (slug === ':sample') return ctx.sampleCell(row);
    if (slug === ':ice') return ctx.iceCell(row);
    return '';
  };
  const ordered = baseKey === 'experiments' ? [...rows].sort(byBoard) : rows;
  const head = columns.map((slug) => `<th class="${klass(slug)}">${esc(label(slug))}</th>`).join('');
  const body = ordered.map((row) => `<tr data-record="${esc(row.id)}"${row.id === ctx.route.selectedId ? ' class="ws-selected"' : ''}>${columns.map((slug) => `<td class="${klass(slug)}">${slug.startsWith(':') ? computed(row, slug) : ctx.cell(row, slug)}</td>`).join('')}</tr>`).join('');
  return `<table class="ws-table table-${baseKey}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

// ── Detail ─────────────────────────────────────────────────────────────────
// Shown once in the experiment's headline, not again as facts.
const HEADLINE_FIELDS = ['control-visitors', 'control-conversions', 'variant-visitors', 'variant-conversions', 'sample-target', 'impact', 'confidence', 'ease', 'ice'];

export function detailHtml(ctx, row, attentionReason) {
  const base = baseByKey(row.baseKey);
  const { t } = ctx;
  const long = (item) => ['longtext', 'markdown'].includes(item.type);
  const hidden = new Set([base.primary, base.status, ...(row.baseKey === 'experiments' ? HEADLINE_FIELDS : [])]);
  const facts = base.fields.filter((item) => !hidden.has(item.slug) && !long(item));
  const value = (item) => {
    const raw = row.fields[item.slug];
    if (item.type === 'relation') return ctx.relationLinks(raw);
    if (item.type === 'select') return ctx.badge(base, item.slug, raw);
    if (item.type === 'url') return ctx.urlLink(raw);
    if (item.type === 'date') return esc(ctx.date(raw));
    if (item.type === 'number') return esc(ctx.cell(row, item.slug));
    return esc(safeDisplay(raw));
  };
  const hasValue = (item) => (item.type === 'relation' ? relationIds(row.fields[item.slug]).length > 0 : row.fields[item.slug] != null && row.fields[item.slug] !== '');
  const factRows = facts.filter(hasValue)
    .map((item) => `<div class="field-row"><span>${esc(ctx.local(item.localizedName))}</span><strong>${value(item)}</strong></div>`).join('');
  const sections = base.fields.filter((item) => long(item) && row.fields[item.slug])
    .map((item) => `<section class="detail-section${item.slug === 'body' ? ' report-body' : ''}"><h3>${esc(ctx.local(item.localizedName))}</h3><div class="md">${renderMarkdown(row.fields[item.slug])}</div></section>`).join('');
  let reason = attentionReason;
  if (!reason && row.baseKey === 'experiments') reason = isReady(row) ? 'ready' : isOverrun(row, ctx.asOf) ? 'overrun' : isStalled(row, ctx.asOf) ? 'stalled' : missingLearning(ctx.records, row) ? 'no-learning' : '';
  const why = reason ? `<p class="why"><span class="badge ${reasonTone(reason)}">${esc(t.reason[reason])}</span></p>` : '';
  const head = row.baseKey === 'experiments' ? experimentHeadline(ctx, row) : '';
  const order = row.baseKey === 'reviews' ? `${sections}<div class="detail-fields">${factRows}</div>` : `${head}${sections}<div class="detail-fields">${factRows}</div>`;
  return `<h2>${esc(ctx.title(row))}</h2>${why}<div class="detail-badge">${ctx.badge(base, base.status, row.fields[base.status])}</div>${order}${relatedHtml(ctx, row)}`;
}

/** The two arms side by side, the lift and p-value, the sample, and what the rule proposes. */
function experimentHeadline(ctx, row) {
  const { t } = ctx;
  const f = row.fields;
  const result = HAS_RESULT.has(f.stage) ? testResult(row) : null;
  const meta = [f.owner, f.metric, f['end-date'] ? t.endsOn(ctx.date(f['end-date'])) : ''].filter(Boolean).map((item) => esc(safeDisplay(item))).join(' · ');
  const ice = iceScore(row);
  const iceLine = ice == null ? '' : `<div class="ex-ice-line"><span>ICE <strong>${esc(ctx.number.format(ice))}</strong></span><span>Impact ${esc(safeDisplay(f.impact))}</span><span>Confidence ${esc(safeDisplay(f.confidence))}</span><span>Ease ${esc(safeDisplay(f.ease))}</span></div>`;
  if (!result) return `<section class="hc-head"><div class="hc-numbers"><span class="hc-meta ar-meta">${meta}</span></div>${iceLine}</section>`;
  const arm = (label, users, conversions, rate, winner) => `<div class="ar-card${winner ? ' win' : ''}"><span class="muted">${esc(label)}</span><strong>${esc(ctx.pct(rate))}</strong><small>${esc(t.conversions(ctx.number.format(conversions)))} · ${esc(t.users(ctx.number.format(users)))}</small></div>`;
  const lift = Math.round(result.lift * 1000) / 10;
  const verdict = `<div class="ar-card ${result.significant ? (lift > 0 ? 'win' : 'bad') : ''}"><span class="muted">${esc(t.result)}</span><strong>${esc(t.lift(lift))}</strong><small>${esc(t.pValue(result.p))} · ${esc(result.significant ? t.significant : t.notSignificant)}</small></div>`;
  const next = proposal(row);
  const early = next === 'wait' && result.significant;
  const rule = next ? `<div class="ex-proposal${next === 'wait' ? '' : ` ${next}`}"><span class="muted">${esc(t.proposes)}</span><strong>${esc(t.proposal[next])}</strong>${early ? `<span class="ex-peek">${esc(t.peeking)}</span>` : ''}</div>` : '';
  return `<section class="hc-head"><div class="hc-numbers"><span class="hc-meta ar-meta">${meta}</span></div>
    <div class="ar-cards">${arm(t.control, f['control-visitors'], f['control-conversions'], result.controlRate, false)}${arm(t.variant, f['variant-visitors'], f['variant-conversions'], result.variantRate, result.significant && lift > 0)}${verdict}</div>
    ${ctx.sampleCell(row)}${rule}${iceLine}</section>`;
}

function relatedHtml(ctx, row) {
  const { t, records } = ctx;
  if (row.baseKey !== 'experiments') return '';
  const learnings = baseByKey('learnings');
  const learningRows = linkedFrom(records, 'learnings', 'experiment', row.id);
  const learningList = learningRows.length ? `<section class="detail-section"><h3>${esc(t.learnings)}</h3><ul class="related-list">${learningRows.map((item) => `<li><a href="${ctx.peekUrl(item)}">${esc(ctx.title(item))}</a><span>${esc(ctx.date(item.fields['learned-on']))} ${ctx.badge(learnings, 'result', item.fields.result)}</span></li>`).join('')}</ul></section>` : '';
  const timeline = linkedFrom(records, 'readings', 'experiment', row.id).sort((a, b) => String(b.fields['recorded-on'] || '').localeCompare(String(a.fields['recorded-on'] || '')));
  const history = timeline.length ? `<section class="detail-section"><h3>${esc(t.history)}</h3><ol class="timeline">${timeline.map((item) => {
    const r = testResult(item);
    return `<li><div class="timeline-head"><a href="${ctx.peekUrl(item)}"><strong>${esc(ctx.title(item))}</strong></a><span class="muted">${esc(ctx.date(item.fields['recorded-on']))} · ${esc(safeDisplay(item.fields['written-by']))}</span></div><p>${r ? `${esc(ctx.pct(r.controlRate))} → ${esc(ctx.pct(r.variantRate))} · ${esc(t.lift(Math.round(r.lift * 1000) / 10))} · ${esc(t.pValue(r.p))}` : esc(safeDisplay(item.fields.notes))}</p></li>`;
  }).join('')}</ol></section>` : '';
  return learningList + history;
}
