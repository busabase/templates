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
  `Read the \`busa-wiki\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-wiki\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-wiki';
const slug = (key) => `${APP}-${key}`;

const SPACE = choices(
  ['company', 'Company', '公司'],
  ['engineering', 'Engineering', '研发', 'accent'],
  ['sales', 'Sales', '销售'],
  ['support', 'Support', '客服'],
  ['people', 'People', '人事'],
  ['finance', 'Finance', '财务'],
  ['operations', 'Operations', '运营'],
);

const bases = [
  {
    key: 'pages',
    slug: slug('pages'),
    name: 'Pages',
    localizedName: loc('Pages', '知识页面'),
    description: 'Every page the team relies on — SOPs, policies, how-tos, references and onboarding guides — with its owner, how often it must be reviewed, when it last was, and the page itself in Markdown.',
    localizedDescription: loc('Every page the team relies on — SOPs, policies, how-tos, references and onboarding guides — with its owner, how often it must be reviewed, when it last was, and the page itself in Markdown.', '团队依赖的每一页内容——SOP、制度、操作指南、参考资料、入职指南——写明负责人、多久必须复核一次、上次复核是什么时候，正文用 Markdown。'),
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Page', '页面', 'text', {}, true),
      field('space', 'Space', '空间', 'select', SPACE),
      field('kind', 'Kind', '类型', 'select', choices(
        ['sop', 'SOP', 'SOP', 'accent'],
        ['policy', 'Policy', '制度', 'warning'],
        ['how-to', 'How-to', '操作指南'],
        ['reference', 'Reference', '参考资料'],
        ['onboarding', 'Onboarding', '入职指南', 'positive'],
      )),
      field('owner', 'Owner', '负责人', 'text'),
      field('status', 'Status', '状态', 'select', choices(
        ['draft', 'Draft', '草稿', 'warning'],
        ['published', 'Published', '已发布', 'positive'],
        ['archived', 'Archived', '已归档'],
      )),
      field('review-every-days', 'Review every (days)', '复核周期（天）', 'number'),
      field('last-reviewed', 'Last reviewed', '上次复核', 'date'),
      field('reviewed-by', 'Reviewed by', '复核人', 'text'),
      field('last-edited', 'Last edited', '上次编辑', 'date'),
      field('summary', 'In one line', '一句话摘要', 'text'),
      field('body', 'Page', '正文', 'markdown'),
    ],
    views: [
      { slug: 'published', name: 'Published', description: 'Every published page, oldest review first', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'published' }], sorts: [{ fieldSlug: 'last-reviewed', direction: 'asc' }], visibleFieldSlugs: ['title', 'space', 'kind', 'owner', 'last-reviewed', 'review-every-days'] } },
      { slug: 'drafts', name: 'Drafts', description: 'Pages not published yet', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'draft' }], sorts: [{ fieldSlug: 'last-edited', direction: 'desc' }], visibleFieldSlugs: ['title', 'space', 'owner', 'last-edited'] } },
    ],
    agentPrompts: [
      prompt('check-page', loc('Check this page against what the team says now', '对照团队最新说法检查这一页'),
        skillBody('For the page I name, compare what it says with recent announcements, the questions it was used to answer and its open update requests. List every line that may be out of date with the evidence. Do not edit the page; propose an update request for each finding.', '针对我说的页面，把它的内容和最近的公告、它回答过的问题、未处理的更新请求对照，列出可能过时的每一行并附依据。不要修改页面；每条发现提一条更新请求。'), 'read-only'),
      prompt('mark-reviewed', loc('Record that I reviewed this page', '记下我复核过这一页'),
        skillBody('Set `last-reviewed` to today and `reviewed-by` to me for the page I name. If I tell you what changed, say which update requests that closes.', '把我说的页面的 `last-reviewed` 设为今天、`reviewed-by` 设为我。如果我说了改了什么，指出这关闭了哪些更新请求。')),
    ],
  },
  {
    key: 'questions',
    slug: slug('questions'),
    name: 'Questions',
    localizedName: loc('Questions', '提问记录'),
    description: 'Every question someone asked the answer agent: the page it answered from, and whether it answered, partly answered or could not answer.',
    localizedDescription: loc('Every question someone asked the answer agent: the page it answered from, and whether it answered, partly answered or could not answer.', '每个问过答疑 Agent 的问题：用哪一页回答的，以及是答上了、只答了一部分，还是答不上。'),
    readLimit: 50,
    primary: 'title',
    status: 'outcome',
    fields: [
      field('title', 'Question', '问题', 'text', {}, true),
      field('page', 'Answered from', '回答依据', 'relation', relation(slug('pages'))),
      field('outcome', 'Outcome', '结果', 'select', choices(
        ['answered', 'Answered', '答上了', 'positive'],
        ['partly', 'Partly answered', '答了一部分', 'warning'],
        ['unanswered', 'Not answered', '答不上', 'danger'],
      )),
      field('asked-on', 'Asked', '提问日期', 'date'),
      field('team', 'Asked by team', '提问团队', 'select', SPACE),
      field('channel', 'Channel', '渠道', 'text'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('notes', 'Notes', '备注', 'longtext'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every question, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'asked-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'page', 'outcome', 'asked-on', 'team'] } },
      { slug: 'unanswered', name: 'Not answered', description: 'Questions no page could answer', type: 'table', config: { filters: [{ fieldSlug: 'outcome', operator: 'equals', value: 'unanswered' }], sorts: [{ fieldSlug: 'asked-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'asked-on', 'team', 'notes'] } },
    ],
    agentPrompts: [
      prompt('answer', loc('Answer a question from the wiki', '用知识库回答一个问题'),
        skillBody('Answer my question only from published pages, cite the page, and record one question row with the outcome. If no page answers it, say so plainly and record it as not answered — never answer from memory.', '只用已发布的页面回答我的问题，注明出处页面，并记一条提问记录写明结果。如果没有页面能回答，直接说答不上并记为答不上——不要凭记忆回答。')),
      prompt('gaps', loc('What do people ask that no page answers?', '大家问了哪些知识库答不上的问题'),
        skillBody('Group the questions not answered or partly answered in the last 30 days by topic, most asked first, and say which page should hold each answer and who should write it. Do not change anything.', '把近 30 天答不上或只答了一部分的问题按主题归类，问得最多的在前，并说明每类答案应该放在哪一页、由谁来写。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'requests',
    slug: slug('requests'),
    name: 'Update Requests',
    localizedName: loc('Update Requests', '更新请求'),
    description: 'Every time a page looks wrong, out of date or missing: the evidence, the change an agent drafted, and whether the page owner applied it.',
    localizedDescription: loc('Every time a page looks wrong, out of date or missing: the evidence, the change an agent drafted, and whether the page owner applied it.', '每次发现页面有错、过时或缺失时记一行：依据、Agent 起草的修改，以及页面负责人有没有采纳。'),
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Request', '请求', 'text', {}, true),
      field('page', 'Page', '页面', 'relation', relation(slug('pages'))),
      field('kind', 'Kind', '类型', 'select', choices(
        ['wrong', 'Wrong', '内容有错', 'danger'],
        ['outdated', 'Out of date', '已过时', 'warning'],
        ['missing', 'Missing page', '缺少页面', 'accent'],
      )),
      field('status', 'Status', '状态', 'select', choices(
        ['open', 'Open', '待处理', 'warning'],
        ['drafted', 'Change drafted', '已起草', 'accent'],
        ['applied', 'Applied', '已采纳', 'positive'],
        ['declined', 'Declined', '已拒绝'],
      )),
      field('raised-on', 'Raised', '提出日期', 'date'),
      field('raised-by', 'Raised by', '提出者', 'text'),
      field('evidence', 'Evidence', '依据', 'longtext'),
      field('proposed-change', 'Proposed change', '建议修改', 'longtext'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every request, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'raised-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'page', 'kind', 'status', 'raised-on'] } },
    ],
    agentPrompts: [
      prompt('raise', loc('Raise an update request', '提一条更新请求'),
        skillBody('Record what I describe as one update request on the page I name (or as a missing page): the kind, today’s date, the evidence with where it came from, and a drafted change in Markdown. Never edit the page itself; its owner applies the change.', '把我描述的情况记成一条更新请求，挂在我说的页面上（或记为缺少页面）：类型、今天的日期、依据及来源，以及用 Markdown 起草的修改。不要直接改页面；由页面负责人采纳。')),
      prompt('chase', loc('Which update requests are waiting on an owner?', '哪些更新请求在等负责人处理'),
        skillBody('List open and drafted requests by how long they have waited, with the page owner. Requests that say a page is wrong come first. Do not change anything.', '按等待时长列出待处理和已起草的请求，附页面负责人。说页面有错的排在最前面。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: 'Wiki Reviews',
    localizedName: loc('Wiki Reviews', '知识库周报'),
    description: 'The weekly wiki review an agent writes from the records above: pages wrong or stale, pages without an owner, questions nobody could answer, requests waiting.',
    localizedDescription: loc('The weekly wiki review an agent writes from the records above: pages wrong or stale, pages without an owner, questions nobody could answer, requests waiting.', 'Agent 每周根据以上记录写的知识库周报：有错或过期的页面、没有负责人的页面、答不上的问题、在等处理的请求。'),
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Review', '周报', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(
        ['draft', 'Draft', '草稿', 'warning'],
        ['final', 'Final', '定稿', 'positive'],
      )),
      field('period-start', 'From', '开始', 'date'),
      field('period-end', 'To', '结束', 'date'),
      field('headline', 'Headline', '一句话结论', 'text'),
      field('published-count', 'Published pages', '已发布页面', 'number'),
      field('stale-count', 'Stale pages', '过期页面', 'number'),
      field('answer-rate', 'Answered, 30 days (%)', '近 30 天答上率（%）', 'number'),
      field('open-request-count', 'Open requests', '未处理请求', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Review', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every wiki review, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'period-end', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'period-end', 'answer-rate', 'headline'] } },
    ],
    agentPrompts: [
      prompt('write-review', loc('Write this week’s wiki review', '写本周的知识库周报'),
        skillBody('Write the review for last Monday to Sunday from the pages, questions and update requests: a one-line headline, pages reported wrong, pages without an owner, stale pages with their owners, the answer rate over 30 days and the unanswered topics, requests waiting more than 7 days, and what changed since last week. Save it as a draft.', '根据页面、提问记录和更新请求写上周一到周日的周报：一句话结论、被报有错的页面、没有负责人的页面、过期页面及负责人、近 30 天答上率及答不上的主题、等待超过 7 天的请求、与上周相比的变化。保存为草稿。')),
      prompt('compare-weeks', loc('What changed since last week?', '和上周比有什么变化'),
        skillBody('Compare the two latest reviews and the questions and requests between them. Do not change anything.', '对比最近两份周报及期间的提问和请求。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('ask-health', loc('Which pages can we not trust right now?', '现在哪些页面不能信'),
    skillBody('Answer as the head of operations: pages reported wrong, pages without an owner, stale pages most asked about first, requests waiting more than 7 days, and the answer rate over 30 days with the topics nobody could answer. Each with its owner. Keep it to one screen. Do not change anything.', '以运营负责人的口吻回答：被报有错的页面、没有负责人的页面、过期页面（被问得最多的在前）、等待超过 7 天的请求，以及近 30 天答上率和答不上的主题。每条附负责人。控制在一屏以内。不要修改任何记录。'), 'read-only'),
  prompt('daily-sweep', loc('Run today’s wiki sweep', '跑今天的知识库巡检'),
    skillBody('Read today’s announcements in the team channels and the questions asked since the last sweep. For anything that contradicts a page, raise an update request with the evidence and a drafted change; for a question asked twice with no page, raise a missing-page request. Never edit a page yourself.', '读取今天各团队频道的公告和上次巡检以来的提问。凡是和页面矛盾的，提一条更新请求并附依据和起草的修改；同一个问题被问了两次以上却没有页面的，提一条缺少页面的请求。不要自己修改任何页面。')),
  prompt('write-review', loc('Write this week’s wiki review', '写本周的知识库周报'),
    skillBody('Write the review for last Monday to Sunday: headline, pages wrong, pages without an owner, stale pages, the answer rate and unanswered topics, waiting requests, and what changed. Save it as a draft.', '写上周一到周日的周报：一句话结论、有错的页面、没有负责人的页面、过期页面、答上率和答不上的主题、在等的请求、变化。保存为草稿。')),
  prompt('new-hire-path', loc('What should a new hire on this team read first?', '这个团队的新人应该先读什么'),
    skillBody('For the team I name, list the onboarding pages and the five most-asked pages, in reading order, skipping anything stale or wrong and saying so. Do not change anything.', '针对我说的团队，按阅读顺序列出入职指南和被问得最多的五页，跳过过期或有错的页面并说明。不要修改任何记录。'), 'read-only'),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Team Wiki',
  title: loc('Team Wiki', '团队知识库'),
  description: 'The SOPs, policies and how-tos a team runs on, each with an owner and a review date. An agent answers questions from them, notices when a page has gone wrong or is missing, and drafts the fix for the owner.',
  localizedDescription: loc(
    'The SOPs, policies and how-tos a team runs on, each with an owner and a review date. An agent answers questions from them, notices when a page has gone wrong or is missing, and drafts the fix for the owner.',
    '团队赖以运转的 SOP、制度和操作指南，每一页都有负责人和复核日期。Agent 用它们回答问题，发现页面出错或缺失时起草修改，交给负责人采纳。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#2563eb' },
  asOf: '2026-11-30',
  // A page with no review period set is reviewed this often.
  defaultReviewDays: 180,
  // An open update request waiting longer than this needs its owner.
  requestWaitDays: 7,
  // Questions and answer rate cover this many days.
  questionWindowDays: 30,
  folder: { name: 'Team Wiki', slug: APP, description: 'The team’s SOPs, policies, how-tos and onboarding pages, each with an owner and a review date, the questions an agent answered from them, and the update requests that keep them true.' },
  airApp: { name: 'Team Wiki', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side
  // sort, so a wiki with years of questions still opens on the current rows.
  sources: [
    { key: 'pages', base: 'pages', limit: 50, sort: { fieldSlug: 'last-reviewed', fieldType: 'date', direction: 'asc' } },
    { key: 'questions', base: 'questions', limit: 50, sort: { fieldSlug: 'asked-on', fieldType: 'date', direction: 'desc' } },
    { key: 'requests', base: 'requests', limit: 50, sort: { fieldSlug: 'raised-on', fieldType: 'date', direction: 'desc' } },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'period-end', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Every page has an owner and a review date', '每一页都有负责人和复核日期'),
    detail_modes: { pages: 'page', questions: 'drawer', requests: 'split', reviews: 'split' },
    recentDays: 7,
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. Page owners write and change every page; an agent answers from published pages, records questions, and drafts changes for the owner to apply.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。每一页都由负责人撰写和修改；Agent 只用已发布的页面回答问题、记录提问，并起草修改交给负责人采纳。',
  ),
};
