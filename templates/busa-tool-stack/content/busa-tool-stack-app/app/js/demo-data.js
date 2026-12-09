// Sample rows for one fictional company: Quillstack, a 42-person AI startup, on
// Monday 2026-12-07. `scripts/sync-content.mjs` writes these into
// `content/<base>/records.ndjson` (what a fresh install opens on), and
// `?demo=1` reads the same rows, so the two never tell different stories.
// Every company, person, tool name and price below is fictional. Money is in
// US dollars.
//
// Relation values name another row's `key`. Install turns them into real record
// ids; the demo provider does the same, so the app always resolves ids itself.
//
// Each tool's monthly cost equals its latest charge (a yearly charge divided by
// twelve); the unit test checks it.

const BILLING = 'Billing agent · Claude Code';
const P = { hana: 'Hana Kim', marcus: 'Marcus Lee', sofia: 'Sofia Reyes', liam: 'Liam Ortiz', priya: 'Priya Shah' };
const CARD = { ops: 'Ops card ••4421', eng: 'Engineering card ••7310', mkt: 'Marketing card ••0952' };
const src = (path) => `https://data.example.com/${path}`;

// [key, name, category, plan, owner, billing, seats paid, seats used, monthly $, budget $,
//  renews, auto-renew, notice days, overlap group, status, card, summary]
const TOOLS = [
  ['tl-cortex-chat', 'Cortex Chat', 'ai', 'Team', P.hana, 'annual', 40, 38, 1200, null, '2027-03-01', 'yes', 30, 'AI chat', 'active', CARD.ops, 'The company-wide AI assistant; 38 of 40 seats used in the last 30 days.'],
  ['tl-parlance', 'Parlance AI', 'ai', 'Business', P.hana, 'monthly', 15, 6, 450, null, '2026-12-20', 'yes', 0, 'AI chat', 'active', CARD.ops, 'Bought by the sales team in the spring; only 6 of 15 seats used, and Cortex Chat does the same job.'],
  ['tl-cortex-api', 'Cortex API', 'ai-api', 'Pay as you go', P.marcus, 'usage', null, null, 7400, 6000, '', 'no', null, '', 'active', CARD.eng, 'November came in at $7,400 against a $6,000 budget after the support agent moved to the larger model.'],
  ['tl-vectorly', 'Vectorly API', 'ai-api', 'Pay as you go', P.marcus, 'usage', null, null, 900, 1500, '', 'no', null, '', 'active', CARD.eng, 'Embeddings for search; well inside budget.'],
  ['tl-forgehub', 'Forgehub', 'dev', 'Team', P.marcus, 'monthly', 32, 30, 128, null, '2026-12-28', 'yes', 0, '', 'active', CARD.eng, 'Code hosting; two seats belong to people who left in October.'],
  ['tl-tabline', 'Tabline', 'dev', 'Business', P.marcus, 'annual', 25, 24, 1000, null, '2027-01-15', 'yes', 30, '', 'active', CARD.eng, 'The AI code editor; nearly every seat used. Renewal approved.'],
  ['tl-trackwise', 'Trackwise', 'dev', 'Standard', P.marcus, 'annual', 30, 29, 240, null, '2027-06-01', 'yes', 30, '', 'active', CARD.eng, 'Issue tracking for every team.'],
  ['tl-canvasly', 'Canvasly', 'design', 'Organization', P.sofia, 'annual', 12, 5, 540, null, '2027-01-10', 'yes', 21, '', 'active', CARD.ops, 'Twelve seats bought for a rebrand that ended in August; five used now.'],
  ['tl-pagewell', 'Pagewell', 'productivity', 'Plus', P.hana, 'monthly', 40, 22, 400, null, '2026-12-31', 'yes', 0, 'Docs', 'active', CARD.ops, 'The company wiki; engineers moved their docs into the repo, so only 22 seats are used.'],
  ['tl-leafnote', 'Leafnote', 'productivity', 'Team', P.hana, 'monthly', 10, 2, 100, null, '2026-12-31', 'yes', 0, 'Docs', 'active', CARD.ops, 'A second docs tool two people still use for meeting notes.'],
  ['tl-huddle', 'Huddle', 'productivity', 'Pro', P.hana, 'annual', 42, 41, 367, null, '2027-05-01', 'yes', 30, '', 'active', CARD.ops, 'Team chat.'],
  ['tl-meetloop', 'Meetloop', 'productivity', 'Pro', P.hana, 'monthly', 10, 3, 150, null, '2026-12-26', 'yes', 0, '', 'active', CARD.ops, 'Video calls; most meetings moved to the calls built into the office suite.'],
  ['tl-officium', 'Officium Suite', 'productivity', 'Business', P.hana, 'annual', 42, 42, 504, null, '2027-08-01', 'yes', 30, '', 'active', CARD.ops, 'Email, calendar and files for everyone.'],
  ['tl-pipewise', 'Pipewise CRM', 'sales', 'Professional', P.priya, 'annual', 6, 6, 540, null, '2027-04-01', 'yes', 60, '', 'active', CARD.ops, 'The CRM; every seat used.'],
  ['tl-leadhound', 'Leadhound', 'sales', 'Basic', P.priya, 'monthly', 5, 2, 245, null, '2026-12-15', 'yes', 0, '', 'active', CARD.ops, 'Prospect lists; two of five seats used since the SDR team shrank.'],
  ['tl-clipcast', 'Clipcast', 'marketing', 'Business', P.liam, 'monthly', 8, 1, 120, null, '2026-12-22', 'yes', 0, '', 'active', CARD.mkt, 'Screen recordings; one person still uses it.'],
  ['tl-lockbox', 'Lockbox Teams', 'security', 'Teams', P.marcus, 'annual', 40, 39, 160, null, '2027-02-01', 'yes', 30, '', 'active', CARD.eng, 'Password manager; required for everyone.'],
  ['tl-shipyard', 'Shipyard', 'dev', 'Pro', P.marcus, 'usage', null, null, 380, 400, '', 'no', null, '', 'active', CARD.eng, 'Hosting for the web app; close to budget.'],
  ['tl-pixelmint', 'Pixelmint', 'design', 'Studio', P.sofia, 'monthly', 3, 0, 90, null, '2026-12-12', 'no', 0, '', 'cancelling', CARD.mkt, 'Image generation; cancelled, runs out on Dec 12.'],
];

const tools = TOOLS.map(([key, name, category, plan, owner, billing, paid, used, cost, budget, renews, autoRenew, notice, group, status, , summary]) => {
  const fields = { name, category, plan, owner, billing, 'monthly-cost': cost, 'auto-renew': autoRenew, status, summary };
  if (paid != null) Object.assign(fields, { 'seats-paid': paid, 'seats-active': used });
  if (budget != null) fields['monthly-budget'] = budget;
  if (renews) fields['renewal-date'] = renews;
  if (notice != null) fields['notice-days'] = notice;
  if (group) fields['overlap-group'] = group;
  return { key, fields };
});

// The latest charge for every tool: a yearly charge on its last renewal, a
// monthly charge on Dec 1, a usage invoice for November on Dec 2.
const yearBefore = (iso) => `${Number(iso.slice(0, 4)) - 1}${iso.slice(4)}`;
const charges = TOOLS.map(([key, name, , , , billing, , , cost, , renews, , , , , card]) => {
  const annual = billing === 'annual';
  const date = annual ? yearBefore(renews) : billing === 'usage' ? '2026-12-02' : '2026-12-01';
  return { key: `ch-${key.slice(3)}`, fields: {
    title: `${name.toUpperCase()} ${annual ? 'ANNUAL' : billing === 'usage' ? 'USAGE NOV' : 'MONTHLY'}`,
    tool: key, 'charged-on': date, amount: annual ? cost * 12 : cost, covers: annual ? 'year' : 'month', card,
    'written-by': BILLING, writer: 'agent', notes: annual ? `Annual plan, renews ${renews}. Source: card statement.` : 'Source: card statement.', 'source-url': src(`charges/${key}/${date}`),
  } };
});
// The month before for the usage-billed APIs, to show the trend.
charges.push(
  { key: 'ch-cortex-api-oct', fields: { title: 'CORTEX API USAGE OCT', tool: 'tl-cortex-api', 'charged-on': '2026-11-02', amount: 5900, covers: 'month', card: CARD.eng, 'written-by': BILLING, writer: 'agent', notes: 'October usage. Source: vendor invoice.', 'source-url': src('charges/tl-cortex-api/2026-11-02') } },
  { key: 'ch-vectorly-oct', fields: { title: 'VECTORLY API USAGE OCT', tool: 'tl-vectorly', 'charged-on': '2026-11-02', amount: 820, covers: 'month', card: CARD.eng, 'written-by': BILLING, writer: 'agent', notes: 'October usage. Source: vendor invoice.', 'source-url': src('charges/tl-vectorly/2026-11-02') } },
);
// Two charges nobody has claimed.
charges.push(
  { key: 'ch-unknown-writesmith', fields: { title: 'WRITESMITH* SUBSCR', 'charged-on': '2026-12-02', amount: 49, covers: 'month', card: CARD.mkt, 'written-by': BILLING, writer: 'agent', notes: 'No tool on the list matches this merchant. Looks like an AI writing tool on the marketing card.' } },
  { key: 'ch-unknown-transcribr', fields: { title: 'TRANSCRIBR.IO', 'charged-on': '2026-11-25', amount: 20, covers: 'month', card: CARD.ops, 'written-by': BILLING, writer: 'agent', notes: 'No tool on the list matches this merchant. Looks like a meeting-transcription tool.' } },
);

const decisions = [
  { key: 'dec-parlance', fields: { title: 'Cancel Parlance AI; move its six users to Cortex Chat', tool: 'tl-parlance', action: 'cancel', status: 'proposed', 'saving-per-year': 5400, 'act-by': '2026-12-20', owner: P.hana, 'proposed-by': BILLING, reason: '6 of 15 seats used; Cortex Chat already covers everyone and has 2 free seats. Cancelling before Dec 20 saves $450 a month.' } },
  { key: 'dec-canvasly', fields: { title: 'Cut Canvasly from 12 seats to 6 at renewal', tool: 'tl-canvasly', action: 'downsize', status: 'proposed', 'saving-per-year': 3240, 'act-by': '2026-12-20', owner: P.sofia, 'proposed-by': BILLING, reason: '5 seats used since the rebrand ended; six leaves one spare. Notice is 21 days before the Jan 10 renewal.' } },
  { key: 'dec-tabline', fields: { title: 'Renew Tabline for another year', tool: 'tl-tabline', action: 'renew', status: 'approved', 'saving-per-year': 0, 'act-by': '2026-12-16', owner: P.marcus, 'proposed-by': BILLING, reason: '24 of 25 seats used every week; approved by Marcus on Dec 3.' } },
  { key: 'dec-clipcast', fields: { title: 'Cancel Clipcast', tool: 'tl-clipcast', action: 'cancel', status: 'proposed', 'saving-per-year': 1440, 'act-by': '2026-12-22', owner: P.liam, 'proposed-by': BILLING, reason: 'One active user of eight; the office suite records screens too.' } },
  { key: 'dec-leafnote', fields: { title: 'Cancel Leafnote; move meeting notes to Pagewell', tool: 'tl-leafnote', action: 'cancel', status: 'proposed', 'saving-per-year': 1200, 'act-by': '2026-12-31', owner: P.hana, 'proposed-by': BILLING, reason: 'Two people use it for notes Pagewell already holds.' } },
  { key: 'dec-pixelmint', fields: { title: 'Cancel Pixelmint', tool: 'tl-pixelmint', action: 'cancel', status: 'done', 'saving-per-year': 1080, 'act-by': '2026-11-30', owner: P.sofia, 'proposed-by': BILLING, reason: 'No use since October; cancelled by Sofia on Nov 28.' } },
];

const reviews = [
  { key: 'rev-oct', fields: { title: 'October 2026', status: 'final', 'period-start': '2026-10-01', 'period-end': '2026-10-31', headline: 'Spend steady at about $13.6K a month; the AI API is the only line growing.', 'monthly-spend': 13560, 'idle-cost': 1210, 'savings-proposed': 1080, 'written-by': BILLING,
    body: '**Monthly spend: $13,560.** Idle seats: **$1,210 a month**.\n\n**Growing**\n- **Cortex API** — $5,900, up from $4,800.\n\n**Proposed**\n- Cancel **Pixelmint** (no use since October) — $1,080 a year.' } },
  { key: 'rev-nov', fields: { title: 'November 2026', status: 'draft', 'period-start': '2026-11-01', 'period-end': '2026-11-30', headline: 'Cortex API ran $1,400 over budget; $11,280 a year of savings is waiting on four decisions, and two charges nobody recognises appeared.', 'monthly-spend': 14824, 'idle-cost': 1331, 'savings-proposed': 11280, 'written-by': BILLING,
    body: '**Monthly spend: $14,824** across 18 tools, up from $13,560 — almost all of it the Cortex API. Idle seats cost **$1,331 a month**.\n\n**Charges nobody recognises**\n- **WRITESMITH SUBSCR** — $49 on the marketing card, Dec 2.\n- **TRANSCRIBR.IO** — $20 on the ops card, Nov 25.\n\n**Notice closing in the next 14 days, no decision yet**\n- **Leadhound** — renews Dec 15; 2 of 5 seats used.\n- **Parlance AI** — renews Dec 20; 6 of 15 seats used; Cortex Chat does the same job. Proposed: cancel, $5,400 a year.\n- **Canvasly** — notice by Dec 20 for the Jan 10 renewal; 5 of 12 seats used. Proposed: cut to 6, $3,240 a year.\n\n**Over budget**\n- **Cortex API** — $7,400 against $6,000 after the support agent moved to the larger model.\n\n**Idle seats**\n- Pagewell (18 idle), Meetloop (7), Clipcast (7).\n\n**Doing the same job**\n- Pagewell and Leafnote (docs) — proposed: cancel Leafnote, $1,200 a year.\n\n**Savings on the table: $11,280 a year.**' } },
];

export const demoRecords = {
  tools,
  charges,
  decisions,
  reviews,
};
