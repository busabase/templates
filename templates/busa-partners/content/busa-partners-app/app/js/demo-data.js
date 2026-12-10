// Sample rows for one fictional company: Brightdesk, an AI customer-support
// product for small businesses that sells through agencies, affiliates,
// resellers and integration partners, on Monday 2026-12-07.
// `scripts/sync-content.mjs` writes these into `content/<base>/records.ndjson`
// (what a fresh install opens on), and `?demo=1` reads the same rows, so the
// two never tell different stories. Every company, person and number below is
// fictional. Money is in US dollars.
//
// Relation values name another row's `key`. Install turns them into real record
// ids; the demo provider does the same, so the app always resolves ids itself.
//
// Each partner's last referral, 90-day revenue and commission owed follow from
// its referrals, and each commission is the deal value times the partner's
// rate; the unit test checks both.

const CRM = 'CRM agent · Claude Code';
const FINANCE_AGENT = 'Payout agent · Claude Code';
const M = { ana: 'Ana Ruiz', ben: 'Ben Okoro', chloe: 'Chloe Martin' };
const AS_OF = '2026-12-07';
const WINDOW_START = '2026-09-09'; // 90 days, today included

// [key, name, type, tier, manager, rate %, status, joined, summary]
const PARTNERS = [
  ['pt-northlane', 'Northlane Digital', 'agency', 'gold', M.ana, 20, 'active', '2025-04-10', 'Our largest agency; sets Brightdesk up for its retail clients and brought two deals this quarter.'],
  ['pt-zapflow', 'Zapflow', 'integration', 'registered', M.ben, 10, 'active', '2026-02-01', 'Workflow-automation marketplace; one large logistics customer came through the integration listing.'],
  ['pt-brightpath', 'Brightpath Agency', 'agency', 'registered', M.ana, 20, 'active', '2026-06-15', 'Joined in June and has closed three deals since September.'],
  ['pt-crestview', 'Crestview Consulting', 'reseller', 'registered', M.chloe, 25, 'active', '2025-11-01', 'Resells to law firms; one win, one loss this quarter.'],
  ['pt-helpkit', 'HelpKit Academy', 'affiliate', 'registered', M.ben, 30, 'active', '2026-03-12', 'A course for support managers that recommends Brightdesk; small, steady deals.'],
  ['pt-orbit', 'Orbit Resellers', 'reseller', 'gold', M.chloe, 25, 'active', '2024-09-01', 'Gold since 2025, but only one win in the last 90 days and a large deal lost on Dec 1.'],
  ['pt-saasmentor', 'SaaS Mentor', 'affiliate', 'registered', M.ben, 30, 'active', '2026-08-01', 'A newsletter for founders; first commission earned in November.'],
  ['pt-pixelpine', 'Pixel & Pine', 'agency', 'registered', M.ana, 20, 'active', '2026-01-20', 'One win in October, nothing referred since September 25.'],
  ['pt-loopwise', 'Loopwise Media', 'affiliate', 'registered', M.ben, 30, 'active', '2025-10-05', 'A video reviewer; one referral in August, quiet since.'],
  ['pt-stackcraft', 'Stackcraft', 'integration', 'registered', M.ben, 10, 'onboarding', '2026-10-15', 'Signed the partner agreement in October; the integration listing is not live yet.'],
  ['pt-kindred', 'Kindred CX', 'agency', 'registered', M.chloe, 20, 'onboarding', '2026-11-20', 'Joined in November; first lead already in.'],
  ['pt-fairway', 'Fairway Partners', 'reseller', 'registered', M.chloe, 25, 'ended', '2025-02-01', 'Agreement ended in June after the founders closed the business.'],
];

// [key, customer, partner, referred, stage, first-year value, closed, commission status, notes]
const REFERRALS = [
  ['rf-acme', 'Acme Dental Group', 'pt-northlane', '2026-09-12', 'won', 18000, '2026-10-20', 'paid', '12 clinics; live since November.'],
  ['rf-bluefin', 'Bluefin Logistics', 'pt-northlane', '2026-10-02', 'won', 24000, '2026-11-14', 'owed', 'In the November payout proposal.'],
  ['rf-corvid', 'Corvid Labs', 'pt-northlane', '2026-11-10', 'qualified', 15000, '', '', 'Pilot with the support team in December.'],
  ['rf-delta', 'Delta Pet Supplies', 'pt-northlane', '2026-11-28', 'lead', 6000, '', '', ''],
  ['rf-ion', 'Ion Robotics', 'pt-zapflow', '2026-10-08', 'won', 30000, '2026-11-25', 'owed', 'Came through the integration listing.'],
  ['rf-juniper', 'Juniper Health', 'pt-zapflow', '2026-11-22', 'qualified', 20000, '', '', 'Security review under way.'],
  ['rf-quill', 'Quill Media', 'pt-brightpath', '2026-09-18', 'won', 14400, '2026-10-12', 'paid', ''],
  ['rf-rivet', 'Rivet Retail', 'pt-brightpath', '2026-10-05', 'won', 9600, '2026-11-03', 'owed', 'Commission not in any payout yet.'],
  ['rf-summit', 'Summit Foods', 'pt-brightpath', '2026-11-12', 'won', 7200, '2026-12-02', 'owed', ''],
  ['rf-tidal', 'Tidal Travel', 'pt-brightpath', '2026-11-29', 'qualified', 12000, '', '', ''],
  ['rf-kestrel', 'Kestrel Legal', 'pt-crestview', '2026-09-15', 'won', 12000, '2026-10-10', 'approved', 'Approved in the October payout run; transfer scheduled.'],
  ['rf-lumen', 'Lumen Clinics', 'pt-crestview', '2026-10-20', 'lost', 9000, '2026-11-15', '', 'Chose an incumbent helpdesk.'],
  ['rf-maple', 'Maple Insurance', 'pt-crestview', '2026-11-30', 'lead', 14000, '', '', ''],
  ['rf-evergreen', 'Evergreen Tutors', 'pt-helpkit', '2026-09-20', 'won', 4800, '2026-10-05', 'paid', ''],
  ['rf-foxglove', 'Foxglove Studio', 'pt-helpkit', '2026-10-15', 'won', 3600, '2026-10-28', 'owed', 'Commission not in any payout yet.'],
  ['rf-granite', 'Granite Gyms', 'pt-helpkit', '2026-11-18', 'qualified', 7200, '', '', ''],
  ['rf-harbor', 'Harbor Books', 'pt-helpkit', '2026-12-01', 'lead', 2400, '', '', ''],
  ['rf-willow', 'Willow Spa Group', 'pt-orbit', '2026-09-10', 'won', 8000, '2026-09-30', 'paid', ''],
  ['rf-xeno', 'Xeno Games', 'pt-orbit', '2026-11-02', 'lost', 20000, '2026-12-01', '', 'Lost on price to a cheaper bot.'],
  ['rf-umber', 'Umber Coffee', 'pt-saasmentor', '2026-10-25', 'won', 2400, '2026-11-08', 'owed', ''],
  ['rf-vela', 'Vela Yoga', 'pt-saasmentor', '2026-11-26', 'lead', 1800, '', '', ''],
  ['rf-oak', 'Oak & Ash Interiors', 'pt-pixelpine', '2026-09-25', 'won', 9600, '2026-10-30', 'owed', 'Commission not in any payout yet.'],
  ['rf-nimbus', 'Nimbus Apps', 'pt-loopwise', '2026-08-20', 'won', 3000, '2026-09-01', 'paid', ''],
  ['rf-yarrow', 'Yarrow Care', 'pt-kindred', '2026-12-03', 'lead', 5000, '', '', ''],
  ['rf-zephyr', 'Zephyr Air Charters', 'pt-fairway', '2026-03-01', 'won', 10000, '2026-04-01', 'paid', ''],
];

const rateOf = Object.fromEntries(PARTNERS.map(([key, , , , , rate]) => [key, rate]));
const referrals = REFERRALS.map(([key, title, partner, referredOn, stage, value, closedOn, commissionStatus, notes]) => {
  const fields = { title, partner, stage, 'referred-on': referredOn, 'deal-value': value, 'written-by': CRM };
  if (closedOn) fields['closed-on'] = closedOn;
  if (stage === 'won') Object.assign(fields, { commission: Math.round((value * rateOf[partner]) / 100), 'commission-status': commissionStatus });
  if (notes) fields.notes = notes;
  return { key, fields };
});

const partners = PARTNERS.map(([key, name, type, tier, manager, rate, status, joined, summary]) => {
  const mine = referrals.filter((row) => row.fields.partner === key);
  const fields = {
    name, type, tier, manager, 'commission-rate': rate, status, 'joined-on': joined, summary,
    'revenue-90d': mine.filter((row) => row.fields.stage === 'won' && row.fields['closed-on'] >= WINDOW_START && row.fields['closed-on'] <= AS_OF).reduce((t, row) => t + row.fields['deal-value'], 0),
    'commission-owed': mine.filter((row) => ['owed', 'approved'].includes(row.fields['commission-status'])).reduce((t, row) => t + row.fields.commission, 0),
  };
  const last = mine.map((row) => row.fields['referred-on']).sort().at(-1);
  if (last) fields['last-referral'] = last;
  return { key, fields };
});

const payouts = [
  { key: 'po-oct-northlane', fields: { title: 'October payout — Northlane Digital', partner: 'pt-northlane', amount: 3600, 'period-end': '2026-10-31', status: 'paid', 'paid-on': '2026-11-10', 'approved-by': 'Dana Cole (Finance)', 'proposed-by': FINANCE_AGENT, notes: 'Acme Dental Group — $18,000 × 20%.' } },
  { key: 'po-oct-helpkit', fields: { title: 'October payout — HelpKit Academy', partner: 'pt-helpkit', amount: 1440, 'period-end': '2026-10-31', status: 'paid', 'paid-on': '2026-11-10', 'approved-by': 'Dana Cole (Finance)', 'proposed-by': FINANCE_AGENT, notes: 'Evergreen Tutors — $4,800 × 30%.' } },
  { key: 'po-oct-brightpath', fields: { title: 'October payout — Brightpath Agency', partner: 'pt-brightpath', amount: 2880, 'period-end': '2026-10-31', status: 'paid', 'paid-on': '2026-11-10', 'approved-by': 'Dana Cole (Finance)', 'proposed-by': FINANCE_AGENT, notes: 'Quill Media — $14,400 × 20%.' } },
  { key: 'po-sep-orbit', fields: { title: 'September payout — Orbit Resellers', partner: 'pt-orbit', amount: 2000, 'period-end': '2026-09-30', status: 'paid', 'paid-on': '2026-10-10', 'approved-by': 'Dana Cole (Finance)', 'proposed-by': FINANCE_AGENT, notes: 'Willow Spa Group — $8,000 × 25%.' } },
  { key: 'po-oct-crestview', fields: { title: 'October payout — Crestview Consulting', partner: 'pt-crestview', amount: 3000, 'period-end': '2026-10-31', status: 'approved', 'approved-by': 'Dana Cole (Finance)', 'proposed-by': FINANCE_AGENT, notes: 'Kestrel Legal — $12,000 × 25%. Transfer scheduled for Dec 10.' } },
  { key: 'po-nov-northlane', fields: { title: 'November payout — Northlane Digital', partner: 'pt-northlane', amount: 4800, 'period-end': '2026-11-30', status: 'proposed', 'proposed-by': FINANCE_AGENT, notes: 'Bluefin Logistics — $24,000 × 20%.' } },
];

const reviews = [
  { key: 'rev-oct', fields: { title: 'October 2026', status: 'final', 'period-start': '2026-10-01', 'period-end': '2026-10-31', headline: 'Partners closed six deals worth $62,400 in October; every commission due was paid on time.', 'revenue-90d': 69800, pipeline: 61000, 'commission-owed': 7920, 'written-by': CRM,
    body: '**Partner revenue, last 90 days: $69,800.** Pipeline: $61,000.\n\n**Won in October**\n- Acme Dental Group (Northlane), Quill Media (Brightpath), Kestrel Legal (Crestview), Evergreen Tutors (HelpKit), Foxglove Studio (HelpKit), Oak & Ash Interiors (Pixel & Pine).\n\n**Watch**\n- **Loopwise Media** — no referral since August.' } },
  { key: 'rev-nov', fields: { title: 'November 2026', status: 'draft', 'period-start': '2026-11-01', 'period-end': '2026-11-30', headline: 'Partners brought $143,600 in 90 days, but three commissions are past 30 days unpaid and two partners earned a higher tier.', 'revenue-90d': 143600, pipeline: 83400, 'commission-owed': 17880, 'written-by': CRM,
    body: '**Partner revenue, last 90 days: $143,600** across 9 active partners. **Pipeline: $83,400** in 9 open referrals. **Commission owed: $17,880.**\n\n**Paid late (more than 30 days after close)**\n- **Foxglove Studio** (HelpKit Academy) — $1,080, closed Oct 28.\n- **Oak & Ash Interiors** (Pixel & Pine) — $1,920, closed Oct 30.\n- **Rivet Retail** (Brightpath Agency) — $1,920, closed Nov 3.\n\n**Tier changes due**\n- **Brightpath Agency** — $31,200 in 90 days: Registered → **Silver**.\n- **Zapflow** — $30,000 in 90 days: Registered → **Silver**.\n- **Orbit Resellers** — $8,000 in 90 days: Gold → **Registered**. Talk before changing.\n\n**Dormant**\n- **Loopwise Media** — last referral Aug 20.\n- **Pixel & Pine** — last referral Sep 25.\n\n**Stuck in onboarding**\n- **Stackcraft** — joined Oct 15, integration listing not live.' } },
];

export const demoRecords = {
  partners,
  referrals,
  payouts,
  reviews,
};
