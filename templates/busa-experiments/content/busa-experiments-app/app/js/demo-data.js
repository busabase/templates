// Sample rows for one fictional company: Lumora, an AI meeting-notes app with a
// free plan and a four-person growth team, on Monday 2026-11-30.
// `scripts/sync-content.mjs` writes these into `content/<base>/records.ndjson`
// (what a fresh install opens on), and `?demo=1` reads the same rows, so the
// two never tell different stories. Every company, person and number below is
// fictional.
//
// Relation values name another row's `key`. Install turns them into real record
// ids; the demo provider does the same, so the app always resolves ids itself.
//
// Each experiment's four counts equal its latest reading, its ICE is the
// average of impact, confidence and ease, and each learning's result matches
// the test result; the unit test checks all three.

const ANALYTICS = 'Analytics agent · Claude Code';
const GROWTH = 'Growth agent · Claude Code';
const P = { maya: 'Maya Chen', theo: 'Theo Grant', priya: 'Priya Nair', sam: 'Sam Ortiz' };
const src = (path) => `https://data.example.com/${path}`;

// [key, name, area, owner, stage, metric, impact, confidence, ease, start, end, users per arm,
//  control users, control conversions, variant users, variant conversions, decision, decided on, hypothesis, summary]
const EXPERIMENTS = [
  ['exp-checklist', 'Three-step onboarding checklist', 'activation', P.maya, 'running', 'Activated within 7 days', 8, 7, 6, '2026-11-09', '2026-12-07', 4000, 4120, 1030, 4080, 1183, null, null,
    'If we show new workspaces a three-step checklist (connect calendar, record a meeting, share notes), then 7-day activation will rise, because most new users never connect a calendar.', 'Both arms passed 4,000 users on Nov 29; the checklist is ahead 25.0% → 29.0%. Ready to call.'],
  ['exp-annual-default', 'Default the pricing toggle to annual', 'monetization', P.theo, 'running', 'Paid conversion from the pricing page', 7, 6, 9, '2026-11-02', '2026-12-04', 3000, 2210, 88, 2190, 97, null, null,
    'If the pricing page opens on annual prices, then more visitors will buy, because the monthly price anchors them on the higher number.', 'About three quarters of the sample; the difference is small so far.'],
  ['exp-google-signup', 'One-click Google sign-up above the fold', 'acquisition', P.priya, 'running', 'Sign-up rate from the homepage', 6, 7, 8, '2026-11-16', '2026-12-14', 5000, 2400, 432, 2390, 478, null, null,
    'If Google sign-up is the first button on the homepage, then more visitors will sign up, because most of our users already sign in with Google.', 'Under half the sample; ahead early, which is not a result yet.'],
  ['exp-referral-credit', '$10 credit for every referral', 'referral', P.theo, 'running', 'Users who send at least one invite', 6, 5, 6, '2026-11-12', '2026-12-10', 2500, 1800, 54, 1820, 71, null, null,
    'If every referral earns $10 of credit, then more users will invite someone, because the free plan runs out of minutes.', '72% of the sample.'],
  ['exp-day3-email', 'Day-3 email with the template gallery', 'retention', P.sam, 'running', 'Active in week 2', 5, 6, 9, '2026-11-05', '2026-11-26', 6000, 5100, 1530, 5080, 1590, null, null,
    'If the day-3 email shows the template gallery, then more users will come back in week 2, because templates make the second meeting faster.', 'Planned to end Nov 26 but sign-ups slowed over the holiday; 85% of the sample.'],
  ['exp-trial-14', '14-day trial instead of 7', 'monetization', P.theo, 'analyzing', 'Trial-to-paid conversion', 7, 5, 8, '2026-10-12', '2026-11-09', 3000, 3050, 214, 3020, 229, null, null,
    'If the Pro trial lasts 14 days, then more trials will convert, because many teams only meet weekly.', 'Ended Nov 9 with no clear difference; nobody has written up the decision.'],
  ['exp-summary-paywall', 'AI summary paywall after three uses', 'monetization', P.priya, 'analyzing', 'Free-to-paid conversion in 14 days', 8, 6, 7, '2026-10-26', '2026-11-23', 4000, 4010, 160, 4030, 222, null, null,
    'If free users get three AI summaries and then hit a paywall, then more will upgrade, because the summary is the feature they value most.', 'Ended Nov 23; 4.0% → 5.5%. Checking for a drop in week-2 activity before deciding.'],
  ['exp-homepage-video', 'Product video on the homepage', 'acquisition', P.priya, 'decided', 'Sign-up rate from the homepage', 6, 5, 6, '2026-09-14', '2026-10-12', 5000, 5200, 468, 5150, 474, 'kill', '2026-10-20',
    'If the homepage opens with a 60-second product video, then more visitors will sign up, because the product is easier to show than describe.', 'No difference (9.0% vs 9.2%); removed to keep the page fast.'],
  ['exp-invite-step', 'Invite teammates during onboarding', 'activation', P.maya, 'decided', 'Activated within 7 days', 8, 6, 7, '2026-09-28', '2026-10-24', 3500, 3600, 792, 3580, 931, 'ship', '2026-10-28',
    'If onboarding asks new users to invite their teammates, then more workspaces will activate, because notes are worth more when shared.', 'Shipped Oct 28: 22.0% → 26.0% activation.'],
  ['exp-quota-nudge', 'Nudge at 80% of the free quota', 'monetization', P.theo, 'decided', 'Free-to-paid conversion in 14 days', 7, 7, 8, '2026-10-13', '2026-11-06', 4000, 4100, 164, 4080, 228, 'ship', '2026-11-10',
    'If users see an upgrade nudge when they reach 80% of their free minutes, then more will upgrade, because running out mid-meeting is the worst moment to ask.', 'Shipped Nov 10: 4.0% → 5.6%.'],
  ['exp-seat-price', 'Show the per-seat price only', 'monetization', P.theo, 'decided', 'Paid conversion from the pricing page', 5, 5, 9, '2026-10-05', '2026-10-30', 3000, 3100, 155, 3060, 107, 'kill', '2026-11-04',
    'If the pricing page shows only the per-seat price, then more teams will buy, because the total looks expensive for large teams.', 'Conversion fell 5.0% → 3.5%; buyers wanted the total.'],
  ['exp-template-gallery', 'Template gallery on the empty state', 'activation', P.maya, 'decided', 'Activated within 7 days', 6, 6, 7, '2026-10-19', '2026-11-14', 4000, 4050, 1053, 4030, 1088, 'iterate', '2026-11-18',
    'If an empty workspace shows a template gallery, then more users will record a first meeting, because a blank page is intimidating.', 'Slightly ahead but not significant; the gallery will be rebuilt around meeting types and tested again.'],
  ['exp-weekly-digest', 'Weekly digest email', 'retention', P.sam, 'decided', 'Active in week 4', 6, 7, 8, '2026-09-01', '2026-09-29', 5000, 5100, 2040, 5080, 2184, 'ship', '2026-10-06',
    'If users get a Monday digest of last week’s meetings and open action items, then more will stay active, because action items are what people come back for.', 'Shipped Oct 6: 40.0% → 43.0% active in week 4.'],
  ['exp-chrome-ext', 'Chrome extension prompt after the first meeting', 'activation', P.maya, 'queued', 'Second meeting recorded within 7 days', 7, 6, 7, '', '', 4000, null, null, null, null, null, null,
    'If users are offered the Chrome extension right after their first meeting, then more will record a second, because the extension joins meetings automatically.', 'Next in line for activation once the checklist is called.'],
  ['exp-case-studies', 'Customer stories on the pricing page', 'monetization', P.priya, 'queued', 'Paid conversion from the pricing page', 5, 6, 8, '', '', 3000, null, null, null, null, null, null,
    'If the pricing page shows three customer stories, then more visitors will buy, because buyers want proof from teams like theirs.', 'Waiting for the annual-default test to free the pricing page.'],
  ['exp-sso-team', 'SSO on the Team plan', 'monetization', P.theo, 'queued', 'Team-plan upgrades', 6, 5, 4, '', '', 2500, null, null, null, null, null, null,
    'If SSO is included in the Team plan, then more mid-size companies will upgrade, because IT blocks tools without SSO.', 'Needs engineering time in January.'],
  ['exp-slack-bot', 'Meeting summaries posted to Slack', 'retention', P.sam, 'idea', 'Active in week 4', 8, 4, 3, '', '', null, null, null, null, null, null, null,
    'If summaries are posted to the team’s Slack channel, then more users will stay active, because they see value without opening the app.', 'Idea from three customer interviews; big build.'],
];

const experiments = EXPERIMENTS.map(([key, name, area, owner, stage, metric, impact, confidence, ease, start, end, target, cv, cc, vv, vc, decision, decidedOn, hypothesis, summary]) => {
  const fields = { name, area, owner, stage, hypothesis, metric, impact, confidence, ease, ice: Math.round(((impact + confidence + ease) / 3) * 10) / 10, summary };
  if (start) fields['start-date'] = start;
  if (end) fields['end-date'] = end;
  if (target != null) fields['sample-target'] = target;
  if (cv != null) Object.assign(fields, { 'control-visitors': cv, 'control-conversions': cc, 'variant-visitors': vv, 'variant-conversions': vc });
  if (decision) Object.assign(fields, { decision, 'decided-on': decidedOn, 'decided-by': owner });
  return { key, fields };
});

// Readings for the experiments still in flight: three each, the last one equal
// to the experiment's counts. [experiment, dates, share of the final counts]
const READINGS = [
  ['exp-checklist', ['2026-11-15', '2026-11-22', '2026-11-29'], [0.3, 0.65, 1]],
  ['exp-annual-default', ['2026-11-15', '2026-11-22', '2026-11-29'], [0.35, 0.7, 1]],
  ['exp-google-signup', ['2026-11-20', '2026-11-25', '2026-11-29'], [0.3, 0.65, 1]],
  ['exp-referral-credit', ['2026-11-18', '2026-11-24', '2026-11-29'], [0.3, 0.65, 1]],
  ['exp-day3-email', ['2026-11-12', '2026-11-22', '2026-11-29'], [0.35, 0.75, 1]],
  ['exp-trial-14', ['2026-10-22', '2026-11-01', '2026-11-09'], [0.35, 0.7, 1]],
  ['exp-summary-paywall', ['2026-11-05', '2026-11-15', '2026-11-23'], [0.35, 0.7, 1]],
];
const byKey = new Map(experiments.map((row) => [row.key, row]));
const readings = READINGS.flatMap(([experiment, dates, shares]) => {
  const f = byKey.get(experiment).fields;
  return dates.map((date, index) => {
    const share = shares[index];
    const at = (slug) => Math.round(f[slug] * share);
    const counts = { 'control-visitors': at('control-visitors'), 'control-conversions': at('control-conversions'), 'variant-visitors': at('variant-visitors'), 'variant-conversions': at('variant-conversions') };
    return { key: `rd-${experiment.slice(4)}-${index + 1}`, fields: {
      title: `${f.name}: ${counts['control-visitors'].toLocaleString('en-US')} / ${counts['variant-visitors'].toLocaleString('en-US')} users`,
      experiment, 'recorded-on': date, ...counts, 'written-by': ANALYTICS, writer: 'agent',
      notes: share === 1 && f['end-date'] && date >= f['end-date'] ? 'Final reading at the planned end. Source: product analytics, experiment dashboard.' : 'Source: product analytics, experiment dashboard.',
      'source-url': src(`experiments/${experiment}/${date}`),
    } };
  });
});

const learnings = [
  { key: 'lrn-digest', fields: { title: 'A Monday digest of action items keeps people coming back', experiment: 'exp-weekly-digest', area: 'retention', result: 'won', 'learned-on': '2026-10-06', insight: 'Week-4 activity rose from 40.0% to 43.0% (p < 0.01). Clicks went to open action items, not to the meeting list.', 'applies-to': 'Day-3 email; Slack summaries', 'written-by': GROWTH } },
  { key: 'lrn-video', fields: { title: 'A homepage video does not move sign-ups', experiment: 'exp-homepage-video', area: 'acquisition', result: 'flat', 'learned-on': '2026-10-20', insight: '9.0% vs 9.2%, not significant over 5,000 users per arm. Only 11% of visitors pressed play.', 'applies-to': 'Pricing page; onboarding', 'written-by': GROWTH } },
  { key: 'lrn-invite', fields: { title: 'Asking for teammates early lifts activation', experiment: 'exp-invite-step', area: 'activation', result: 'won', 'learned-on': '2026-10-28', insight: 'Activation rose from 22.0% to 26.0% (p < 0.001). Workspaces with a second member record twice as many meetings.', 'applies-to': 'Referral credit; checklist', 'written-by': GROWTH } },
  { key: 'lrn-seat', fields: { title: 'Buyers want the total price, not only the per-seat price', experiment: 'exp-seat-price', area: 'monetization', result: 'lost', 'learned-on': '2026-11-04', insight: 'Pricing-page conversion fell from 5.0% to 3.5% (p < 0.01). Support heard “how much will this cost us?” twice as often.', 'applies-to': 'Annual default; Team plan page', 'written-by': GROWTH } },
  { key: 'lrn-quota', fields: { title: 'Ask for the upgrade before the quota runs out', experiment: 'exp-quota-nudge', area: 'monetization', result: 'won', 'learned-on': '2026-11-10', insight: 'Free-to-paid rose from 4.0% to 5.6% (p < 0.001) with no rise in churn the following week.', 'applies-to': 'AI summary paywall', 'written-by': GROWTH } },
];

const reviews = [
  { key: 'rev-nov-22', fields: { title: 'Week of Nov 16 – Nov 22', status: 'final', 'period-start': '2026-11-16', 'period-end': '2026-11-22', headline: 'Six tests running; the quota nudge is shipped and the template gallery goes back for a rebuild.', 'running-count': 6, 'ready-count': 0, 'decided-count': 6, 'win-rate': 50, 'written-by': GROWTH,
    body: '**6 running · 0 ready to call · win rate this quarter 50% (3 of 6).**\n\n**Decided**\n- **Template gallery** — iterate: slightly ahead, not significant.\n\n**Running**\n- Checklist (65% of sample), annual default (70%), Google sign-up (just started), referral credit (65%), day-3 email (75%), AI summary paywall (ends Nov 23).\n\n**Stalled**\n- **14-day trial** ended Nov 9 with no write-up.' } },
  { key: 'rev-nov-29', fields: { title: 'Week of Nov 23 – Nov 29', status: 'draft', 'period-start': '2026-11-23', 'period-end': '2026-11-29', headline: 'The onboarding checklist is ready to call at +16% activation; the day-3 email is past its end.', 'running-count': 5, 'ready-count': 1, 'decided-count': 6, 'win-rate': 50, 'written-by': GROWTH,
    body: '**5 running · 1 ready to call · win rate this quarter 50% (3 of 6).**\n\n**Ready to call**\n- **Three-step onboarding checklist** — 25.0% → 29.0% activation (+16%, p < 0.001). The rule proposes **ship**.\n\n**Past the planned end**\n- **Day-3 email** — planned to end Nov 26, at 85% of its sample. Extend to Dec 3 or call it at full sample.\n\n**In analysis**\n- **AI summary paywall** — 4.0% → 5.5% (significant); checking week-2 activity before deciding.\n- **14-day trial** — ended Nov 9, not significant, still no decision. The rule proposes **iterate**.\n\n**Missing a learning**\n- **Template gallery** (decided Nov 18).\n\n**Next up by ICE**\n1. Chrome extension prompt (6.7)\n2. Customer stories on pricing (6.3)\n3. SSO on the Team plan (5.0)' } },
];

export const demoRecords = {
  experiments,
  readings,
  learnings,
  reviews,
};
