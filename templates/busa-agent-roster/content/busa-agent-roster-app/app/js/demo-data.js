// Sample rows for one fictional company: Brightloop, a 60-person B2B software
// company that runs 14 AI agents across five platforms, on Monday 2026-11-23.
// `scripts/sync-content.mjs` writes these into `content/<base>/records.ndjson`
// (what a fresh install opens on), and `?demo=1` reads the same rows, so the
// two never tell different stories. Every company, person and number below is
// fictional. Money is in US dollars.
//
// Relation values name another row's `key`. Install turns them into real record
// ids; the demo provider does the same, so the app always resolves ids itself.
//
// Each agent's model, access, budget and status is the `after` of its latest
// change of that kind, and its `open-incidents` the count of its open
// incidents; the unit test checks both.

const OPS = 'Agent-ops agent · Claude Code';
const P = {
  dana: 'Dana Whitfield', marco: 'Marco Ruiz', ines: 'Ines Duarte', grace: 'Grace Okafor',
  leah: 'Leah Brandt', sam: 'Sam Keller', owen: 'Owen Hale',
};

// [key, name, team, owner, job, platform, model, access, access in detail, status,
//  budget $, spend this month $, runs 7d, success %, last run, last review, reviewer, summary]
const AGENTS = [
  ['ag-support-triage', 'Support triage', 'support', P.dana, 'Tags and routes every new ticket and drafts the first reply', 'Claude Agent SDK', 'Claude Haiku 5.5', 'drafts', 'Zendesk: read tickets, add tags, save draft replies', 'active', 900, 610, 2140, 97, '2026-11-23', '2026-11-10', P.dana, 'Steady after the new tag taxonomy on Nov 18; agents accept 81% of its draft replies unchanged.'],
  ['ag-refund', 'Refund agent', 'support', P.dana, 'Issues refunds under $200 that match the refund policy', 'Claude Agent SDK', 'Claude Sonnet 5.5', 'acts-external', 'Stripe: create refunds up to $200; Zendesk: reply to the customer', 'active', 400, 180, 86, 84, '2026-11-23', '2026-10-28', P.dana, 'Refunded one order twice on Nov 21; refunds over $50 now go to a person until the duplicate check ships.'],
  ['ag-lead-researcher', 'Inbound lead researcher', 'sales', P.marco, 'Researches every inbound lead and writes a brief in the CRM', 'n8n', 'Claude Sonnet 5.5', 'writes-internal', 'HubSpot: write notes and company fields; web search', 'active', 1200, 1130, 410, 95, '2026-11-23', '2026-11-03', P.marco, 'The new competitor section doubled the tokens per brief; at this rate November ends near $1,470 against $1,200.'],
  ['ag-outbound', 'Outbound drafter', 'sales', P.marco, 'Drafts personalised first-touch emails for SDRs to review', 'Zapier', 'Claude Haiku 5.5', 'drafts', 'HubSpot: read contacts; Gmail: create drafts only', 'active', 600, 320, 380, 98, '2026-11-23', '2026-11-12', P.marco, 'SDRs send 64% of its drafts with light edits.'],
  ['ag-code-review', 'Code review agent', 'engineering', P.ines, 'Reviews every pull request and comments on likely bugs', 'Claude Code', 'Claude Opus 5.5', 'writes-internal', 'GitHub: read code, comment on pull requests', 'active', 3000, 2050, 260, 99, '2026-11-23', '2026-11-17', P.ines, 'Moved to Opus on Nov 3; engineers resolve 72% of its comments.'],
  ['ag-ci-fixer', 'CI fixer', 'engineering', P.ines, 'Fixes failing CI on dependency-update branches', 'Codex', 'Codex default', 'writes-internal', 'GitHub: push to bot/* branches only', 'active', 1500, 1390, 140, 81, '2026-11-22', '2026-10-15', P.ines, 'A flaky integration test sent it into 40 retries on Nov 18; success fell to 81% and spend is heading past the raised budget.'],
  ['ag-deps', 'Dependency updater', 'engineering', P.ines, 'Opens the weekly dependency-update pull requests', 'Claude Code', 'Claude Haiku 5.5', 'writes-internal', 'GitHub: open pull requests from bot/* branches', 'active', 300, 140, 18, 100, '2026-11-20', '2026-11-17', P.ines, 'Quiet and cheap; 18 pull requests last week.'],
  ['ag-invoice-matcher', 'Invoice matcher', 'finance', P.grace, 'Matches supplier invoices to purchase orders', 'Claude Agent SDK', 'Claude Sonnet 5.5', 'writes-internal', 'NetSuite: read invoices and POs, mark invoices matched', 'active', 700, 410, 520, 93, '2026-11-23', '2026-11-05', P.grace, 'Now skips cancelled POs after the Nov 12 incident.'],
  ['ag-collections', 'Collections reminder', 'finance', P.grace, 'Sends payment reminders for overdue invoices', 'Zapier', 'Claude Haiku 5.5', 'acts-external', 'Stripe: read invoices; Gmail: send reminder emails to customers', 'trial', 200, 90, 64, 95, '2026-11-23', '', '', 'On trial since Nov 2. Switched on Nov 19 from drafting reminders to sending them, with no approval recorded and no review yet.'],
  ['ag-content', 'Content repurposer', 'marketing', P.leah, 'Turns each blog post into social drafts', 'n8n', 'Claude Sonnet 5.5', 'drafts', 'CMS: read posts; Buffer: create drafts', 'active', 500, 260, 44, 96, '2026-11-21', '2026-11-14', P.leah, 'Added LinkedIn drafts on Nov 8.'],
  ['ag-seo', 'SEO monitor', 'marketing', P.leah, 'Weekly report on search rank and AI-answer visibility', 'Claude Code', 'Claude Haiku 5.5', 'read-only', 'Search Console: read; web search', 'active', 250, 120, 4, 100, '2026-11-23', '2026-10-20', P.leah, 'Reports arrive every Monday; nobody has looked at its setup since Oct 20.'],
  ['ag-meeting-notes', 'Meeting notes agent', 'operations', P.sam, 'Writes notes and action items from recorded meetings', 'Claude Agent SDK', 'Claude Haiku 5.5', 'writes-internal', 'Calendar: read; Drive: write to the meeting-notes folder', 'active', 400, 300, 190, 94, '2026-11-23', '2026-11-06', P.sam, 'Moved to Haiku on Nov 6 to cut cost; board meetings are now excluded.'],
  ['ag-access-reviewer', 'Access reviewer', 'operations', P.sam, 'Monthly report of who has access to which SaaS tool', 'Claude Code', 'Claude Sonnet 5.5', 'read-only', 'Okta: read users and app assignments', 'paused', 150, 0, 0, null, '2026-10-31', '2026-09-30', P.sam, 'Paused until the SSO migration finishes in December.'],
  ['ag-churn', 'Churn predictor', 'sales', P.marco, 'Flagged accounts likely to churn', 'Zapier', 'Claude Haiku 5.5', 'read-only', 'HubSpot: read', 'retired', 0, 0, 0, null, '2026-10-30', '2026-10-31', P.marco, 'Retired on Oct 31; the customer-health desk replaced it.'],
];

const OPEN = { 'ag-refund': 1, 'ag-ci-fixer': 1, 'ag-lead-researcher': 1 };
const agents = AGENTS.map(([key, name, team, owner, job, platform, model, access, scopes, status, budget, spend, runs, success, lastRun, lastReview, reviewer, summary]) => {
  const fields = {
    name, team, owner, job, platform, model, 'access-level': access, 'access-scopes': scopes, status,
    'monthly-budget': budget, 'spend-mtd': spend, 'spend-as-of': status === 'retired' ? '2026-10-31' : '2026-11-23', 'runs-7d': runs, 'open-incidents': OPEN[key] || 0, 'last-run': lastRun, summary,
  };
  if (success != null) fields['success-rate'] = success;
  if (lastReview) fields['last-review'] = lastReview;
  if (reviewer) fields.reviewer = reviewer;
  return { key, fields };
});

// [key, agent, severity, status, opened, resolved, found by, title, what happened, fix]
const INCIDENTS = [
  ['inc-refund-double', 'ag-refund', 'high', 'open', '2026-11-21', '', P.dana, 'Refunded the same order twice', 'Two tickets for one order arrived a minute apart and the agent refunded $164 on each.', 'Refunds over $50 go to a person until a duplicate-order check ships.'],
  ['inc-ci-retries', 'ag-ci-fixer', 'medium', 'investigating', '2026-11-18', '', P.ines, 'Retried a flaky test 40 times in one night', 'A flaky integration test kept failing; the agent re-ran the suite 40 times and spent $310 overnight.', 'Cap of three retries per branch being added; the flaky test is quarantined.'],
  ['inc-lead-wrong-co', 'ag-lead-researcher', 'low', 'open', '2026-11-20', '', P.marco, 'Wrote a lead brief onto the wrong company', 'Two companies share a name; the brief landed on the larger one’s CRM record.', 'Match on email domain before writing.'],
  ['inc-ci-release', 'ag-ci-fixer', 'high', 'resolved', '2026-10-24', '2026-10-25', P.ines, 'Pushed a commit to a release branch', 'The agent pushed a lockfile fix straight to release/4.2 instead of its bot branch.', 'Branch protection on release/*; the agent’s token now pushes to bot/* only.'],
  ['inc-refund-lang', 'ag-refund', 'medium', 'resolved', '2026-11-02', '2026-11-04', P.dana, 'Replied in English to a German ticket', 'The refund confirmation went out in English to a customer who wrote in German.', 'Reply in the language of the ticket.'],
  ['inc-triage-vip', 'ag-support-triage', 'low', 'resolved', '2026-11-09', '2026-11-10', P.dana, 'Missed the VIP tag on 12 tickets', 'Tickets from three enterprise accounts were not tagged VIP and waited in the normal queue.', 'VIP list now read from the CRM on every run.'],
  ['inc-invoice-cancelled', 'ag-invoice-matcher', 'medium', 'resolved', '2026-11-12', '2026-11-13', P.grace, 'Matched an invoice to a cancelled PO', 'A $4,800 invoice was marked matched against a purchase order cancelled in October.', 'Cancelled POs are excluded from matching.'],
  ['inc-notes-board', 'ag-meeting-notes', 'medium', 'resolved', '2026-11-05', '2026-11-06', P.sam, 'Filed board-meeting notes in the all-hands folder', 'Notes from the October board meeting were written to the shared all-hands folder for two hours.', 'Board meetings are excluded; notes moved and access logs checked.'],
];
const incidents = INCIDENTS.map(([key, agent, severity, status, opened, resolved, foundBy, title, what, fix]) => {
  const fields = { title, agent, severity, status, 'opened-on': opened, 'found-by': foundBy, 'what-happened': what, fix };
  if (resolved) fields['resolved-on'] = resolved;
  return { key, fields };
});

// [key, agent, kind, date, changed by, approved by, before, after, title, why]
const CHANGES = [
  ['chg-refund-access', 'ag-refund', 'access', '2026-10-05', P.dana, P.grace, 'drafts', 'acts-external', 'Refund agent may issue refunds itself', 'Refunds under $200 were waiting a day for a person; policy cases are clear-cut.'],
  ['chg-ci-access', 'ag-ci-fixer', 'access', '2026-10-10', P.ines, P.owen, 'read-only', 'writes-internal', 'CI fixer may push fixes', 'Reading failures was not enough; it needs to push the fix to its own branch.'],
  ['chg-refund-model', 'ag-refund', 'model', '2026-10-28', P.dana, P.dana, 'Claude Haiku 5.5', 'Claude Sonnet 5.5', 'Refund agent moved to Sonnet', 'Haiku misread partial-refund requests.'],
  ['chg-lead-budget', 'ag-lead-researcher', 'budget', '2026-10-30', P.marco, P.grace, '800', '1200', 'Lead researcher budget raised to $1,200', 'Inbound volume up 40% after the launch.'],
  ['chg-churn-status', 'ag-churn', 'status', '2026-10-31', P.marco, P.marco, 'active', 'retired', 'Churn predictor retired', 'Replaced by the customer-health desk.'],
  ['chg-collections-status', 'ag-collections', 'status', '2026-11-02', P.grace, P.grace, 'none', 'trial', 'Collections reminder starts its trial', 'Overdue invoices were chased by hand once a month.'],
  ['chg-code-model', 'ag-code-review', 'model', '2026-11-03', P.ines, P.owen, 'Claude Sonnet 5.5', 'Claude Opus 5.5', 'Code review moved to Opus', 'Too many missed concurrency bugs on Sonnet.'],
  ['chg-access-status', 'ag-access-reviewer', 'status', '2026-11-04', P.sam, P.sam, 'active', 'paused', 'Access reviewer paused', 'Okta app assignments are changing during the SSO migration.'],
  ['chg-notes-model', 'ag-meeting-notes', 'model', '2026-11-06', P.sam, P.sam, 'Claude Sonnet 5.5', 'Claude Haiku 5.5', 'Meeting notes moved to Haiku', 'Same quality on summaries at a third of the cost.'],
  ['chg-content-tool', 'ag-content', 'tool', '2026-11-08', P.leah, P.leah, 'Blog to X drafts', 'Blog to X and LinkedIn drafts', 'Content repurposer writes LinkedIn drafts too', 'LinkedIn is where the buyers are.'],
  ['chg-refund-budget', 'ag-refund', 'budget', '2026-11-10', P.dana, P.grace, '300', '400', 'Refund agent budget raised to $400', 'Sonnet costs more per refund.'],
  ['chg-ci-budget', 'ag-ci-fixer', 'budget', '2026-11-12', P.ines, P.ines, '1000', '1500', 'CI fixer budget raised to $1,500', 'More dependency branches after the monorepo split.'],
  ['chg-lead-prompt', 'ag-lead-researcher', 'prompt', '2026-11-14', P.marco, P.marco, 'Company, size, stack', 'Adds competitor mentions and recent funding', 'Lead briefs add competitors and funding', 'AEs asked for competitive context before first calls.'],
  ['chg-triage-prompt', 'ag-support-triage', 'prompt', '2026-11-18', P.dana, P.dana, 'Old tag taxonomy', 'New tag taxonomy (24 tags)', 'Support triage uses the new tag taxonomy', 'Reporting moved to the new taxonomy.'],
  ['chg-collections-access', 'ag-collections', 'access', '2026-11-19', P.grace, '', 'drafts', 'acts-external', 'Collections reminder now sends emails itself', 'Drafts were piling up; reminders now go straight to customers.'],
];
const changes = CHANGES.map(([key, agent, kind, date, by, approvedBy, before, after, title, reason]) => {
  const fields = { title, agent, kind, 'changed-on': date, 'changed-by': by, before, after, reason };
  if (approvedBy) fields['approved-by'] = approvedBy;
  return { key, fields };
});

const reviews = [
  { key: 'rev-nov-15', fields: { title: 'Week of Nov 9 – Nov 15', status: 'final', 'period-start': '2026-11-09', 'period-end': '2026-11-15', headline: 'Spend on pace; the invoice matcher’s cancelled-PO incident is fixed.', 'spend-mtd-total': 4480, 'budget-total': 9950, 'live-count': 12, 'failing-count': 0, 'over-pace-count': 1, 'review-due-count': 3, 'open-incident-count': 0, 'written-by': OPS,
    body: '**Spend this month: $4,480 of $9,950**, on pace. **12 agents running**, none under 90% success.\n\n**Over budget pace**\n- **Inbound lead researcher** — inbound volume; budget was raised to $1,200 on Oct 30.\n\n**Reviews due**\n- **CI fixer** — last reviewed Oct 15.\n- **SEO monitor** — last reviewed Oct 20.\n- **Collections reminder** — on trial, never reviewed.\n\n**Incidents**\n- Invoice matcher matched a cancelled PO — fixed Nov 13.' } },
  { key: 'rev-nov-22', fields: { title: 'Week of Nov 16 – Nov 22', status: 'draft', 'period-start': '2026-11-16', 'period-end': '2026-11-22', headline: 'Two agents are failing and three incidents are open; the collections agent now emails customers with no approval.', 'spend-mtd-total': 7000, 'budget-total': 9950, 'live-count': 12, 'failing-count': 2, 'over-pace-count': 2, 'review-due-count': 4, 'open-incident-count': 3, 'written-by': OPS,
    body: '**Spend this month: $7,000 of $9,950** — at this rate November ends near $9,130. **12 agents running**; 95.6% of last week’s runs succeeded.\n\n**Open incidents**\n- **Refund agent** (high) — refunded one order twice; refunds over $50 now go to a person.\n- **CI fixer** (medium) — 40 retries on a flaky test, $310 in one night.\n- **Inbound lead researcher** (low) — a brief on the wrong company.\n\n**Failing (under 90% success)**\n- **CI fixer** — 81%. **Refund agent** — 84%.\n\n**Over budget pace**\n- **Inbound lead researcher** — heading to ~$1,470 against $1,200.\n- **CI fixer** — heading to ~$1,810 against $1,500.\n\n**Change without an approval**\n- **Collections reminder** went from drafting reminders to sending them on Nov 19. Nobody approved it, and it has never been reviewed.\n\n**Decisions needed**\n1. Approve or roll back the collections agent’s send access.\n2. Review the CI fixer (last review Oct 15).\n3. Keep the refund agent’s $50 limit until the duplicate check ships?' } },
];

export const demoRecords = {
  agents,
  incidents,
  changes,
  reviews,
};
