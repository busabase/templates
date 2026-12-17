// The app's own declaration of the workspace it reads. This file is the source:
// `scripts/sync-content.mjs` (template root) generates every
// `content/<base>/base.json` and `records.ndjson` from it, so edit fields,
// views and node prompts here and re-run the script — never the generated files.

const loc = (en, zh) => ({ en, 'zh-CN': zh });

// A field as the app reads it: `name` is what the installed Base shows
// (English, one language), `localizedName` is what this UI shows in the
// viewer's language.
const field = (slug, en, zh, type, options = {}, required = false) => ({
  slug, name: en, localizedName: loc(en, zh), type, required, options,
});
// Choice ids are the stable values agents write; names are for people.
const choices = (...items) => ({
  choices: items.map(([id, en, zh, tone = 'neutral']) => ({ id, name: en, localizedName: loc(en, zh), tone })),
});
const relation = (targetBaseSlug, multiple = false) => ({ targetBaseSlug, multiple });

// Every prompt body names the skill that owns the job, so the agent reads the
// playbook before it touches data. Busabase adds the line naming the node.
const prompt = (key, label, body, intent = 'change') => ({ key, label, body, intent });
const skillBody = (en, zh) => loc(
  `Read the \`busa-partners\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-partners\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-partners';
const slug = (key) => `${APP}-${key}`;

// Tier ids in rank order; model.js#expectedTier uses the thresholds below.
const TIER = choices(
  ['registered', 'Registered', '注册伙伴'],
  ['silver', 'Silver', '银牌', 'accent'],
  ['gold', 'Gold', '金牌', 'warning'],
);

const bases = [
  {
    key: 'partners',
    slug: slug('partners'),
    name: 'Partners',
    localizedName: loc('Partners', '合作伙伴'),
    description: 'Every agency, affiliate, reseller and integration partner: type, tier, the partner manager on our side, commission rate, when they joined, their last referral, the revenue they brought in the last 90 days and the commission we owe them.',
    localizedDescription: loc('Every agency, affiliate, reseller and integration partner: type, tier, the partner manager on our side, commission rate, when they joined, their last referral, the revenue they brought in the last 90 days and the commission we owe them.', '每一个代理公司、联盟推广者、经销商和集成伙伴：类型、等级、我方伙伴经理、佣金比例、加入时间、最近一次推荐、近 90 天带来的收入，以及我们欠他们的佣金。'),
    readLimit: 50,
    primary: 'name',
    status: 'status',
    fields: [
      field('name', 'Partner', '伙伴', 'text', {}, true),
      field('type', 'Type', '类型', 'select', choices(
        ['agency', 'Agency', '代理公司', 'accent'],
        ['affiliate', 'Affiliate', '联盟推广'],
        ['reseller', 'Reseller', '经销商'],
        ['integration', 'Integration', '集成伙伴'],
      )),
      field('tier', 'Tier', '等级', 'select', TIER),
      field('manager', 'Partner manager', '伙伴经理', 'text'),
      field('commission-rate', 'Commission (%)', '佣金比例（%）', 'number'),
      field('status', 'Status', '状态', 'select', choices(
        ['onboarding', 'Onboarding', '接入中', 'accent'],
        ['active', 'Active', '合作中', 'positive'],
        ['paused', 'Paused', '已暂停', 'warning'],
        ['ended', 'Ended', '已结束'],
      )),
      field('joined-on', 'Joined', '加入日期', 'date'),
      field('last-referral', 'Last referral', '最近推荐', 'date'),
      field('revenue-90d', 'Won revenue, 90 days ($)', '近 90 天成交收入（美元）', 'number'),
      field('commission-owed', 'Commission owed ($)', '应付佣金（美元）', 'number'),
      field('summary', 'Latest word', '最新情况', 'longtext'),
    ],
    views: [
      { slug: 'all', name: 'All partners', description: 'Every partner, top revenue first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'revenue-90d', direction: 'desc' }], visibleFieldSlugs: ['name', 'type', 'tier', 'manager', 'revenue-90d', 'commission-owed', 'last-referral', 'status'] } },
      { slug: 'onboarding', name: 'Onboarding', description: 'Partners not yet producing', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'onboarding' }], sorts: [{ fieldSlug: 'joined-on', direction: 'asc' }], visibleFieldSlugs: ['name', 'type', 'manager', 'joined-on', 'last-referral'] } },
    ],
    agentPrompts: [
      prompt('brief-partner', loc('Brief me before a call with this partner', '和这个伙伴通话前给我讲讲'),
        skillBody('For the partner I name, give a one-screen brief: tier and whether their revenue still fits it, revenue in the last 90 days, open referrals, commission owed and how long it has waited, the last payout, and three things to raise. Do not change anything.', '针对我说的伙伴，给一屏简报：等级以及收入是否还配得上这个等级、近 90 天收入、未结束的推荐、应付佣金及已等多久、上一次付款，以及要聊的三件事。不要修改任何记录。'), 'read-only'),
      prompt('add-partner', loc('Add a new partner', '加一个新伙伴'),
        skillBody('Record the partner I describe at status onboarding and tier registered: type, partner manager, commission rate and today as the join date. Ask for anything missing; never invent a commission rate.', '把我描述的伙伴记下来，状态为接入中、等级为注册伙伴：类型、伙伴经理、佣金比例，加入日期为今天。缺什么就问我；不要编造佣金比例。')),
    ],
  },
  {
    key: 'referrals',
    slug: slug('referrals'),
    name: 'Referrals',
    localizedName: loc('Referrals', '推荐记录'),
    description: 'Every customer a partner brought in, from lead to won or lost: the first-year deal value, the commission it earns at the partner’s rate, and whether that commission is owed, approved or paid.',
    localizedDescription: loc('Every customer a partner brought in, from lead to won or lost: the first-year deal value, the commission it earns at the partner’s rate, and whether that commission is owed, approved or paid.', '伙伴带来的每一个客户，从线索到成交或丢单：首年合同金额、按伙伴佣金比例算出的佣金，以及这笔佣金是应付、已批准还是已付。'),
    readLimit: 50,
    primary: 'title',
    status: 'stage',
    fields: [
      field('title', 'Customer', '客户', 'text', {}, true),
      field('partner', 'Partner', '伙伴', 'relation', relation(slug('partners'))),
      field('stage', 'Stage', '阶段', 'select', choices(
        ['lead', 'Lead', '线索'],
        ['qualified', 'Qualified', '已确认', 'accent'],
        ['won', 'Won', '成交', 'positive'],
        ['lost', 'Lost', '丢单', 'danger'],
      )),
      field('referred-on', 'Referred', '推荐日期', 'date'),
      field('deal-value', 'First-year value ($)', '首年金额（美元）', 'number'),
      field('closed-on', 'Closed', '结单日期', 'date'),
      field('commission', 'Commission ($)', '佣金（美元）', 'number'),
      field('commission-status', 'Commission', '佣金状态', 'select', choices(
        ['owed', 'Owed', '应付', 'warning'],
        ['approved', 'Approved', '已批准', 'accent'],
        ['paid', 'Paid', '已付', 'positive'],
      )),
      field('written-by', 'Written by', '写入者', 'text'),
      field('notes', 'Notes', '备注', 'longtext'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every referral, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'referred-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'partner', 'stage', 'deal-value', 'commission', 'commission-status'] } },
      { slug: 'owed', name: 'Commission owed', description: 'Won referrals whose commission is not paid', type: 'table', config: { filters: [{ fieldSlug: 'commission-status', operator: 'equals', value: 'owed' }], sorts: [{ fieldSlug: 'closed-on', direction: 'asc' }], visibleFieldSlugs: ['title', 'partner', 'closed-on', 'commission'] } },
    ],
    agentPrompts: [
      prompt('sync-referrals', loc('Sync referrals from the CRM', '从 CRM 同步推荐记录'),
        skillBody('Read deals in the CRM tagged with a partner since the last sync. Add or update one referral per deal with its stage and first-year value; when a deal is won, set the closed date, the commission at the partner’s rate and status owed. Then update each partner’s last referral, 90-day revenue and commission owed.', '读取上次同步以来 CRM 里标了伙伴的商机。每个商机新增或更新一条推荐记录，写阶段和首年金额；成交时填结单日期、按伙伴比例算的佣金，佣金状态为应付。然后更新每个伙伴的最近推荐、近 90 天收入和应付佣金。')),
      prompt('disputes', loc('Which referrals might be claimed twice?', '哪些推荐可能被重复认领'),
        skillBody('Find customers referred by more than one partner, or referred after they were already in the CRM, and list them with both dates. Do not change anything.', '找出被多个伙伴推荐的客户，或者已经在 CRM 里之后才被推荐的客户，附两个日期列出来。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'payouts',
    slug: slug('payouts'),
    name: 'Payouts',
    localizedName: loc('Payouts', '佣金付款'),
    description: 'Commission payouts to partners: the period, the referrals it covers, the amount, and whether finance approved and paid it.',
    localizedDescription: loc('Commission payouts to partners: the period, the referrals it covers, the amount, and whether finance approved and paid it.', '给伙伴的佣金付款：覆盖的周期和推荐、金额，以及财务是否已批准和付款。'),
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Payout', '付款', 'text', {}, true),
      field('partner', 'Partner', '伙伴', 'relation', relation(slug('partners'))),
      field('amount', 'Amount ($)', '金额（美元）', 'number'),
      field('period-end', 'Covers up to', '覆盖至', 'date'),
      field('status', 'Status', '状态', 'select', choices(
        ['proposed', 'Proposed', '已提议', 'warning'],
        ['approved', 'Approved', '已批准', 'accent'],
        ['paid', 'Paid', '已付', 'positive'],
        ['held', 'Held', '暂缓'],
      )),
      field('paid-on', 'Paid', '付款日期', 'date'),
      field('approved-by', 'Approved by', '批准人', 'text'),
      field('proposed-by', 'Proposed by', '提议者', 'text'),
      field('notes', 'Covers', '包含', 'longtext'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every payout, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'period-end', direction: 'desc' }], visibleFieldSlugs: ['title', 'partner', 'amount', 'status', 'paid-on'] } },
    ],
    agentPrompts: [
      prompt('propose-payouts', loc('Propose this month’s payouts', '提议本月的佣金付款'),
        skillBody('For each partner with commission owed on referrals won before the end of last month, propose one payout with the amount and the referrals it covers. Never approve or send a payment; finance does.', '对每个在上月底前有成交且佣金应付的伙伴，提一笔付款，写清金额和包含哪些推荐。不要批准或发起付款；由财务来做。')),
      prompt('late', loc('Which partners are waiting too long to be paid?', '哪些伙伴等佣金等太久了'),
        skillBody('List won referrals whose commission is still owed more than 30 days after close, oldest first, with the partner and the amount. Do not change anything.', '列出成交超过 30 天佣金仍是应付的推荐，最久的在前，附伙伴和金额。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: 'Partner Reviews',
    localizedName: loc('Partner Reviews', '伙伴月报'),
    description: 'The monthly partner-program review an agent writes from the records above: partner-sourced revenue, pipeline, commission owed and late, tier changes due, dormant partners.',
    localizedDescription: loc('The monthly partner-program review an agent writes from the records above: partner-sourced revenue, pipeline, commission owed and late, tier changes due, dormant partners.', 'Agent 每月根据以上记录写的伙伴月报：伙伴带来的收入、在途商机、应付和逾期佣金、该调整的等级、沉睡的伙伴。'),
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Review', '月报', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(
        ['draft', 'Draft', '草稿', 'warning'],
        ['final', 'Final', '定稿', 'positive'],
      )),
      field('period-start', 'From', '开始', 'date'),
      field('period-end', 'To', '结束', 'date'),
      field('headline', 'Headline', '一句话结论', 'text'),
      field('revenue-90d', 'Partner revenue, 90 days ($)', '近 90 天伙伴收入（美元）', 'number'),
      field('pipeline', 'Partner pipeline ($)', '伙伴在途商机（美元）', 'number'),
      field('commission-owed', 'Commission owed ($)', '应付佣金（美元）', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Review', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every review, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'period-end', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'period-end', 'revenue-90d', 'headline'] } },
    ],
    agentPrompts: [
      prompt('write-review', loc('Write this month’s partner review', '写本月的伙伴月报'),
        skillBody('Write the review for last month from the partners, referrals and payouts: a one-line headline, partner-sourced revenue over 90 days, pipeline, top partners, commission owed and anything paid late, tier changes due, dormant partners and partners stuck in onboarding. Save it as a draft.', '根据伙伴、推荐和付款写上个月的月报：一句话结论、近 90 天伙伴带来的收入、在途商机、头部伙伴、应付佣金及逾期、该调整的等级、沉睡伙伴和卡在接入阶段的伙伴。保存为草稿。')),
      prompt('compare-months', loc('What changed since last month?', '和上个月比有什么变化'),
        skillBody('Compare the two latest reviews and the referrals and payouts between them. Do not change anything.', '对比最近两份月报及期间的推荐和付款。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('ask-program', loc('How is the partner program doing?', '伙伴计划现在怎么样'),
    skillBody('Answer as the head of partnerships: revenue from partners over 90 days, pipeline, active partners, commission owed and how much of it is late; then every late commission, every tier change due, every dormant partner and every partner stuck in onboarding, each with its manager. Keep it to one screen. Do not change anything.', '以伙伴负责人的口吻回答：近 90 天伙伴带来的收入、在途商机、合作中的伙伴数、应付佣金及逾期部分；然后列出每笔逾期佣金、每个该调整的等级、每个沉睡伙伴和每个卡在接入阶段的伙伴，各附伙伴经理。控制在一屏以内。不要修改任何记录。'), 'read-only'),
  prompt('weekly-sync', loc('Run this week’s partner sync', '跑本周伙伴同步'),
    skillBody('Sync referrals from the CRM, compute commission on newly won deals, update each partner’s last referral, 90-day revenue and commission owed, and list late commissions, tier changes due and dormant partners. Never change a tier, a rate or a payment yourself.', '从 CRM 同步推荐，给新成交的商机算佣金，更新每个伙伴的最近推荐、近 90 天收入和应付佣金，并列出逾期佣金、该调整的等级和沉睡伙伴。不要自己修改等级、佣金比例或付款。')),
  prompt('write-review', loc('Write this month’s partner review', '写本月的伙伴月报'),
    skillBody('Write the review for last month: headline, partner revenue, pipeline, top partners, commission owed and late, tier changes, dormant and stuck partners. Save it as a draft.', '写上个月的月报：一句话结论、伙伴收入、在途商机、头部伙伴、应付及逾期佣金、等级调整、沉睡和卡住的伙伴。保存为草稿。')),
  prompt('wake-up', loc('Which dormant partners are worth waking up?', '哪些沉睡伙伴值得唤醒'),
    skillBody('List dormant partners by the revenue they brought in before going quiet, with the last referral and one sentence on what to offer. Draft nothing to send. Do not change anything.', '按沉睡前带来的收入列出沉睡伙伴，附最近推荐和一句话建议给什么。不要起草要发出的内容。不要修改任何记录。'), 'read-only'),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Partner Program',
  title: loc('Partner Program', '合作伙伴计划'),
  description: 'Agencies, affiliates, resellers and integration partners in one program: an agent syncs every referral from the CRM, works out the commission, and flags the partners waiting too long to be paid, the ones who earned a better tier and the ones going quiet.',
  localizedDescription: loc(
    'Agencies, affiliates, resellers and integration partners in one program: an agent syncs every referral from the CRM, works out the commission, and flags the partners waiting too long to be paid, the ones who earned a better tier and the ones going quiet.',
    '代理公司、联盟推广者、经销商和集成伙伴放进一个计划里：Agent 从 CRM 同步每一条推荐、算出佣金，并标出等佣金太久的、该升级的、快要沉睡的伙伴。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#db2777' },
  asOf: '2026-12-07',
  // Revenue and tiers look back this many days.
  revenueWindowDays: 90,
  // Won revenue over the window that each tier needs.
  tierThresholds: { silver: 15000, gold: 40000 },
  // Commission still owed this many days after close is late.
  payoutTermDays: 30,
  // An active partner with no referral for this many days is dormant.
  dormantDays: 60,
  // A partner onboarding this many days with no referral is stuck.
  onboardingDays: 30,
  folder: { name: 'Partner Program', slug: APP, description: 'Every agency, affiliate, reseller and integration partner, the referrals they bring in synced from the CRM, the commission each one earns, and the payouts finance approves.' },
  airApp: { name: 'Partner Program', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side
  // sort, so a program with years of referrals still opens on the current rows.
  sources: [
    { key: 'partners', base: 'partners', limit: 50, sort: { fieldSlug: 'last-referral', fieldType: 'date', direction: 'desc' } },
    { key: 'referrals', base: 'referrals', limit: 50, sort: { fieldSlug: 'referred-on', fieldType: 'date', direction: 'desc' } },
    { key: 'payouts', base: 'payouts', limit: 50, sort: { fieldSlug: 'period-end', fieldType: 'date', direction: 'desc' } },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'period-end', fieldType: 'date', direction: 'desc' } },
  ],
  // Overview counts and sums asked of the server once a table outgrows the loaded page.
  totals: [
    { base: 'partners', by: 'status', sums: ['revenue-90d', 'commission-owed'] },
    { base: 'referrals', by: 'stage', sums: ['deal-value'] },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count', 'records.groupBy'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Every partner paid on time, every tier earned', '每个伙伴按时拿到佣金，等级名副其实'),
    detail_modes: { partners: 'page', referrals: 'split', payouts: 'split', reviews: 'split' },
    recentDays: 7,
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. People set every tier and commission rate, approve every payout and send every payment; an agent syncs referrals, works out commission and proposes.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。每个伙伴的等级和佣金比例、每笔付款的批准和发出，都由人来定；Agent 只同步推荐、计算佣金并提出建议。',
  ),
};
