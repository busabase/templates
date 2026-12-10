// Sample rows for one fictional company: Tidewell, a 28-person AI startup that
// builds agents for accounting firms, raising a $12M Series A. The data is as of
// Monday 2026-11-30. `scripts/sync-content.mjs` writes these into
// `content/<base>/records.ndjson` (what a fresh install opens on), and
// `?demo=1` reads the same rows, so the two never tell different stories.
// Every company, fund, person and number below is fictional. Money is in US dollars.
//
// Relation values name another row's `key`. Install turns them into real record
// ids; the demo provider does the same, so the app always resolves ids itself.
//
// Each investor's `stage` is the latest `moved-to` among its touchpoints, its
// `last-contact` the date of its latest touchpoint that is not a note, and its
// `open-requests` the count of its open diligence requests; the unit test checks all three.

const AGENT = {
  inbox: 'Inbox agent · Claude Code',
  calendar: 'Calendar agent · Codex',
  dataroom: 'Data-room agent · Claude Code',
  finance: 'Finance agent · Claude Code',
};
const CEO = 'Priya Raman';
const CTO = 'Jonas Weber';
const FINANCE = 'Lena Park';
const src = (path) => `https://data.example.com/${path}`;

// [key, name, type, holder, partner, owner, stage, role, check $K, committed $K,
//  intro from, last contact, next step, next step due, open requests, summary]
const INVESTORS = [
  ['inv-kestrel', 'Kestrel Bay Ventures', 'vc', 'new', 'Helena Voss', CEO, 'term-sheet', 'lead', 8000, null, 'Driftwood Seed', '2026-11-27', 'Send counsel’s redlines on board composition', '2026-12-02', 2, 'Term sheet received Nov 24: $8M at a $48M pre-money valuation, 1x non-participating preference. Exclusivity runs to Dec 8.'],
  ['inv-quillfield', 'Quillfield Capital', 'vc', 'new', 'Marcus Lindqvist', CEO, 'diligence', 'lead', 7000, null, 'Inbound', '2026-11-25', 'Two customer reference calls', '2026-12-01', 2, 'In diligence since the Nov 18 partner meeting; security review documents are back, references and cohort data are still owed. The only other lead in play.'],
  ['inv-saltmarsh', 'Saltmarsh Ventures', 'vc', 'new', 'Aisha Bello', CEO, 'partner-meeting', 'lead', 6000, null, 'Maya Okonkwo', '2026-11-20', 'Send cohort retention by firm size', '2026-11-26', 1, 'Partner meeting on Nov 20 went well; they asked for retention by firm size before deciding on diligence, and we promised it for Nov 26.'],
  ['inv-ferncastle', 'Ferncastle Partners', 'vc', 'new', 'Tom Adeyemi', CTO, 'diligence', 'follow', 2000, null, 'Pinecrest Angels', '2026-11-24', 'Open the data room to their analyst', '2026-12-03', 1, 'Will follow whichever of Kestrel Bay or Quillfield leads; wants data-room access for their analyst.'],
  ['inv-arclight', 'Arclight Software Ventures', 'cvc', 'new', 'Grace Moreno', CTO, 'first-meeting', 'follow', 1500, null, 'Inbound', '2026-11-06', 'Follow up after their product team’s demo', '2026-12-04', 0, 'Strategic interest from an accounting-software company; no reply since the Nov 6 meeting.'],
  ['inv-lanternfish', 'Lanternfish Capital', 'vc', 'new', 'Owen Price', CEO, 'first-meeting', 'lead', 5000, null, 'Driftwood Seed', '2026-11-19', 'Book the second meeting with the full partnership', '2026-11-25', 0, 'Good first meeting on Nov 19; we agreed to book a second meeting by Nov 25 and have not.'],
  ['inv-mapleridge', 'Mapleridge Growth', 'vc', 'new', 'Sofia Lind', CTO, 'intro', 'follow', 2500, null, 'Maya Okonkwo', '2026-11-12', 'Schedule a first meeting', '2026-12-05', 0, 'Accepted the intro on Nov 12 and asked for times; nobody followed up.'],
  ['inv-ostrava', 'Ostrava Lane Capital', 'vc', 'new', 'Nadia Kerr', CTO, 'intro', 'follow', 2000, null, 'Pinecrest Angels', '2026-11-27', 'First meeting on Dec 3', '2026-12-03', 0, 'Intro on Nov 27; first meeting booked for Dec 3.'],
  ['inv-reyes', 'Daniel Reyes', 'angel', 'new', 'Daniel Reyes', CEO, 'first-meeting', 'follow', 150, null, 'Maya Okonkwo', '2026-11-26', 'Send the deck and October metrics', '2026-11-28', 0, 'Former head of a mid-size accounting firm; asked for the deck and October metrics on Nov 26.'],
  ['inv-driftwood', 'Driftwood Seed', 'vc', 'existing', 'Ruth Calder', CEO, 'committed', 'follow', 1500, 1500, '', '2026-11-21', 'Countersign the side letter at closing', '2026-12-15', 0, 'Seed lead; confirmed its $1.5M pro-rata in writing on Nov 21.'],
  ['inv-pinecrest', 'Pinecrest Angels', 'angel', 'existing', 'Leo Marchetti', CEO, 'committed', 'follow', 500, 500, '', '2026-11-18', 'Collect the syndicate’s subscription documents', '2026-12-15', 0, 'Angel syndicate from the seed; committed $500K on Nov 18.'],
  ['inv-okonkwo', 'Maya Okonkwo', 'angel', 'new', 'Maya Okonkwo', CEO, 'committed', 'follow', 250, 250, 'Pinecrest Angels', '2026-11-23', 'Send the subscription agreement', '2026-12-15', 0, 'Former CFO of an accounting-software company; committed $250K on Nov 23 and has made three intros.'],
  ['inv-hollowpine', 'Hollowpine Capital', 'vc', 'new', 'Ben Hartley', CEO, 'passed', 'lead', 6000, null, 'Inbound', '2026-11-17', 'Send the Q2 update', '2027-04-15', 0, 'Passed on Nov 17: wants net revenue retention above 130% first. Asked to stay close for the Series B.'],
  ['inv-cobblestone', 'Cobblestone VC', 'vc', 'new', 'Iris Feld', CTO, 'passed', 'follow', 2000, null, 'Driftwood Seed', '2026-11-10', '', '', 0, 'Passed on Nov 10: conflicts with a portfolio company.'],
  ['inv-bramblecrest', 'Bramblecrest Ventures', 'vc', 'new', 'Hugo Lam', CEO, 'target', 'lead', 6000, null, 'Maya Okonkwo', '', 'Ask Maya Okonkwo for a warm intro', '2026-12-04', 0, 'Led two vertical-AI Series As this year; Maya knows the partner.'],
  ['inv-tallowbrook', 'Tallowbrook Partners', 'vc', 'new', 'Clara Ventner', CTO, 'target', 'follow', 3000, null, '', '', 'Find a warm path through Driftwood’s partner', '2026-12-07', 0, 'Backs accounting and tax software; no warm path yet.'],
];

const investors = INVESTORS.map(([key, name, type, holder, partner, owner, stage, role, checkK, committedK, introFrom, lastContact, nextStep, nextDue, requests, summary]) => {
  const fields = { name, type, holder, partner, owner, stage, role, 'check-size': checkK * 1000, 'open-requests': requests, summary };
  if (committedK != null) fields['committed-amount'] = committedK * 1000;
  if (introFrom) fields['intro-from'] = introFrom;
  if (lastContact) fields['last-contact'] = lastContact;
  if (nextStep) fields['next-step'] = nextStep;
  if (nextDue) fields['next-step-due'] = nextDue;
  return { key, fields };
});

// Which agent writes each kind, and the source it reads.
const WRITER = {
  email: [AGENT.inbox, 'Founders’ inbox'],
  meeting: [AGENT.calendar, 'Calendar and meeting notes'],
  call: [AGENT.calendar, 'Calendar and call notes'],
  request: [AGENT.dataroom, 'Data-room request log'],
};

// [investor, kind, date, moved to, title, what happened]
const TOUCHPOINTS = [
  ['inv-kestrel', 'email', '2026-10-08', 'intro', 'Intro from Driftwood’s partner', 'Ruth Calder introduced Helena Voss, who asked for the deck and a first call.'],
  ['inv-kestrel', 'meeting', '2026-10-15', 'first-meeting', 'First meeting with Helena Voss', 'Walked through the product and the October pipeline; Helena asked how many firms run more than five agents.'],
  ['inv-kestrel', 'meeting', '2026-10-29', 'partner-meeting', 'Partner meeting with the full partnership', 'Six partners; the questions were all about gross margin on model costs and seat expansion inside firms.'],
  ['inv-kestrel', 'request', '2026-11-04', 'diligence', 'Asked for the cap table and top-10 customer contracts', 'Diligence opened: cap table after the round and the ten largest customer contracts, both through the data room.'],
  ['inv-kestrel', 'email', '2026-11-24', 'term-sheet', 'Term sheet received: $8M at $48M pre', 'Helena sent the term sheet: $8M at a $48M pre-money valuation, 1x non-participating, one board seat, exclusivity to Dec 8.'],
  ['inv-kestrel', 'call', '2026-11-27', null, 'Call on board composition', 'Helena wants two investor seats once the next round closes; we want one. Counsel is drafting redlines.'],
  ['inv-quillfield', 'email', '2026-10-20', 'intro', 'Inbound from Marcus Lindqvist', 'Marcus read the launch post and asked for a call.'],
  ['inv-quillfield', 'meeting', '2026-10-28', 'first-meeting', 'First meeting with Marcus Lindqvist', 'Strong interest in the audit-prep agent; asked for monthly cohort revenue.'],
  ['inv-quillfield', 'meeting', '2026-11-18', 'partner-meeting', 'Partner meeting', 'Partnership asked about competition from the accounting-software incumbents and about SOC 2.'],
  ['inv-quillfield', 'request', '2026-11-20', 'diligence', 'Asked for cohorts, references and the security review', 'Diligence opened: cohort revenue retention, two customer references and the SOC 2 report with the latest pen test.'],
  ['inv-quillfield', 'email', '2026-11-25', null, 'Security review back; references next', 'Marcus confirmed the security documents are fine and asked to book the reference calls.'],
  ['inv-saltmarsh', 'email', '2026-10-22', 'intro', 'Intro from Maya Okonkwo', 'Maya introduced Aisha Bello, who covers vertical AI.'],
  ['inv-saltmarsh', 'meeting', '2026-11-05', 'first-meeting', 'First meeting with Aisha Bello', 'Aisha liked the expansion story inside the largest firms.'],
  ['inv-saltmarsh', 'meeting', '2026-11-20', 'partner-meeting', 'Partner meeting', 'Went well; before diligence they want retention by firm size. We promised it by Nov 26.'],
  ['inv-ferncastle', 'email', '2026-11-02', 'intro', 'Intro from Pinecrest Angels', 'Leo Marchetti introduced Tom Adeyemi.'],
  ['inv-ferncastle', 'meeting', '2026-11-10', 'first-meeting', 'First meeting with Tom Adeyemi', 'Interested in following a strong lead; asked who else is in the round.'],
  ['inv-ferncastle', 'meeting', '2026-11-17', 'partner-meeting', 'Partner meeting', 'Short partner meeting; they will follow the lead’s terms.'],
  ['inv-ferncastle', 'request', '2026-11-24', 'diligence', 'Asked for data-room access for their analyst', 'Tom asked to open the data room to their analyst so they can move once a lead signs.'],
  ['inv-arclight', 'email', '2026-10-27', 'intro', 'Inbound from Arclight’s venture team', 'Grace Moreno asked for a meeting after the partner-program announcement.'],
  ['inv-arclight', 'meeting', '2026-11-06', 'first-meeting', 'First meeting with Grace Moreno', 'Their product team wants a demo before any next step; Grace said she would come back with dates.'],
  ['inv-lanternfish', 'email', '2026-11-09', 'intro', 'Intro from Driftwood’s partner', 'Ruth Calder introduced Owen Price.'],
  ['inv-lanternfish', 'meeting', '2026-11-19', 'first-meeting', 'First meeting with Owen Price', 'Owen wants us back with the full partnership; we agreed to book it by Nov 25.'],
  ['inv-mapleridge', 'email', '2026-11-12', 'intro', 'Intro accepted by Sofia Lind', 'Sofia accepted Maya’s intro and asked for times for a first meeting.'],
  ['inv-ostrava', 'email', '2026-11-27', 'intro', 'Intro from Pinecrest Angels', 'Nadia Kerr accepted the intro; first meeting booked for Dec 3.'],
  ['inv-reyes', 'call', '2026-11-26', 'first-meeting', 'Intro call with Daniel Reyes', 'Daniel ran a 300-person accounting firm; asked for the deck and the October metrics.'],
  ['inv-driftwood', 'email', '2026-11-21', 'committed', 'Pro-rata confirmed: $1.5M', 'Ruth Calder confirmed Driftwood takes its full $1.5M pro-rata on the lead’s terms.'],
  ['inv-pinecrest', 'email', '2026-11-18', 'committed', 'Syndicate committed $500K', 'Leo Marchetti confirmed the syndicate commits $500K.'],
  ['inv-okonkwo', 'meeting', '2026-11-09', 'first-meeting', 'Coffee with Maya Okonkwo', 'Maya offered to invest and to introduce three funds.'],
  ['inv-okonkwo', 'email', '2026-11-23', 'committed', 'Maya committed $250K', 'Maya confirmed $250K on the lead’s terms.'],
  ['inv-hollowpine', 'email', '2026-10-14', 'intro', 'Inbound from Ben Hartley', 'Ben asked for a call after seeing the seed announcement.'],
  ['inv-hollowpine', 'meeting', '2026-10-23', 'first-meeting', 'First meeting with Ben Hartley', 'Questions focused on net revenue retention.'],
  ['inv-hollowpine', 'email', '2026-11-17', 'passed', 'Hollowpine passed', 'Ben passed for now: they want net revenue retention above 130% before a Series A. Asked to stay close for the B.'],
  ['inv-cobblestone', 'email', '2026-11-03', 'intro', 'Intro from Driftwood’s partner', 'Ruth Calder introduced Iris Feld.'],
  ['inv-cobblestone', 'email', '2026-11-10', 'passed', 'Cobblestone passed', 'Iris passed: a portfolio company builds tax-workflow agents.'],
];

const touchpoints = TOUCHPOINTS.map(([investor, kind, date, movedTo, title, notes], index) => {
  const [writer, source] = WRITER[kind];
  const fields = {
    title, investor, kind, 'occurred-on': date, 'written-by': writer, writer: 'agent',
    notes: `${notes} Source: ${source}.`, 'source-url': src(`${investor}/${kind}/${date}`),
  };
  if (movedTo) fields['moved-to'] = movedTo;
  return { key: `tp-${index + 1}`, fields };
});
// A note is something a founder heard outside any email or meeting. It does not
// count as contact with the investor.
touchpoints.push(
  { key: 'tp-kestrel-note', fields: {
    title: 'Helena hinted at $9M if Quillfield bids', investor: 'inv-kestrel', kind: 'note', 'occurred-on': '2026-11-28',
    'written-by': CEO, writer: 'person', notes: 'At a dinner, Helena said Kestrel Bay could go to $9M if another lead puts in a term sheet before Dec 8.',
  } },
  { key: 'tp-arclight-note', fields: {
    title: 'Arclight is reorganising its venture team', investor: 'inv-arclight', kind: 'note', 'occurred-on': '2026-11-20',
    'written-by': CTO, writer: 'person', notes: 'A friend at Arclight says the venture team is being folded into corporate development; decisions may stall until January.',
  } },
);

const requests = [
  { key: 'req-kestrel-cap', fields: { title: 'Cap table after the round', investor: 'inv-kestrel', status: 'in-progress', owner: FINANCE, 'asked-on': '2026-11-04', 'due-date': '2026-12-02', 'logged-by': AGENT.dataroom, detail: 'Fully diluted cap table after an $8M round, with the option pool topped up to 12%.', plan: 'Counsel’s cap-table model; Lena checks the pool top-up against the term sheet.' } },
  { key: 'req-kestrel-contracts', fields: { title: 'Top-10 customer contracts', investor: 'inv-kestrel', status: 'open', owner: FINANCE, 'asked-on': '2026-11-04', 'due-date': '2026-12-04', 'logged-by': AGENT.dataroom, detail: 'Signed contracts for the ten largest customers by annual value.', plan: 'Contract folder in the data room; redact pricing for the two firms that require it.' } },
  { key: 'req-quillfield-cohorts', fields: { title: 'Monthly cohort revenue retention', investor: 'inv-quillfield', status: 'in-progress', owner: FINANCE, 'asked-on': '2026-11-20', 'due-date': '2026-11-27', 'logged-by': AGENT.dataroom, detail: 'Net revenue retention by monthly signing cohort since January 2025.', plan: 'Billing export; the finance agent builds the cohort table and Lena reviews it.' } },
  { key: 'req-quillfield-refs', fields: { title: 'Two customer reference calls', investor: 'inv-quillfield', status: 'open', owner: CEO, 'asked-on': '2026-11-20', 'due-date': '2026-12-01', 'logged-by': AGENT.dataroom, detail: 'Two firms using more than five agents, one of them over 200 staff.', plan: 'Ask two design-partner firms; Priya books the calls.' } },
  { key: 'req-quillfield-security', fields: { title: 'SOC 2 report and latest pen test', investor: 'inv-quillfield', status: 'sent', owner: CTO, 'asked-on': '2026-11-20', 'due-date': '2026-11-24', 'logged-by': AGENT.dataroom, detail: 'SOC 2 Type I report and the October penetration test summary.', plan: 'Sent on Nov 22 through the data room.' } },
  { key: 'req-saltmarsh-retention', fields: { title: 'Retention by firm size', investor: 'inv-saltmarsh', status: 'open', owner: FINANCE, 'asked-on': '2026-11-20', 'due-date': '2026-11-26', 'logged-by': AGENT.dataroom, detail: 'Net revenue retention split by firms under 50, 50–200 and over 200 staff.', plan: 'Same billing export as Quillfield’s cohorts, grouped by firm size.' } },
  { key: 'req-ferncastle-room', fields: { title: 'Data-room access for their analyst', investor: 'inv-ferncastle', status: 'open', owner: CEO, 'asked-on': '2026-11-24', 'due-date': '2026-12-03', 'logged-by': AGENT.dataroom, detail: 'Read access to the data room for one analyst.', plan: 'Priya grants access once the NDA is countersigned.' } },
];

const updates = [
  { key: 'upd-oct', fields: { title: 'October 2026 update', status: 'sent', 'period-start': '2026-10-01', 'period-end': '2026-10-31', headline: 'MRR $412K, up 9%; the Series A process opened in October.', mrr: 412000, 'mrr-growth-pct': 9, 'net-burn': 610000, cash: 11610000, 'runway-months': 19, 'round-target': 12000000, 'committed-total': 0, 'late-stage-total': 0, 'written-by': AGENT.finance,
    body: '**MRR $412K (+9%)** · net burn $610K · cash $11.6M · **19 months of runway**.\n\n**Highlights**\n- Signed the 40th firm; three firms now run more than ten agents.\n- Audit-prep agent launched to all customers.\n- Hired our first account executive.\n\n**Lowlight**\n- Two pilots slipped into Q1 after their busy season started early.\n\n**The round**\nWe opened a $12M Series A in October. First meetings with six funds so far.\n\n**Asks**\n1. Intros to partners who back vertical AI.\n2. Reference calls when funds ask — we will warn you first.' } },
  { key: 'upd-nov', fields: { title: 'November 2026 update', status: 'draft', 'period-start': '2026-11-01', 'period-end': '2026-11-30', headline: 'Term sheet from Kestrel Bay at $8M; $2.25M committed from existing investors and angels.', mrr: 451000, 'mrr-growth-pct': 9, 'net-burn': 640000, cash: 10970000, 'runway-months': 17, 'round-target': 12000000, 'committed-total': 2250000, 'late-stage-total': 17000000, 'written-by': AGENT.finance,
    body: '**MRR $451K (+9%)** · net burn $640K · cash $10.97M · **17 months of runway**.\n\n**Highlights**\n- Kestrel Bay sent a term sheet: **$8M at a $48M pre-money valuation**, exclusivity to Dec 8.\n- Quillfield is in diligence as a second lead; security review passed.\n- Five firms signed in November, our best month.\n\n**Lowlight**\n- Hollowpine passed on net revenue retention; we are at 118% and need to show the path to 130%.\n\n**The round: $2.25M committed of $12M**\n- Committed: Driftwood ($1.5M pro-rata), Pinecrest Angels ($500K), Maya Okonkwo ($250K).\n- In diligence or term sheet: Kestrel Bay, Quillfield, Ferncastle — $17M of possible checks.\n\n**Asks**\n1. A reference call for Quillfield this week — Driftwood, could you take it?\n2. A warm path to Tallowbrook Partners.\n3. Advice on board composition: one investor seat or two?' } },
];

export const demoRecords = {
  investors,
  touchpoints,
  requests,
  updates,
};
