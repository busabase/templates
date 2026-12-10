// Sample rows for one fictional company: Kitewave, a 45-person remote software
// agency, on Monday 2026-11-30. `scripts/sync-content.mjs` writes these into
// `content/<base>/records.ndjson` (what a fresh install opens on), and
// `?demo=1` reads the same rows, so the two never tell different stories.
// Every company, person, amount and rule below is fictional.
//
// Relation values name another row's `key`. Install turns them into real record
// ids; the demo provider does the same, so the app always resolves ids itself.

const ANSWER = 'Answer agent · Claude Code';
const WIKI = 'Wiki agent · Claude Code';
const P = {
  nadia: 'Nadia Rahman', omar: 'Omar Haddad', lena: 'Lena Vogel', raj: 'Raj Patel',
  iris: 'Iris Cole', daniel: 'Daniel Brooks', mia: 'Mia Torres',
};

// [key, title, space, kind, owner, status, review every, last reviewed, reviewed by, last edited, summary, body]
const PAGES = [
  ['pg-expenses', 'Expense policy', 'finance', 'policy', P.nadia, 'published', 180, '2026-03-02', P.nadia, '2026-03-02', 'What you can expense, the limits, and how to submit a claim.',
    '## What you can expense\n- Client meals: up to **$50 per person**, with the client named on the receipt.\n- Travel for client work: economy flights, booked through the travel tool.\n- Software under $20 a month: expense it; above that, ask in #it-requests.\n\n## How to claim\n1. Photograph the receipt the same day.\n2. Submit it in the expense tool within 30 days.\n3. Your lead approves; Finance pays with the next payroll.'],
  ['pg-pto', 'Time off and public holidays', 'people', 'policy', P.omar, 'published', 180, '2026-11-04', P.omar, '2026-11-04', 'How much time off you get, how to book it, and which holidays we keep.',
    '## Allowance\n- 25 days a year plus your local public holidays.\n- Up to 5 unused days carry over to March 31.\n\n## Booking\n1. Book in the HR tool at least two weeks ahead for anything over three days.\n2. Tell your project lead and set your calendar to out of office.\n\n## Company days\nThe office closes Dec 24 – Jan 1 for everyone.'],
  ['pg-dev-onboarding', 'Your first week as a developer', 'engineering', 'onboarding', P.lena, 'published', 90, '2026-09-20', P.lena, '2026-09-20', 'Accounts, the codebase tour and your first ticket.',
    '## Day 1\n- Laptop setup with IT; accounts for GitHub, Linear and Slack.\n- Read **Git branching and reviews** and **Deploying a client site**.\n\n## Days 2–3\n- Pair with your buddy on a live ticket.\n- Join the Tuesday engineering sync.\n\n## By Friday\n- Ship one small fix to production with a review.'],
  ['pg-deploy', 'Deploying a client site', 'engineering', 'sop', P.lena, 'published', 90, '2026-06-10', P.lena, '2026-06-10', 'How a client site goes from a merged pull request to production.',
    '## Steps\n1. Merge to `main` after one approving review.\n2. Netlify builds the preview automatically; check it on the preview link.\n3. Promote the deploy in the Netlify dashboard.\n4. Post the release note in the client channel.\n\n## Rollback\nRe-publish the previous deploy in Netlify.'],
  ['pg-incident', 'Client incident runbook', 'engineering', 'sop', P.raj, 'published', 90, '2026-10-01', P.raj, '2026-10-01', 'What to do when a client site is down or leaking data.',
    '## First 15 minutes\n1. Post in #incidents with the client, what is broken and since when.\n2. The on-call engineer leads; everyone else stays out of the thread unless asked.\n3. Tell the account lead, who tells the client.\n\n## After\nWrite a short post-mortem within two working days.'],
  ['pg-access', 'Getting access to a tool', 'operations', 'how-to', P.iris, 'published', 90, '2026-08-05', P.iris, '2026-08-05', 'How to ask for an account on any tool we use.',
    '## How to ask\n1. Post in #it-requests with the tool and why you need it.\n2. Iris adds you in the Google Workspace admin.\n3. Access is reviewed every quarter.'],
  ['pg-proposal', 'Writing a proposal', 'sales', 'sop', P.daniel, 'published', 90, '2026-10-20', P.daniel, '2026-10-20', 'From the discovery call to a signed statement of work.',
    '## Steps\n1. Start from the proposal template in Drive.\n2. Price from the rate card; any discount over 10% needs Daniel.\n3. A delivery lead checks the estimate before it goes out.\n4. Send through the e-signature tool, never as a PDF attachment.'],
  ['pg-rates', 'Rate card and discounts', 'sales', 'policy', P.daniel, 'published', 90, '2026-11-10', P.daniel, '2026-11-10', 'Day rates by role and who can approve a discount.',
    '## Day rates\n| Role | Day rate |\n| --- | --- |\n| Senior engineer | $1,100 |\n| Engineer | $850 |\n| Designer | $900 |\n\n## Discounts\nUp to 10% by the account lead; above 10% by Daniel; above 20% by the CEO.'],
  ['pg-sla', 'Support hours and SLAs', 'support', 'policy', P.mia, 'published', 180, '2026-05-20', P.mia, '2026-05-20', 'When support is staffed and how fast we answer.',
    '## Hours\n- Weekdays 8:00–20:00 UTC.\n- Weekends: one engineer on call for P1 issues.\n\n## Response times\n| Priority | First response |\n| --- | --- |\n| P1 | 1 hour |\n| P2 | 4 hours |\n| P3 | 1 working day |'],
  ['pg-handover', 'Project handover checklist', 'operations', 'sop', P.iris, 'published', 90, '2026-11-03', P.iris, '2026-11-03', 'Everything a client gets when a project ends.',
    '## Checklist\n- [ ] Repository transferred or access granted\n- [ ] Credentials moved to the client’s password manager\n- [ ] Runbook and architecture notes in the client folder\n- [ ] Final invoice sent\n- [ ] Offboard our accounts from the client’s tools'],
  ['pg-security', 'Security basics', 'company', 'policy', P.raj, 'published', 365, '2026-01-15', P.raj, '2026-01-15', 'The few rules everyone follows to keep client data safe.',
    '## Rules\n- Password manager for every credential; never in Slack or docs.\n- Two-factor on every account that offers it.\n- Client data stays in the client’s systems; no copies on laptops.\n- Report a lost device in #incidents within an hour.'],
  ['pg-brand', 'Using the Kitewave brand', 'company', 'reference', '', 'published', 180, '2025-12-01', 'Former marketing lead', '2025-12-01', 'Logo, colours and how to write about us.',
    '## Logo\nUse the files in the brand folder; never redraw the kite.\n\n## Colours\nNavy #14213D and coral #FF6B5B.\n\n## Voice\nPlain, warm, specific. No “synergy”.'],
  ['pg-payroll', 'Payroll dates', 'finance', 'reference', P.nadia, 'published', 365, '2026-02-01', P.nadia, '2026-02-01', 'When you get paid and when expenses land.',
    '## Dates\n- Salaries are paid on the 25th, or the working day before.\n- Approved expenses are paid with the next payroll.\n- Payslips arrive by email on the 24th.'],
  ['pg-git', 'Git branching and reviews', 'engineering', 'how-to', P.lena, 'published', 180, '2026-09-01', P.lena, '2026-09-01', 'Branch names, pull requests and who reviews.',
    '## Branches\n`feature/<ticket>-short-name`, off `main`.\n\n## Pull requests\n- One approving review from someone on the project.\n- Squash-merge; the title becomes the release note.'],
  ['pg-timezones', 'Working across time zones', 'people', 'how-to', P.omar, 'published', 180, '2026-08-20', P.omar, '2026-08-20', 'Core hours, meetings and async by default.',
    '## Core hours\n14:00–17:00 UTC: be reachable for meetings.\n\n## Async first\nWrite decisions in the project channel; a meeting without notes did not happen.'],
  ['pg-kickoff', 'Client kickoff meeting', 'sales', 'sop', P.daniel, 'draft', 90, '', '', '2026-11-26', 'The agenda and the people for a new client’s first meeting.',
    '## Agenda (draft)\n1. Introductions and roles\n2. Goals and how we will measure them\n3. Timeline and the first milestone\n4. Communication: channels, weekly call, who decides'],
  ['pg-netlify', 'Hosting on Netlify (old)', 'engineering', 'reference', P.lena, 'archived', 180, '2025-11-10', P.lena, '2025-11-10', 'Replaced when client sites moved hosting in October 2026.',
    'Archived. See **Deploying a client site**.'],
];

const pages = PAGES.map(([key, title, space, kind, owner, status, every, reviewed, reviewedBy, edited, summary, body]) => {
  const fields = { title, space, kind, status, 'review-every-days': every, 'last-edited': edited, summary, body };
  if (owner) fields.owner = owner;
  if (reviewed) fields['last-reviewed'] = reviewed;
  if (reviewedBy) fields['reviewed-by'] = reviewedBy;
  return { key, fields };
});

// [question, page, outcome, asked on, team, notes]
const QUESTIONS = [
  ['What is the client meal limit?', 'pg-expenses', 'answered', '2026-11-03', 'sales', 'Answered $50 from the expense policy.'],
  ['Can I expense a monitor for home?', 'pg-expenses', 'partly', '2026-11-05', 'engineering', 'The policy covers software and travel, not home-office equipment.'],
  ['How many days off do I have left this year?', 'pg-pto', 'partly', '2026-11-06', 'engineering', 'The page has the allowance; the balance is in the HR tool.'],
  ['When does the office close for the holidays?', 'pg-pto', 'answered', '2026-11-09', 'support', 'Dec 24 – Jan 1.'],
  ['How do I roll back a client deploy?', 'pg-deploy', 'answered', '2026-11-10', 'engineering', 'Answered from the Netlify steps.'],
  ['Who approves a 15% discount?', 'pg-rates', 'answered', '2026-11-11', 'sales', 'Daniel.'],
  ['How do I get a Figma seat?', 'pg-access', 'answered', '2026-11-12', 'engineering', 'Told to post in #it-requests.'],
  ['What is the client meal limit?', 'pg-expenses', 'answered', '2026-11-14', 'sales', 'Answered $50 from the expense policy.'],
  ['What is the per-diem for client travel?', '', 'unanswered', '2026-11-16', 'sales', 'No page covers travel per-diems.'],
  ['When is payday this month?', 'pg-payroll', 'answered', '2026-11-17', 'operations', 'Nov 25.'],
  ['Do we answer P1 tickets at the weekend?', 'pg-sla', 'answered', '2026-11-18', 'support', 'Answered yes from the SLA page.'],
  ['How do I deploy a client site?', 'pg-deploy', 'answered', '2026-11-19', 'engineering', 'Answered from the Netlify steps.'],
  ['What is the per-diem for client travel?', '', 'unanswered', '2026-11-20', 'engineering', 'Second time this month.'],
  ['Who approves overtime on a fixed-price project?', '', 'unanswered', '2026-11-21', 'engineering', 'No page covers overtime.'],
  ['What is the client meal limit?', 'pg-expenses', 'answered', '2026-11-24', 'sales', 'Answered $50 from the expense policy.'],
  ['How do I get access to the client’s AWS account?', 'pg-access', 'partly', '2026-11-24', 'engineering', 'The page covers our tools only.'],
  ['What is the per-diem for client travel?', '', 'unanswered', '2026-11-25', 'sales', 'Third time this month.'],
  ['How should I name a feature branch?', 'pg-git', 'answered', '2026-11-26', 'engineering', 'feature/<ticket>-short-name.'],
  ['What goes in a project handover?', 'pg-handover', 'answered', '2026-11-27', 'operations', 'Answered from the checklist.'],
  ['What are our core hours?', 'pg-timezones', 'answered', '2026-11-27', 'people', '14:00–17:00 UTC.'],
];
const questions = QUESTIONS.map(([title, page, outcome, askedOn, team, notes], index) => {
  const fields = { title, outcome, 'asked-on': askedOn, team, channel: 'Slack #ask-kitewave', 'written-by': ANSWER, notes };
  if (page) fields.page = page;
  return { key: `q-${index + 1}`, fields };
});

// [key, title, page, kind, status, raised on, raised by, evidence, proposed change]
const REQUESTS = [
  ['ur-meal-limit', 'Client meal limit is now $75', 'pg-expenses', 'wrong', 'open', '2026-11-13', WIKI,
    'Nadia announced in #finance on Nov 12 that the client-meal limit rose to $75 per person from Nov 12. The page still says $50, and the answer agent gave $50 twice since.',
    'In “What you can expense”, change the first line to: “Client meals: up to **$75 per person** (from Nov 12 2026), with the client named on the receipt.”'],
  ['ur-sla-weekend', 'Weekend on-call ended in September', 'pg-sla', 'wrong', 'drafted', '2026-11-18', ANSWER,
    'Mia wrote in #support on Sep 30 that weekend on-call ended with the new support contract; P1s at the weekend go to the client’s own on-call. The page still promises weekend cover, and a customer was told so on Nov 18.',
    'Replace the weekend line with: “Weekends: not staffed. P1 issues go to the client’s on-call as agreed in their contract.”'],
  ['ur-deploy-hosting', 'Client sites moved to new hosting in October', 'pg-deploy', 'outdated', 'drafted', '2026-11-05', WIKI,
    'Lena’s Oct 14 post in #engineering: all client sites now deploy from the new hosting platform; the Netlify account closes in December. The page still walks through Netlify.',
    'Rewrite steps 2–3 and the rollback for the new hosting platform; link the archived Netlify page for older projects.'],
  ['ur-access-sso', 'Access requests now go through the SSO portal', 'pg-access', 'outdated', 'open', '2026-11-20', WIKI,
    'Iris announced on Nov 17 that tool access is now requested in the SSO portal, not #it-requests.',
    'Replace steps 1–2 with: “Request the tool in the SSO portal; your lead approves; access appears within a day.”'],
  ['ur-per-diem', 'Missing page: travel per-diem', '', 'missing', 'open', '2026-11-25', ANSWER,
    'Asked three times in November (Nov 16, 20, 25) and no page answers it.',
    'New page under Finance: daily per-diem by region for client travel, what it covers, how to claim it.'],
  ['ur-overtime', 'Missing page: overtime on fixed-price work', '', 'missing', 'open', '2026-11-27', ANSWER,
    'Asked on Nov 21; no page says who approves extra hours on fixed-price projects.',
    'Add a section to the proposal or delivery pages: who approves overtime and how it is recorded.'],
  ['ur-pto-carryover', 'Carry-over deadline moved to March 31', 'pg-pto', 'outdated', 'applied', '2026-11-02', WIKI,
    'People announced the carry-over deadline moved from Jan 31 to Mar 31.',
    'Applied by Omar on Nov 4.'],
];
const requests = REQUESTS.map(([key, title, page, kind, status, raisedOn, raisedBy, evidence, change]) => {
  const fields = { title, kind, status, 'raised-on': raisedOn, 'raised-by': raisedBy, evidence, 'proposed-change': change };
  if (page) fields.page = page;
  return { key, fields };
});

const reviews = [
  { key: 'rev-nov-22', fields: { title: 'Week of Nov 16 – Nov 22', status: 'final', 'period-start': '2026-11-16', 'period-end': '2026-11-22', headline: 'Two pages are telling people the wrong thing: the meal limit and weekend support.', 'published-count': 15, 'stale-count': 5, 'answer-rate': 62, 'open-request-count': 4, 'written-by': WIKI,
    body: '**15 published · 5 stale · 62% of questions answered in 30 days · 4 open requests.**\n\n**Wrong**\n- **Expense policy** — meal limit is $75 since Nov 12; page says $50.\n- **Support hours and SLAs** — weekend on-call ended in September.\n\n**Not answered**\n- Travel per-diem (twice), overtime on fixed-price work.' } },
  { key: 'rev-nov-29', fields: { title: 'Week of Nov 23 – Nov 29', status: 'draft', 'period-start': '2026-11-23', 'period-end': '2026-11-29', headline: 'The expense policy has been wrong for 18 days and is the most-asked page; travel per-diem was asked three times with no page.', 'published-count': 15, 'stale-count': 5, 'answer-rate': 65, 'open-request-count': 6, 'written-by': WIKI,
    body: '**15 published · 5 stale · 65% of questions answered in 30 days (13 of 20) · 6 open requests.**\n\n**Wrong — people are being told the wrong thing**\n- **Expense policy** (Nadia) — meal limit $75 since Nov 12; the page says $50 and the agent answered $50 twice since. Reported Nov 13.\n- **Support hours and SLAs** (Mia) — weekend on-call ended in September. Change drafted Nov 18.\n\n**No owner**\n- **Using the Kitewave brand** — owner left; last reviewed Dec 1 2025.\n\n**Stale**\n- Expense policy (Nadia), Deploying a client site (Lena), Getting access to a tool (Iris), Support hours and SLAs (Mia).\n\n**Waiting more than 7 days**\n- Deploy page hosting change (drafted Nov 5, 25 days).\n- Access through the SSO portal (Nov 20).\n\n**Not answered**\n- Travel per-diem — asked 3 times; missing-page request raised.\n- Overtime on fixed-price work — missing-page request raised.' } },
];

export const demoRecords = {
  pages,
  questions,
  requests,
  reviews,
};
