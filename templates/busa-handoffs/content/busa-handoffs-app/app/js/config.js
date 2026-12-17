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
  `Read the \`busa-handoffs\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-handoffs\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-handoffs';
const slug = (key) => `${APP}-${key}`;

const bases = [
  {
    key: 'jobs',
    slug: slug('jobs'),
    name: both('Jobs', '在办的事'),
    localizedName: loc('Jobs', '在办的事'),
    description: 'Everything in hand that more than one department has to touch: an order, a quote, a launch, a payment, a contract, a hire. 正在办、要过不止一个部门的事：订单、报价、上新、付款、合同、招人。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Job', '事情', 'text', {}, true),
      field('kind', 'Kind', '类型', 'select', choices(
        ['order', 'Order', '订单', 'accent'], ['quote', 'Quote', '报价'], ['launch', 'Launch', '上新'], ['payment', 'Payment', '付款'],
        ['contract', 'Contract', '合同'], ['hire', 'Hire', '招人'], ['other', 'Other', '其他'],
      )),
      field('status', 'Status', '状态', 'select', choices(
        ['moving', 'In hand', '在办'],
        ['done', 'Done', '办完', 'positive'],
        ['dropped', 'Dropped', '不办了'],
      )),
      field('owner', 'Who wants it done', '谁在推', 'text'),
      field('value', 'Money at stake', '涉及金额', 'number'),
      field('started-on', 'Started', '开始', 'date'),
      field('due-date', 'Promised by', '答应哪天', 'date'),
      field('done-on', 'Done on', '办完日期', 'date'),
      field('note', 'What it is about', '情况', 'longtext'),
    ],
    views: [
      { slug: 'in-hand', name: both('In hand', '在办'), description: 'Everything not finished yet', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'moving' }], sorts: [{ fieldSlug: 'due-date', direction: 'asc' }], visibleFieldSlugs: ['title', 'kind', 'owner', 'value', 'started-on', 'due-date'] } },
    ],
    agentPrompts: [
      prompt('where-is-it', loc('Where is this job, and what does it wait for?', '这件事现在到谁那了，在等什么'),
        skillBody('For the job I name, say whose hands it is in, since when, what it waits for, every stop it made with the days at each, and what would move it today. Do not change anything.', '针对我说的这件事，说清楚现在在谁手里、从哪天开始、在等什么，列出每一站各停了几天，以及今天做什么能让它往下走。不要修改任何记录。'), 'read-only'),
      prompt('start-job', loc('Start tracking a job', '把一件事放上来盯着'),
        skillBody('Add the job I describe and its first handoff: who has it now and since when. Ask me for the date it was promised and the money at stake if I did not say.', '把我说的事加进来，并记第一次交接：现在在谁手里、从哪天开始。没说答应哪天、涉及多少钱的话就问我。')),
    ],
  },
  {
    key: 'handoffs',
    slug: slug('handoffs'),
    name: both('Handoffs', '交接记录'),
    localizedName: loc('Handoffs', '交接记录'),
    description: 'One row each time a job lands on somebody: who, since when, what they have to do, and when it left them. A row with no finish date is where the job is now. 事情每到一个人手里记一行：谁、从哪天、要做什么、哪天交出去。没有交出日期的那一行，就是它现在停的地方。',
    readLimit: 50,
    primary: 'title',
    status: 'need',
    fields: [
      field('title', 'What they have to do', '要做什么', 'text', {}, true),
      field('job', 'Job', '事情', 'relation', relation(slug('jobs'))),
      field('department', 'Department', '部门', 'text'),
      field('person', 'In whose hands', '在谁手里', 'text'),
      field('need', 'What it needs', '需要什么', 'select', choices(
        ['decision', 'A decision', '拍板', 'danger'],
        ['work', 'Work', '干活'],
        ['information', 'Information', '给资料', 'warning'],
      )),
      field('received-on', 'Received', '收到', 'date'),
      field('finished-on', 'Passed on', '交出', 'date'),
      field('brief', 'What to know before deciding', '拍板前要知道的', 'longtext'),
      field('advice', 'Agent’s advice', 'Agent 建议', 'select', choices(
        ['approve', 'Approve', '可以批', 'positive'],
        ['ask', 'Ask first', '先问清', 'warning'],
        ['reject', 'Do not approve', '别批', 'danger'],
      )),
      field('written-by', 'Written by', '写入者', 'text'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every handoff, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'received-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'job', 'person', 'need', 'received-on', 'finished-on'] } },
      { slug: 'decisions', name: both('Decisions', '要拍板的'), description: 'Every handoff that needed a decision', type: 'table', config: { filters: [{ fieldSlug: 'need', operator: 'equals', value: 'decision' }], sorts: [{ fieldSlug: 'received-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'job', 'person', 'received-on', 'finished-on', 'advice'] } },
    ],
    agentPrompts: [
      prompt('my-decisions', loc('What is waiting for my decision?', '有哪些在等我拍板'),
        skillBody('List every open handoff that needs my decision, longest wait first: what it is, the money, the one thing to know, and your advice with the reason. I will answer yes, no or ask. Record only what I answer.', '列出所有在等我拍板的，等得最久的在前：是什么事、多少钱、最该知道的一点、你的建议和理由。我会回「行、不行、先问」。只记我回的。')),
      prompt('pass-on', loc('I have done my part; pass it on', '我这边好了，往下交'),
        skillBody('Close the handoff I name with today’s date and open the next one: who gets it, what they have to do, whether it needs a decision, work or information. If it needs a decision, write the brief and your advice.', '把我说的这一站用今天的日期关掉，再开下一站：交给谁、要做什么、需要拍板、干活还是给资料。需要拍板的，写好要点和建议。')),
    ],
  },
  {
    key: 'limits',
    slug: slug('limits'),
    name: both('Who May Decide', '放权清单'),
    localizedName: loc('Who May Decide', '放权清单'),
    description: 'The kinds of decision that keep coming back: how often they were asked in 90 days, how often the answer was yes, how long people waited, and who could decide instead. 反复来问的那几类事：90 天问了几次、批了几次、平均等几天，可以交给谁定。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Kind of decision', '哪类事', 'text', {}, true),
      field('decides-now', 'Decides now', '现在谁定', 'text'),
      field('could-decide', 'Could decide', '可以交给谁', 'text'),
      field('limit', 'Within what limit', '放到什么线', 'text'),
      field('asked', 'Asked, 90 days', '90 天问了几次', 'number'),
      field('approved', 'Approved', '批了几次', 'number'),
      field('wait-days', 'Days waited on average', '平均等几天', 'number'),
      field('status', 'Status', '状态', 'select', choices(
        ['suggested', 'Suggested', '建议放', 'warning'],
        ['handed-over', 'Handed over', '已放权', 'positive'],
        ['keep', 'Keep', '不放'],
      )),
      field('counted-on', 'Counted on', '统计日期', 'date'),
      field('reason', 'Why', '理由', 'longtext'),
    ],
    views: [
      { slug: 'all', name: both('All', '全部'), description: 'Every kind of decision, most asked first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'asked', direction: 'desc' }], visibleFieldSlugs: ['title', 'decides-now', 'could-decide', 'asked', 'approved', 'wait-days', 'status'] } },
    ],
    agentPrompts: [
      prompt('what-to-hand-over', loc('What can I stop approving myself?', '哪些事我可以不用亲自批了'),
        skillBody('From the decisions of the last 90 days, list the kinds that were nearly always approved, how many days each kept people waiting in total, who could decide and up to what limit. Suggest; I decide. Do not change anything.', '从近 90 天的拍板记录里，列出几乎每次都批的那几类，各让大家总共等了多少天，可以交给谁、放到什么线。你只建议，我来定。不要修改任何记录。'), 'read-only'),
      prompt('hand-over', loc('Hand this kind of decision over', '这类事就交给他定'),
        skillBody('Mark the kind of decision I name as handed over, with who decides and the limit in my words. From then on route those handoffs to that person.', '把我说的这类事标成已放权，写清交给谁、放到什么线，用我的原话。以后这类交接直接发给那个人。')),
    ],
  },
  {
    key: 'weeklies',
    slug: slug('weeklies'),
    name: both('Weekly Notes', '每周一页'),
    localizedName: loc('Weekly Notes', '每周一页'),
    description: 'One page a week for the owner: what got finished, what is stuck and in whose hands, and the one change that would free the most. 每周给老板的一页纸：办完了什么、卡着什么、在谁手里，改哪一处能放开最多事。',
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Week', '周', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(
        ['draft', 'Draft', '草稿', 'warning'],
        ['final', 'Final', '定稿', 'positive'],
      )),
      field('week-end', 'Week ending', '截至', 'date'),
      field('finished', 'Jobs finished', '办完几件', 'number'),
      field('stuck', 'Jobs stuck', '卡住几件', 'number'),
      field('money-stuck', 'Money stuck', '压着多少钱', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Page', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every week, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'week-end', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'week-end', 'finished', 'stuck', 'money-stuck'] } },
    ],
    agentPrompts: [
      prompt('write-week', loc('Write this week’s page', '写这周的一页纸'),
        skillBody('Write one page for the owner: jobs finished, jobs stuck with whose hands they are in and the money, what waits for the owner personally, and the one change that would free the most. Plain words, under 200 words, saved as a draft.', '给老板写一页纸：办完几件，卡着几件、在谁手里、压多少钱，哪些在等老板自己，改哪一处能放开最多事。大白话，300 字以内，存成草稿。')),
      prompt('compare', loc('Is it getting better?', '有没有好转'),
        skillBody('Compare the last four weekly pages: jobs finished, jobs stuck, money stuck, and whose hands they sat in. Do not change anything.', '对比最近四周：办完几件、卡住几件、压着多少钱、卡在谁手里。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('whats-stuck', loc('What is stuck, and in whose hands?', '现在卡着哪些事，在谁手里'),
    skillBody('Answer the owner in plain words on one screen: how many jobs are in hand and how many are stuck, the money they hold, then person by person what each is holding and for how long. Start with what waits for the owner. Do not change anything.', '用大白话在一屏内回答老板：在办几件、卡住几件、压着多少钱；然后按人列出各自手里压着什么、压了几天。先说在等老板自己的。不要修改任何记录。'), 'read-only'),
  prompt('clear-mine', loc('Let me clear what waits for me, one by one', '带我把等我的事一件件过掉'),
    skillBody('Take the open handoffs that need my decision, longest wait first. Show one at a time: what, how much, the one thing to know, your advice. Record my answer, close that handoff, open the next one for whoever acts on it, then show me the next.', '把在等我拍板的，按等得最久的先来，一次给我看一件：什么事、多少钱、最该知道的一点、你的建议。记下我的回答，关掉这一站，给接手的人开下一站，再给我看下一件。')),
  prompt('daily-sweep', loc('Update where everything is', '更新一下每件事到哪了'),
    skillBody('Read the order system, the approval chat and the shared folders since yesterday. Close handoffs that moved, open the next ones with who and what, write a brief and advice for each new decision, and list jobs you could not place.', '读昨天以来的订单系统、审批群和共享文件夹。已经往下走的关掉，开出下一站，写清谁、做什么；新的拍板事项写好要点和建议；找不到下落的列出来。')),
  prompt('hand-over-list', loc('What can I stop approving myself?', '哪些事我可以不用亲自批了'),
    skillBody('List the kinds of decision nearly always approved in 90 days, the waiting they caused, and who could decide up to what limit. Do not change anything.', '列出 90 天里几乎每次都批的几类事、造成的等待，以及可以交给谁、放到什么线。不要修改任何记录。'), 'read-only'),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Handoff Desk',
  title: loc('Handoff Desk', '卡点看板'),
  description: 'AI writes the quote in minutes and the customer still waits a week. This shows every job in hand, whose hands it is in and since when, gets each decision ready for a yes or no, and finds the approvals the owner no longer needs to give.',
  localizedDescription: loc(
    'AI writes the quote in minutes and the customer still waits a week. This shows every job in hand, whose hands it is in and since when, gets each decision ready for a yes or no, and finds the approvals the owner no longer needs to give.',
    '报价单 AI 几分钟就写好了，客户还是要等一周。这里能看到每件事现在在谁手里、压了几天；要拍板的，Agent 把要点和建议都备好，只等一句行不行；还会算出哪些事老板其实不用再亲自批。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#6b21a8' },
  asOf: '2026-12-14',
  currency: 'CNY',
  // A job is stuck once it has sat in one pair of hands longer than this many days.
  stuckAfter: { decision: 1, information: 2, work: 3 },
  // A kind of decision can be handed over when asked this often and approved this reliably.
  handOver: { asked: 20, approvedShare: 0.97 },
  folder: { name: 'Handoff Desk', slug: APP, description: 'Every job in hand, whose hands it is in and since when, and the decisions that hold the rest up. 每件事在谁手里、压了几天，哪些在等拍板。' },
  airApp: { name: 'Handoff Desk', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side sort.
  sources: [
    { key: 'jobs', base: 'jobs', limit: 50, sort: { fieldSlug: 'started-on', fieldType: 'date', direction: 'desc' } },
    { key: 'handoffs', base: 'handoffs', limit: 50, sort: { fieldSlug: 'received-on', fieldType: 'date', direction: 'desc' } },
    { key: 'limits', base: 'limits', limit: 50, sort: { fieldSlug: 'counted-on', fieldType: 'date', direction: 'desc' } },
    { key: 'weeklies', base: 'weeklies', limit: 20, sort: { fieldSlug: 'week-end', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Whose hands is it in?', '这件事现在在谁手里？'),
    detail_modes: { jobs: 'page', handoffs: 'split', limits: 'split', weeklies: 'split' },
    icons: { jobs: 'folder-kanban', handoffs: 'git-merge', limits: 'badge-check', weeklies: 'file-text' },
    no_owner: ['limits', 'weeklies'],
    money: ['value', 'money-stuck'],
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. An agent gets a decision ready; it never gives one, never pays, signs or sends. It shows where work sits today, not who is slow: no ranking, no history per person.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。Agent 只把要拍板的事备好，从不替人拍板，也不付款、不签字、不对外发送。它只显示事情今天停在哪，不评价谁慢：不排名，也不给个人记账。',
  ),
};
