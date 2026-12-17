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
  `Read the \`busa-fundraise\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-fundraise\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-fundraise';
const slug = (key) => `${APP}-${key}`;

// Where an investor is in this round. The order is the order of the process;
// `passed` can come from any stage. model.js#STAGES uses the same ids.
const STAGE = choices(
  ['target', 'Target', '目标名单'],
  ['intro', 'Intro', '已引荐'],
  ['first-meeting', 'First meeting', '首次会面', 'accent'],
  ['partner-meeting', 'Partner meeting', '合伙人会', 'accent'],
  ['diligence', 'Diligence', '尽调中', 'accent'],
  ['term-sheet', 'Term sheet', '已出 TS', 'warning'],
  ['committed', 'Committed', '已承诺', 'positive'],
  ['passed', 'Passed', '已放弃', 'danger'],
);

const bases = [
  {
    key: 'investors',
    slug: slug('investors'),
    name: 'Investors',
    localizedName: loc('Investors', '投资人'),
    description: 'Every fund, corporate investor and angel in this round’s pipeline: who the partner is, which founder owns the relationship, the stage, the check they might write, when we last spoke, the agreed next step and its date.',
    localizedDescription: loc('Every fund, corporate investor and angel in this round’s pipeline: who the partner is, which founder owns the relationship, the stage, the check they might write, when we last spoke, the agreed next step and its date.', '本轮融资管道里的每一家基金、产业资本和天使投资人：对接合伙人是谁、我方由哪位创始人负责、进展到哪一步、可能投多少、最近一次联系是什么时候、约定的下一步和日期。'),
    readLimit: 50,
    primary: 'name',
    status: 'stage',
    fields: [
      field('name', 'Investor', '投资方', 'text', {}, true),
      field('type', 'Type', '类型', 'select', choices(
        ['vc', 'Venture fund', '风险投资', 'accent'],
        ['cvc', 'Corporate', '产业资本', 'neutral'],
        ['angel', 'Angel', '天使', 'neutral'],
      )),
      field('holder', 'Existing investor', '现有股东', 'select', choices(
        ['existing', 'Existing', '现有股东', 'positive'],
        ['new', 'New', '新投资方', 'neutral'],
      )),
      field('partner', 'Partner', '对接合伙人', 'text'),
      field('owner', 'Our owner', '我方负责人', 'text'),
      field('stage', 'Stage', '进展', 'select', STAGE),
      field('role', 'Role', '角色', 'select', choices(
        ['lead', 'Could lead', '可领投', 'accent'],
        ['follow', 'Follow', '跟投', 'neutral'],
      )),
      field('check-size', 'Expected check ($)', '预期金额（美元）', 'number'),
      field('committed-amount', 'Committed ($)', '已承诺金额（美元）', 'number'),
      field('intro-from', 'Intro from', '引荐人', 'text'),
      field('last-contact', 'Last contact', '最近联系', 'date'),
      field('next-step', 'Next step', '下一步', 'text'),
      field('next-step-due', 'Next step due', '下一步截止', 'date'),
      field('open-requests', 'Open diligence requests', '未完成的尽调请求', 'number'),
      field('summary', 'Latest word', '最新情况', 'longtext'),
    ],
    views: [
      { slug: 'pipeline', name: 'Pipeline', description: 'Every investor, with stage and next step', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'next-step-due', direction: 'asc' }], visibleFieldSlugs: ['name', 'stage', 'partner', 'owner', 'check-size', 'last-contact', 'next-step', 'next-step-due'] } },
      { slug: 'committed', name: 'Committed', description: 'Investors who have committed to this round', type: 'table', config: { filters: [{ fieldSlug: 'stage', operator: 'equals', value: 'committed' }], sorts: [], visibleFieldSlugs: ['name', 'type', 'holder', 'committed-amount', 'last-contact'] } },
    ],
    agentPrompts: [
      prompt('brief-meeting', loc('Brief me before my meeting with this investor', '和这家投资方开会前给我讲讲'),
        skillBody('For the investor I name, give a one-screen brief: the partner, the stage, the check, who introduced us, the last five touchpoints and what was said, open diligence requests, the agreed next step, and three questions they are likely to ask with the numbers to answer them. Do not change anything.', '针对我说的投资方，给一屏简报：对接合伙人、进展、金额、引荐人、最近五次往来及内容、未完成的尽调请求、约定的下一步，以及对方可能问的三个问题和回答用的数字。不要修改任何记录。'), 'read-only'),
      prompt('update-after-meeting', loc('Update this investor after a meeting', '开完会后更新这家投资方'),
        skillBody('Record what I tell you about the meeting as one touchpoint with today’s date. Then update the investor: `last-contact`, `stage` if it moved, the agreed `next-step` and `next-step-due`, and a one-sentence `summary`. Log each document they asked for as a diligence request.', '把我说的会议情况记成一条往来记录，日期是今天。然后更新这家投资方：`last-contact`、有变化时更新 `stage`、约定的 `next-step` 和 `next-step-due`，以及一句话的 `summary`。对方要的每份材料各记一条尽调请求。')),
    ],
  },
  {
    key: 'touchpoints',
    slug: slug('touchpoints'),
    name: 'Touchpoints',
    localizedName: loc('Touchpoints', '往来记录'),
    description: 'One row for every meeting, call, email, document request or note with an investor: what was said, the stage it moved to, and which agent or person wrote it.',
    localizedDescription: loc('One row for every meeting, call, email, document request or note with an investor: what was said, the stage it moved to, and which agent or person wrote it.', '和投资方的每一次会面、电话、邮件、材料请求或备注记一行：说了什么、推进到哪个阶段、是哪个 Agent 或哪个人写的。'),
    readLimit: 50,
    primary: 'title',
    status: 'kind',
    fields: [
      field('title', 'Touchpoint', '往来', 'text', {}, true),
      field('investor', 'Investor', '投资方', 'relation', relation(slug('investors'))),
      field('kind', 'Kind', '类型', 'select', choices(
        ['meeting', 'Meeting', '会面', 'accent'],
        ['call', 'Call', '电话', 'accent'],
        ['email', 'Email', '邮件', 'neutral'],
        ['request', 'Request', '材料请求', 'neutral'],
        ['note', 'Note', '备注', 'warning'],
      )),
      field('occurred-on', 'Date', '日期', 'date'),
      field('moved-to', 'Moved to', '推进到', 'select', STAGE),
      field('written-by', 'Written by', '写入者', 'text'),
      field('writer', 'Writer', '写入方', 'select', choices(
        ['agent', 'Agent', 'Agent', 'accent'],
        ['person', 'Person', '人', 'neutral'],
      )),
      field('notes', 'What happened', '内容', 'longtext'),
      field('source-url', 'Source link', '来源链接', 'url'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every touchpoint, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'occurred-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'investor', 'kind', 'occurred-on', 'moved-to', 'written-by'] } },
      { slug: 'notes', name: 'Notes', description: 'What a founder heard that is not in any email or calendar', type: 'table', config: { filters: [{ fieldSlug: 'kind', operator: 'equals', value: 'note' }], sorts: [{ fieldSlug: 'occurred-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'investor', 'occurred-on', 'written-by'] } },
    ],
    agentPrompts: [
      prompt('log-touchpoint', loc('Log what I heard from an investor', '记下我从投资方那里听到的'),
        skillBody('Record what I tell you about the investor I name as one touchpoint: the kind, today’s date, me as the writer and what was said in my words. If the stage moved, set `moved-to` and update the investor’s `stage`; update `last-contact` unless it is a note.', '把我说的关于某家投资方的情况记成一条往来记录：类型、今天的日期、写入者是我、内容用我的原话。如果进展变了，填 `moved-to` 并更新投资方的 `stage`；不是备注的话同时更新 `last-contact`。')),
      prompt('what-moved', loc('What moved in the round this week?', '这周融资推进了什么'),
        skillBody('Summarise the touchpoints of the last seven days by investor, furthest along first: what happened, which stage moved, and which agent or person wrote it. Do not change anything.', '按投资方汇总最近七天的往来，进展最快的排前面：发生了什么、哪个阶段推进了、每条是哪个 Agent 或哪个人写的。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'requests',
    slug: slug('requests'),
    name: 'Diligence Requests',
    localizedName: loc('Diligence Requests', '尽调请求'),
    description: 'Every document or answer an investor asked for: what they asked, who on our side owns it, the date we promised, and where the answer comes from.',
    localizedDescription: loc('Every document or answer an investor asked for: what they asked, who on our side owns it, the date we promised, and where the answer comes from.', '投资方要的每一份材料或每一个答案：要的是什么、我方谁负责、答应的日期、答案从哪里来。'),
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Request', '请求', 'text', {}, true),
      field('investor', 'Investor', '投资方', 'relation', relation(slug('investors'))),
      field('status', 'Status', '状态', 'select', choices(
        ['open', 'Open', '待处理', 'warning'],
        ['in-progress', 'In progress', '准备中', 'accent'],
        ['sent', 'Sent', '已发送', 'positive'],
        ['dropped', 'Dropped', '已取消', 'neutral'],
      )),
      field('owner', 'Owner', '负责人', 'text'),
      field('asked-on', 'Asked', '提出日期', 'date'),
      field('due-date', 'Promised by', '答应日期', 'date'),
      field('logged-by', 'Logged by', '记录者', 'text'),
      field('detail', 'What they asked', '对方要什么', 'longtext'),
      field('plan', 'Where the answer comes from', '答案从哪来', 'longtext'),
    ],
    views: [
      { slug: 'by-due', name: 'By promised date', description: 'Every request, soonest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'due-date', direction: 'asc' }], visibleFieldSlugs: ['title', 'investor', 'status', 'owner', 'due-date'] } },
    ],
    agentPrompts: [
      prompt('draft-answer', loc('Prepare the answer to a diligence request', '准备一条尽调请求的答案'),
        skillBody('For the request I name, gather the answer from our own records and documents, write in `plan` where each number comes from, and set the request to in progress. Draft the reply for me to send; never send anything to an investor yourself.', '针对我说的请求，从我们自己的记录和文档里整理答案，在 `plan` 里写清每个数字的出处，并把请求改为准备中。起草回复交给我发送；不要自己给投资方发送任何东西。')),
      prompt('chase-requests', loc('Which diligence requests are late?', '哪些尽调请求已经超期'),
        skillBody('List open requests past the date we promised, with the investor, the owner and how late each is, furthest-along investor first. Do not change anything.', '列出超过答应日期仍未完成的请求，附投资方、负责人和超期天数，进展最快的投资方排前面。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'updates',
    slug: slug('updates'),
    name: 'Investor Updates',
    localizedName: loc('Investor Updates', '投资人月报'),
    description: 'The monthly update to existing investors, drafted by an agent from the company’s numbers and the round’s progress, and sent by a founder.',
    localizedDescription: loc('The monthly update to existing investors, drafted by an agent from the company’s numbers and the round’s progress, and sent by a founder.', '给现有股东的月度更新：Agent 根据公司数据和融资进展起草，由创始人发送。'),
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Update', '月报', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(
        ['draft', 'Draft', '草稿', 'warning'],
        ['approved', 'Approved', '已审定', 'accent'],
        ['sent', 'Sent', '已发送', 'positive'],
      )),
      field('period-start', 'From', '开始', 'date'),
      field('period-end', 'To', '结束', 'date'),
      field('headline', 'Headline', '一句话结论', 'text'),
      field('mrr', 'MRR ($)', 'MRR（美元）', 'number'),
      field('mrr-growth-pct', 'MRR growth (%)', 'MRR 环比（%）', 'number'),
      field('net-burn', 'Net burn ($)', '月净消耗（美元）', 'number'),
      field('cash', 'Cash ($)', '账上现金（美元）', 'number'),
      field('runway-months', 'Runway (months)', '可撑月数', 'number'),
      field('round-target', 'Round target ($)', '本轮目标（美元）', 'number'),
      field('committed-total', 'Committed ($)', '已承诺（美元）', 'number'),
      field('late-stage-total', 'In diligence or term sheet ($)', '尽调及 TS 阶段（美元）', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Update', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every investor update, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'period-end', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'period-end', 'mrr', 'headline'] } },
    ],
    agentPrompts: [
      prompt('write-update', loc('Draft this month’s investor update', '起草本月的投资人月报'),
        skillBody('Draft the update for last month from the company’s numbers and this round’s records: a one-line headline, MRR and its growth, net burn, cash and runway, the round’s progress (committed, in diligence or term sheet, against the target), three highlights, one lowlight, and up to three asks of existing investors. Save it as a draft; a founder approves and sends it.', '根据公司数据和本轮记录起草上个月的月报：一句话结论、MRR 及环比、月净消耗、现金和可撑月数、本轮进展（已承诺、尽调及 TS 阶段对比目标）、三个亮点、一个不足，以及最多三个请现有股东帮忙的事。保存为草稿；由创始人审定并发送。')),
      prompt('compare-months', loc('What changed since last month’s update?', '和上个月的月报相比有什么变化'),
        skillBody('Compare the two latest updates: MRR, burn, runway, committed and late-stage amounts, and which investors moved stage between them. Do not change anything.', '对比最近两份月报：MRR、消耗、可撑月数、已承诺和后期阶段金额，以及两份之间哪些投资方推进了阶段。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('ask-round', loc('Where does the round stand?', '这轮融资现在到哪了'),
    skillBody('Answer as the CEO: committed against the target, how much sits in diligence or term sheet, how many conversations are active; then every investor in diligence or term sheet with the next step and date; then every overdue next step and every investor gone quiet for 14 days. Keep it to one screen. Do not change anything.', '以 CEO 的口吻回答：先说已承诺多少、目标多少、尽调及 TS 阶段有多少、活跃的有几家；再列出每家处于尽调或 TS 阶段的投资方及下一步和日期；然后列出所有超期的下一步和 14 天没联系的投资方。控制在一屏以内。不要修改任何记录。'), 'read-only'),
  prompt('daily-sweep', loc('Run today’s fundraising sweep', '跑今天的融资巡检'),
    skillBody('Read the founders’ inbox and calendar since the last sweep. For each investor email, meeting or call, write a touchpoint and update the investor’s last contact, stage and next step; log each document they asked for as a diligence request. Then list the next steps due in the next two days and the investors gone quiet.', '读取上次巡检以来创始人的邮箱和日历。每一封投资方邮件、每一次会面或电话，写一条往来记录并更新这家投资方的最近联系、进展和下一步；对方要的每份材料各记一条尽调请求。最后列出未来两天到期的下一步和失联的投资方。')),
  prompt('write-update', loc('Draft this month’s investor update', '起草本月的投资人月报'),
    skillBody('Draft the update for last month from the company’s numbers and this round’s records: headline, MRR and growth, net burn, cash and runway, the round’s progress, three highlights, one lowlight and up to three asks. Save it as a draft for a founder to approve and send.', '根据公司数据和本轮记录起草上个月的月报：一句话结论、MRR 及环比、月净消耗、现金和可撑月数、本轮进展、三个亮点、一个不足和最多三个请求。保存为草稿，由创始人审定并发送。')),
  prompt('who-to-chase', loc('Who should I follow up with today?', '今天该跟进谁'),
    skillBody('List every overdue next step, then every active investor with no contact for 14 days, then every late diligence request, each with what to say in one sentence. Draft nothing to send. Do not change anything.', '先列出超期的下一步，再列出 14 天没联系的活跃投资方，然后是超期的尽调请求，每条附一句话该说什么。不要起草要发出的内容。不要修改任何记录。'), 'read-only'),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Fundraise Desk',
  title: loc('Fundraise Desk', '融资推进'),
  description: 'Agents read the founders’ inbox, calendar and data room, keep every investor’s stage and next step current, catch the follow-ups that slip, and draft the monthly investor update from the company’s numbers.',
  localizedDescription: loc(
    'Agents read the founders’ inbox, calendar and data room, keep every investor’s stage and next step current, catch the follow-ups that slip, and draft the monthly investor update from the company’s numbers.',
    'Agent 读取创始人的邮箱、日历和数据室，让每家投资方的进展和下一步保持最新，盯住快要掉的跟进，并根据公司数据起草每月的投资人月报。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#4f46e5' },
  asOf: '2026-11-30',
  // An active investor with no contact in this many days has gone quiet.
  quietWindowDays: 14,
  folder: { name: 'Fundraise Desk', slug: APP, description: 'One round’s investor pipeline that agents keep current from the founders’ inbox, calendar and data room: every investor’s stage and next step, the diligence requests, and the monthly investor update.' },
  airApp: { name: 'Fundraise Desk', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side
  // sort, so a desk with years of touchpoints still opens on the current rows.
  sources: [
    { key: 'investors', base: 'investors', limit: 50, sort: { fieldSlug: 'last-contact', fieldType: 'date', direction: 'desc' } },
    { key: 'touchpoints', base: 'touchpoints', limit: 50, sort: { fieldSlug: 'occurred-on', fieldType: 'date', direction: 'desc' } },
    { key: 'requests', base: 'requests', limit: 50, sort: { fieldSlug: 'due-date', fieldType: 'date', direction: 'asc' } },
    { key: 'updates', base: 'updates', limit: 20, sort: { fieldSlug: 'period-end', fieldType: 'date', direction: 'desc' } },
  ],
  // Overview counts and sums asked of the server once a table outgrows the loaded page.
  totals: [
    { base: 'investors', by: 'stage', sums: ['committed-amount', 'check-size'] },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count', 'records.groupBy'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Every investor, one next step, nothing slips', '每家投资方一个下一步，一个都不掉'),
    detail_modes: { investors: 'page', touchpoints: 'drawer', requests: 'split', updates: 'split' },
    recentDays: 7,
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. Founders own every message to an investor, every term, every signature and every number in the data room; an agent drafts, a founder sends.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。发给投资方的每一条消息、每一个条款、每一次签字、数据室里的每一个数字，都由创始人决定；Agent 起草，创始人发送。',
  ),
};
