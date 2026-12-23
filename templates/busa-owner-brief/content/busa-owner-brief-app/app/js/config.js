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
  `Read the \`busa-owner-brief\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-owner-brief\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-owner-brief';
const slug = (key) => `${APP}-${key}`;
const YES_NO = choices(['yes', 'Yes', '是', 'accent'], ['no', 'No', '否']);

const bases = [
  {
    key: 'numbers',
    slug: slug('numbers'),
    name: both('Numbers', '各部门的数'),
    localizedName: loc('Numbers', '各部门的数'),
    description: 'One row per number a department reports, with one meaning everybody uses: who reports it, the latest value, the value to compare with and the line it should not cross. 每个部门要报的数，一个数一行，口径只有一种：谁报、最新是多少、跟什么比、警戒线在哪。',
    readLimit: 50,
    primary: 'name',
    status: 'unit',
    fields: [
      field('name', 'Number', '指标', 'text', {}, true),
      field('department', 'Reported by', '哪个部门报', 'text'),
      field('meaning', 'What it counts', '口径', 'text'),
      field('unit', 'Unit', '单位', 'select', choices(['money', 'Money', '金额'], ['count', 'Count', '数量'])),
      field('counted-in', 'Counted in', '量词', 'text'),
      field('value', 'Latest', '最新', 'number'),
      field('compare', 'Compared with', '跟它比', 'number'),
      field('compare-what', 'What that is', '比的是什么', 'text'),
      field('better', 'Better when', '怎样算好', 'select', choices(['higher', 'Higher', '越高越好'], ['lower', 'Lower', '越低越好'], ['neither', 'Just right', '不看高低'])),
      field('alarm', 'Alarm line', '警戒线', 'number'),
      field('reported-on', 'Reported on', '哪天报的', 'date'),
      field('every-day', 'On the owner’s front page', '老板每天必看', 'select', YES_NO),
      field('note', 'Note', '说明', 'longtext'),
    ],
    views: [
      { slug: 'all', name: both('All', '全部'), description: 'Every number, latest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'reported-on', direction: 'desc' }], visibleFieldSlugs: ['name', 'department', 'value', 'compare', 'alarm', 'reported-on'] } },
      { slug: 'front', name: both('Front page', '每天必看'), description: 'The numbers the owner sees first', type: 'table', config: { filters: [{ fieldSlug: 'every-day', operator: 'equals', value: 'yes' }], sorts: [], visibleFieldSlugs: ['name', 'department', 'value', 'compare', 'alarm'] } },
    ],
    agentPrompts: [
      prompt('report-mine', loc('Report my department’s numbers', '报我们部门今天的数'),
        skillBody('For the department I name, read today’s numbers from its own system exactly as `meaning` defines them, write one daily report per number with the source, and update the latest value and date. If a number cannot be read, say so and leave yesterday’s date on it.', '针对我说的部门，严格按「口径」从自己的系统里读今天的数，每个数写一条每日报数并注明来源，然后更新最新值和日期。读不到的就说读不到，日期留在昨天。')),
      prompt('define', loc('Add a number, and settle what it counts', '加一个指标，把口径说死'),
        skillBody('Add the number I describe. Before writing, ask which department reports it and settle in one sentence what it counts and what it leaves out, so nobody can read it two ways.', '加上我说的指标。写之前先问清哪个部门报，用一句话把口径说死：算什么、不算什么，不能有第二种理解。')),
    ],
  },
  {
    key: 'reports',
    slug: slug('reports'),
    name: both('Daily Reports', '每日报数'),
    localizedName: loc('Daily Reports', '每日报数'),
    description: 'One row each time a department’s agent reports a number, with the source. 部门的 Agent 每报一个数记一行，注明从哪来。',
    readLimit: 50,
    primary: 'title',
    status: 'writer',
    fields: [
      field('title', 'Report', '报数', 'text', {}, true),
      field('number', 'Number', '指标', 'relation', relation(slug('numbers'))),
      field('reported-on', 'Date', '日期', 'date'),
      field('value', 'Value', '数值', 'number'),
      field('written-by', 'Reported by', '谁报的', 'text'),
      field('writer', 'Written by', '写入方', 'select', choices(['agent', 'Agent', 'Agent', 'accent'], ['person', 'Person', '人'])),
      field('source', 'From', '从哪来', 'text'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every report, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'reported-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'number', 'value', 'reported-on', 'written-by', 'source'] } },
    ],
    agentPrompts: [
      prompt('missing', loc('Who has not reported today?', '今天谁还没报'),
        skillBody('List the numbers whose latest report is older than today, by department, with the last day each was reported. Do not change anything.', '列出今天还没报的数，按部门归类，附上次报的日期。不要修改任何记录。'), 'read-only'),
      prompt('trend', loc('Show me how a number has moved', '看一个数最近的走势'),
        skillBody('For the number I name, give the last seven reports in one line and say in one sentence what changed and when. Do not change anything.', '针对我说的指标，一行列出最近七次，用一句话说清什么时候变的、变了多少。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'conflicts',
    slug: slug('conflicts'),
    name: both('Conflicts', '对不上的'),
    localizedName: loc('Conflicts', '对不上的'),
    description: 'Where two departments’ numbers or plans do not fit together: what each one says, the gap, the money in it, what the agent found, and the one question for whoever settles it. 两个部门的数或计划凑不到一起的地方：各自怎么说、差多少、涉及多少钱、Agent 查到了什么、该问谁一句什么。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Conflict', '对不上的事', 'text', {}, true),
      field('kind', 'Kind', '类型', 'select', choices(['numbers', 'Two numbers differ', '两边数字不一样', 'warning'], ['plans', 'Two plans collide', '两边计划撞车', 'danger'])),
      field('status', 'Status', '状态', 'select', choices(['open', 'Open', '没说清', 'danger'], ['explained', 'Explained', '说清了', 'accent'], ['settled', 'Settled', '解决了', 'positive'])),
      field('left', 'One side', '这边', 'relation', relation(slug('numbers'))),
      field('left-says', 'One side says', '这边说', 'text'),
      field('right', 'The other side', '那边', 'relation', relation(slug('numbers'))),
      field('right-says', 'The other side says', '那边说', 'text'),
      field('money', 'Money in it', '涉及金额', 'number'),
      field('found-on', 'Found', '发现日期', 'date'),
      field('settle-by', 'Settle by', '最晚哪天说清', 'date'),
      field('who', 'Who settles it', '找谁说清', 'text'),
      field('question', 'The question for the owner', '要老板定的一句话', 'text'),
      field('why', 'What the agent found', 'Agent 查到的', 'longtext'),
    ],
    views: [
      { slug: 'open', name: both('Open', '没说清的'), description: 'Conflicts nobody has settled', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'open' }], sorts: [{ fieldSlug: 'settle-by', direction: 'asc' }], visibleFieldSlugs: ['title', 'left-says', 'right-says', 'money', 'who', 'settle-by'] } },
    ],
    agentPrompts: [
      prompt('dig', loc('Find out why these do not match', '查清楚为什么对不上'),
        skillBody('For the conflict I name, go through both sides’ records line by line until every unit of the gap has a reason. Write what you found in two sentences, who can settle it, and one question for the owner only if the owner is the one who has to choose.', '针对我说的这一处，把两边的明细一行行对，直到差的每一笔都有原因。用两句话写清查到了什么、谁能说清；只有必须由老板选的，才写一句要老板定的话。')),
      prompt('settle', loc('This one is settled', '这个说清了'),
        skillBody('Mark the conflict I name as settled with my words as the reason. If a number was defined two ways, correct its `meaning` so it cannot come back.', '把我说的这一处标成解决了，用我的原话写原因。如果是口径有两种理解，把「口径」改成一种，免得再来。')),
    ],
  },
  {
    key: 'briefs',
    slug: slug('briefs'),
    name: both('Morning Briefs', '晨报'),
    localizedName: loc('Morning Briefs', '晨报'),
    description: 'One page every morning: how yesterday went, what does not match, and what only the owner can decide. 每天早上一页：昨天怎么样，哪里对不上，哪几件只有老板能定。',
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Brief', '晨报', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(['draft', 'Draft', '草稿', 'warning'], ['sent', 'Ready', '已出', 'positive'])),
      field('day', 'Day', '日期', 'date'),
      field('open-conflicts', 'Conflicts open', '几处对不上', 'number'),
      field('money', 'Money in them', '涉及金额', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Page', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every brief, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'day', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'day', 'open-conflicts', 'money'] } },
    ],
    agentPrompts: [
      prompt('write-brief', loc('Write this morning’s brief', '写今天的晨报'),
        skillBody('Write one page under 200 words: yesterday’s front-page numbers in one sentence, then what does not match, largest money first, then the questions only the owner can answer. No praise, no background, no charts.', '写一页，300 字以内：一句话说昨天那几个必看的数；然后是对不上的，钱多的在前；最后是只有老板能定的几句话。不夸、不铺垫、不放图。')),
      prompt('ask-more', loc('Tell me more about one line', '这一句展开说说'),
        skillBody('Take the line of the brief I point at and show where it comes from: the two departments’ numbers, their sources and what was found. Do not change anything.', '把我指的那一句展开，说清来自哪里：两个部门的数、各自的来源、查到了什么。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('morning', loc('What do I need to know this morning?', '今天早上我该知道什么'),
    skillBody('Answer the owner in under a minute of reading: yesterday’s front-page numbers, what does not match between departments and the money in it, then the questions only the owner can answer, one line each. Do not change anything.', '一分钟能看完地回答老板：昨天那几个必看的数；各部门哪里对不上、涉及多少钱；然后是只有老板能定的，一件一行。不要修改任何记录。'), 'read-only'),
  prompt('morning-run', loc('Run the morning round', '跑一遍早上的流程'),
    skillBody('Have every department’s numbers reported, compare the pairs that should agree and the plans that depend on each other, open a conflict for each gap with what you found, then write this morning’s brief. Say who did not report.', '让每个部门把数报上来；把该一致的数两两对一遍，把互相依赖的计划对一遍；每个缺口开一条，写清查到了什么；然后写今天的晨报。谁没报要点出来。')),
  prompt('ask-anything', loc('Ask about any number', '随便问一个数'),
    skillBody('Answer the question I ask from the numbers and daily reports here, say which department reported it, when, and what it counts. If it is not here, say so; do not work it out from memory.', '用这里的指标和每日报数回答我的问题，说明是哪个部门、哪天报的、口径是什么。这里没有就直说没有，不要凭印象算。'), 'read-only'),
  prompt('who-agrees', loc('Which departments keep disagreeing?', '哪两个部门老是对不上'),
    skillBody('Go through the conflicts of the last 90 days, count them by pair of departments and by cause, and suggest the one definition or handover to fix first. Do not change anything.', '翻近 90 天对不上的记录，按部门两两、按原因数一遍，建议先改哪一个口径或哪一处交接。不要修改任何记录。'), 'read-only'),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Owner’s Brief',
  title: loc('Owner’s Brief', '老板晨报'),
  description: 'Sales says twelve orders, Finance says eight deposits. Where are the other four? Every department’s agent puts its numbers in one place each morning, and the owner sees only what does not match and what needs a decision.',
  localizedDescription: loc(
    'Sales says twelve orders, Finance says eight deposits. Where are the other four? Every department’s agent puts its numbers in one place each morning, and the owner sees only what does not match and what needs a decision.',
    '销售说签了 12 单，财务说只收到 8 单订金，剩下 4 单去哪了？每天早上各部门的 Agent 把数放到同一个地方，老板只看两样：哪里对不上，哪件要您定。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#1e40af' },
  asOf: '2026-12-14',
  currency: 'CNY',
  // A front-page number that moved the wrong way by this share is worth a look.
  bigMove: 0.1,
  folder: { name: 'Owner’s Brief', slug: APP, description: 'Every department’s numbers in one place, what does not match between them, and what only the owner can decide. 各部门的数放一起，只看对不上的和要老板定的。' },
  airApp: { name: 'Owner’s Brief', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side sort.
  sources: [
    { key: 'numbers', base: 'numbers', limit: 50, sort: { fieldSlug: 'reported-on', fieldType: 'date', direction: 'desc' } },
    { key: 'reports', base: 'reports', limit: 50, sort: { fieldSlug: 'reported-on', fieldType: 'date', direction: 'desc' } },
    { key: 'conflicts', base: 'conflicts', limit: 50, sort: { fieldSlug: 'found-on', fieldType: 'date', direction: 'desc' } },
    { key: 'briefs', base: 'briefs', limit: 20, sort: { fieldSlug: 'day', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Only what does not match, and what needs you', '只看对不上的，和要您定的'),
    detail_modes: { numbers: 'split', reports: 'split', conflicts: 'page', briefs: 'split' },
    icons: { numbers: 'folder-kanban', reports: 'git-merge', conflicts: 'badge-check', briefs: 'file-text' },
    no_owner: ['briefs'],
    money: ['money'],
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. An agent reports, compares and asks. It never corrects another department’s number, never picks the side that is right, and never acts on a decision that has not been made.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。Agent 只报数、对数、提问；不替别的部门改数，不判谁对谁错，没拍板的事不动手。',
  ),
};
