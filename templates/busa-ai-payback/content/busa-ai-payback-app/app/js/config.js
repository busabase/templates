// The app's own declaration of the workspace it reads. This file is the source:
// `scripts/sync-content.mjs` (template root) generates every
// `content/<base>/base.json` and `records.ndjson` from it, so edit fields,
// views and node prompts here and re-run the script — never the generated files.

const loc = (en, zh) => ({ en, 'zh-CN': zh });
// Base, field and choice names carry both languages: an owner who opens the
// table itself, not the app, should still be able to read it.
const both = (en, zh) => `${en} ${zh}`;

const field = (slug, en, zh, type, options = {}, required = false) => ({
  slug, name: both(en, zh), localizedName: loc(en, zh), type, required, options,
});
// Choice ids are the stable values agents write; names are for people.
const choices = (...items) => ({
  choices: items.map(([id, en, zh, tone = 'neutral']) => ({ id, name: both(en, zh), localizedName: loc(en, zh), tone })),
});
const relation = (targetBaseSlug, multiple = false) => ({ targetBaseSlug, multiple });

// Every prompt body names the skill that owns the job, so the agent reads the
// playbook before it touches data. Busabase adds the line naming the node.
const prompt = (key, label, body, intent = 'change') => ({ key, label, body, intent });
const skillBody = (en, zh) => loc(
  `Read the \`busa-ai-payback\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-ai-payback\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-ai-payback';
const slug = (key) => `${APP}-${key}`;

const bases = [
  {
    key: 'workflows',
    slug: slug('workflows'),
    name: both('Workflows', '工作事项'),
    localizedName: loc('Workflows', '工作事项'),
    description: 'One row per piece of work the company does again and again, timed from request to finished: how many days and how many hands-on hours it took before AI, how many it takes now, and what the AI on it costs a month. 公司反复在做的每一件事：用 AI 以前要几天、几小时，现在要几天、几小时，这件事上每月花多少 AI 钱。',
    readLimit: 50,
    primary: 'name',
    status: 'ai-mode',
    fields: [
      field('name', 'Work', '事项', 'text', {}, true),
      field('department', 'Department', '部门', 'text'),
      field('owner', 'Owner', '负责人', 'text'),
      field('from-to', 'Counted from → to', '从哪算到哪', 'text'),
      field('before-days', 'Before: days', '以前：天数', 'number'),
      field('before-hours', 'Before: hands-on hours', '以前：动手小时', 'number'),
      field('now-days', 'Now: days', '现在：天数', 'number'),
      field('now-hours', 'Now: hands-on hours', '现在：动手小时', 'number'),
      field('measured-on', 'Last timed', '最近计时', 'date'),
      field('jobs-per-month', 'Times a month', '每月次数', 'number'),
      field('hour-cost', 'Cost of one staff hour', '每小时人工成本', 'number'),
      field('ai-cost', 'AI cost a month', '每月 AI 花费', 'number'),
      field('ai-mode', 'How AI is used', 'AI 用法', 'select', choices(
        ['solo', 'Each on their own', '各用各的', 'warning'],
        ['shared', 'Team shares one', '团队共用', 'accent'],
        ['connected', 'Wired into the work', '接进流程', 'positive'],
      )),
      field('note', 'What is going on', '现状', 'longtext'),
    ],
    views: [
      { slug: 'all', name: both('All work', '全部事项'), description: 'Every workflow, before and now', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'ai-cost', direction: 'desc' }], visibleFieldSlugs: ['name', 'department', 'before-days', 'now-days', 'before-hours', 'now-hours', 'ai-cost', 'ai-mode'] } },
      { slug: 'solo', name: both('Each on their own', '各用各的'), description: 'Work where everyone uses AI alone', type: 'table', config: { filters: [{ fieldSlug: 'ai-mode', operator: 'equals', value: 'solo' }], sorts: [{ fieldSlug: 'ai-cost', direction: 'desc' }], visibleFieldSlugs: ['name', 'department', 'owner', 'before-days', 'now-days', 'ai-cost'] } },
    ],
    agentPrompts: [
      prompt('explain', loc('Why is this work not getting faster?', '这件事为什么没变快'),
        skillBody('For the work I name, show days and hands-on hours before and now, how much of the time is waiting, the verdict by the skill’s rule, and the one or two things it waits for. Suggest one fix. Do not change anything.', '针对我说的这件事，列出以前和现在的天数、动手小时，算出有多少时间在等，按 Skill 的规则给结论，说清楚它在等什么，并给一条改进建议。不要修改任何记录。'), 'read-only'),
      prompt('add-work', loc('Add a piece of work to time', '加一件要计时的事'),
        skillBody('Add the work I describe: name, department, owner, where counting starts and ends, times a month. Ask me how long it took before AI; if nobody knows, leave it empty and add a fix to measure it. Never guess a number.', '把我说的这件事加进来：名称、部门、负责人、从哪算到哪、每月几次。问我用 AI 以前要多久；没人知道就空着，并加一条「先测一下」的改进项。不要猜数字。')),
    ],
  },
  {
    key: 'timings',
    slug: slug('timings'),
    name: both('Timings', '计时记录'),
    localizedName: loc('Timings', '计时记录'),
    description: 'One row each time a piece of work was timed, before AI or now: days from request to finished, hands-on hours, how many jobs were sampled and where the times came from. 每次计时记一行：从提出到办完几天、动手几小时、抽了几单、时间从哪来。',
    readLimit: 50,
    primary: 'title',
    status: 'period',
    fields: [
      field('title', 'Timing', '计时', 'text', {}, true),
      field('workflow', 'Work', '事项', 'relation', relation(slug('workflows'))),
      field('period', 'Period', '阶段', 'select', choices(
        ['before', 'Before AI', '用 AI 以前'],
        ['now', 'Now', '现在', 'accent'],
      )),
      field('timed-on', 'Date', '日期', 'date'),
      field('days', 'Days, request to finished', '天数（提出到办完）', 'number'),
      field('hours', 'Hands-on hours', '动手小时', 'number'),
      field('sample', 'Jobs sampled', '抽样单数', 'number'),
      field('written-by', 'Timed by', '计时者', 'text'),
      field('source', 'Where the times come from', '时间从哪来', 'longtext'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every timing, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'timed-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'workflow', 'period', 'days', 'hours', 'sample', 'timed-on'] } },
    ],
    agentPrompts: [
      prompt('time-it', loc('Time a piece of work again', '给一件事重新计时'),
        skillBody('For the work I name, take at least ten finished jobs from the last 30 days, read the start and finish times from the system that holds them, and the hands-on hours from edit logs or the people who did it. Write one timing with the sample size and source, then update the work’s now-days, now-hours and last timed. Never use an estimate as a timing.', '针对我说的这件事，从近 30 天办完的里取至少 10 单，从系统里读开始和结束时间，动手小时从操作记录或当事人那里取。写一条计时记录，注明抽样数和来源，然后更新这件事的现在天数、动手小时和最近计时。不要拿估计当计时。')),
      prompt('trend', loc('What got faster since last quarter?', '和上季度比哪些变快了'),
        skillBody('Compare the timings of the last 90 days with the ones before them, work by work. Do not change anything.', '逐件对比近 90 天和之前的计时。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'bills',
    slug: slug('bills'),
    name: both('AI Bills', '账单'),
    localizedName: loc('AI Bills', 'AI 账单'),
    description: 'What the company paid for AI in a month, by department and tool, with seats paid and seats used. 公司一个月在 AI 上付的钱，按部门和工具列，附买了几个席位、几个在用。',
    readLimit: 50,
    primary: 'title',
    status: 'kind',
    fields: [
      field('title', 'Bill', '账单', 'text', {}, true),
      field('department', 'Department', '部门', 'text'),
      field('kind', 'Kind', '类型', 'select', choices(
        ['seats', 'Staff seats', '员工账号', 'accent'],
        ['service', 'Service', '专项服务'],
        ['usage', 'Pay as you go', '按量付费', 'warning'],
      )),
      field('billed-on', 'Month end', '账单月末', 'date'),
      field('amount', 'Amount', '金额', 'number'),
      field('seats', 'Seats paid', '买了几个', 'number'),
      field('seats-used', 'Seats used', '几个在用', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
    ],
    views: [
      { slug: 'latest', name: both('Latest month', '最新月份'), description: 'Bills, newest month first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'billed-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'department', 'kind', 'amount', 'seats', 'seats-used', 'billed-on'] } },
    ],
    agentPrompts: [
      prompt('read-bills', loc('Read last month’s AI bills', '读上个月的 AI 账单'),
        skillBody('From invoices, the company card and each tool’s admin page, write one bill per department and tool for last month, with seats paid and seats used in the last 30 days. Then say how much of the total no piece of work accounts for.', '从发票、公司卡和各工具后台，给上个月按部门、按工具各写一条账单，附买了几个席位、近 30 天几个在用。然后说明总额里有多少对不上任何一件事。')),
      prompt('idle', loc('Which AI seats is nobody using?', '哪些 AI 账号没人用'),
        skillBody('List departments by unused seats and what they cost a month. Count seats, never name people. Do not change anything.', '按部门列出没人用的席位和每月费用。只数席位，不点名。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'fixes',
    slug: slug('fixes'),
    name: both('Fixes', '改进事项'),
    localizedName: loc('Fixes', '改进事项'),
    description: 'What will be done about work that is not getting faster or is not worth its AI bill: what blocks it, the fix, who does it and by when. 没变快或不划算的事准备怎么改：卡在哪、怎么改、谁来做、哪天前做完。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Fix', '改进', 'text', {}, true),
      field('workflow', 'Work', '事项', 'relation', relation(slug('workflows'))),
      field('blocker', 'What blocks it', '卡在哪', 'select', choices(
        ['approval', 'Waiting for a decision', '等人拍板', 'danger'],
        ['disconnected', 'AI not connected', '各干各的', 'warning'],
        ['rekeying', 'Typed in twice', '重复录入', 'warning'],
        ['nobody-reads', 'Nobody uses the result', '做了没人看'],
        ['unused', 'Paid, not used', '买了没人用'],
        ['not-measured', 'Never timed', '没量过'],
      )),
      field('status', 'Status', '状态', 'select', choices(
        ['open', 'Open', '待开始', 'warning'],
        ['in-progress', 'In progress', '进行中', 'accent'],
        ['done', 'Done', '已完成', 'positive'],
        ['dropped', 'Dropped', '不做了'],
      )),
      field('owner', 'Owner', '负责人', 'text'),
      field('due-date', 'Due', '截止', 'date'),
      field('proposed-by', 'Proposed by', '提出者', 'text'),
      field('plan', 'What to do', '怎么做', 'longtext'),
    ],
    views: [
      { slug: 'by-due', name: both('By due date', '按截止日'), description: 'Every fix, soonest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'due-date', direction: 'asc' }], visibleFieldSlugs: ['title', 'workflow', 'blocker', 'status', 'owner', 'due-date'] } },
    ],
    agentPrompts: [
      prompt('propose-fix', loc('Propose a fix for work that is stuck', '给一件没变快的事提个改法'),
        skillBody('For the work I name, find what it waits for, name one blocker, and add one fix a person can finish in two weeks, with an owner and a date. Prefer connecting what people already use over buying another tool.', '针对我说的这件事，找出它在等什么，认定一个卡点，加一条两周内能做完的改进，写明负责人和日期。优先把大家已经在用的接起来，不要先想着再买工具。')),
      prompt('late-fixes', loc('Which fixes are late?', '哪些改进拖了'),
        skillBody('List fixes not done past their due date, with the owner and what the delay costs a month. Do not change anything.', '列出过了截止日还没做完的改进，附负责人和每拖一个月的代价。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('worth-it', loc('We pay for AI every month. Is it working?', '每个月给员工配 AI，到底有没有用'),
    skillBody('Answer the owner in plain words on one screen: what AI cost last month; how many pieces of work really got faster, named; which ones people do faster but still finish no sooner, and what they wait for; which ones are not worth the money; how much spend no work accounts for; and the three fixes to push this week. Do not change anything.', '用大白话在一屏内回答老板：上个月 AI 花了多少；哪几件事真的变快了；哪几件人快了、事没快，它们在等什么；哪几件不划算；有多少钱对不上任何一件事；这周该推哪三条改进。不要修改任何记录。'), 'read-only'),
  prompt('monthly-check', loc('Run this month’s AI check-up', '做一次本月 AI 体检'),
    skillBody('Read last month’s AI bills, time every piece of work again from the systems that hold it, update before and now, and propose one fix for each piece of work that is busy or not worth it and has none open. List what you could not time.', '读上个月的 AI 账单，从系统里给每件事重新计时，更新现在的数字；对「人快事没快」和「不划算」又没有改进项的，各提一条。没法计时的列出来。')),
  prompt('what-to-stop', loc('What should we stop paying for?', '哪些 AI 钱可以先停'),
    skillBody('List the work that is not worth its AI bill and the seats nobody uses, with the money a month each would save. Do not change anything and never cancel anything.', '列出不划算的事和没人用的账号，各能省多少钱一个月。不要修改任何记录，也不要取消任何东西。'), 'read-only'),
  prompt('copy-winner', loc('What works, and where else could it work?', '哪些做法见效了，还能搬到哪'),
    skillBody('Take the work that really got faster, say what was done differently, and name two other pieces of work where the same approach would help. Do not change anything.', '挑出真的变快的事，说清楚做法有什么不同，再指出两件可以照搬的事。不要修改任何记录。'), 'read-only'),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'AI Payback',
  title: loc('AI Payback', 'AI 提效账本'),
  description: 'Every employee has AI, so why is the company no faster? This times each piece of work from request to finished, before AI and now, splits it into working and waiting, and sets it against what the AI costs.',
  localizedDescription: loc(
    'Every employee has AI, so why is the company no faster? This times each piece of work from request to finished, before AI and now, splits it into working and waiting, and sets it against what the AI costs.',
    '给每个员工都配了 AI，公司怎么还没变快？这本账给每件事从提出到办完计时，以前和现在对比，分清多少时间在干活、多少时间在等，再和 AI 花的钱放在一起算。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#b45309' },
  asOf: '2026-12-14',
  currency: 'CNY',
  hoursPerDay: 8,
  // Work counts as really faster from this cut in days, request to finished.
  fasterBy: 0.2,
  // A timing older than this no longer proves anything.
  timingDays: 60,
  folder: { name: 'AI Payback', slug: APP, description: 'Which work AI really made faster, which it only made busier, and what it all costs. 哪些事 AI 真的做快了，哪些只是人更忙了，一共花了多少钱。' },
  airApp: { name: 'AI Payback', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side sort.
  sources: [
    { key: 'workflows', base: 'workflows', limit: 50, sort: { fieldSlug: 'measured-on', fieldType: 'date', direction: 'desc' } },
    { key: 'timings', base: 'timings', limit: 50, sort: { fieldSlug: 'timed-on', fieldType: 'date', direction: 'desc' } },
    { key: 'bills', base: 'bills', limit: 50, sort: { fieldSlug: 'billed-on', fieldType: 'date', direction: 'desc' } },
    { key: 'fixes', base: 'fixes', limit: 50, sort: { fieldSlug: 'due-date', fieldType: 'date', direction: 'asc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Did the work get faster, or only the people?', '是事快了，还是只有人快了？'),
    detail_modes: { workflows: 'page', timings: 'split', bills: 'split', fixes: 'split' },
    icons: { workflows: 'folder-kanban', timings: 'git-merge', bills: 'file-text', fixes: 'badge-check' },
    no_owner: ['bills'],
    money: ['hour-cost', 'ai-cost', 'amount'],
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. It times work, never people: no ranking of employees, no names on unused seats. People decide what to fix, what to stop paying for and who does it.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。它只给「事」计时，不给人打分：不排员工名次，也不点名谁没用账号。改什么、停什么、谁来做，都由人来定。',
  ),
};
