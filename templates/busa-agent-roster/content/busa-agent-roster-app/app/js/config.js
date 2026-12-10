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
  `Read the \`busa-agent-roster\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-agent-roster\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-agent-roster';
const slug = (key) => `${APP}-${key}`;

// How far an agent can reach. The review window is shorter for an agent that
// acts outside the company (model.js#reviewWindow).
const ACCESS = choices(
  ['read-only', 'Read only', '只读', 'neutral'],
  ['drafts', 'Drafts for review', '只起草', 'accent'],
  ['writes-internal', 'Writes internal systems', '写内部系统', 'warning'],
  ['acts-external', 'Acts outside the company', '对外操作', 'danger'],
);
const STATUS = choices(
  ['trial', 'Trial', '试运行', 'accent'],
  ['active', 'Active', '运行中', 'positive'],
  ['paused', 'Paused', '已暂停', 'warning'],
  ['retired', 'Retired', '已下线', 'neutral'],
);

const bases = [
  {
    key: 'agents',
    slug: slug('agents'),
    name: 'Agents',
    localizedName: loc('Agents', 'Agent 名册'),
    description: 'Every AI agent the company runs, on any platform: its job, the person who owns it, how far its access reaches, its monthly budget and spend, its success rate over the last seven days, and when a person last reviewed it.',
    localizedDescription: loc('Every AI agent the company runs, on any platform: its job, the person who owns it, how far its access reaches, its monthly budget and spend, its success rate over the last seven days, and when a person last reviewed it.', '公司在任何平台上运行的每一个 AI Agent：做什么、谁负责、权限能伸到哪里、月预算和本月花费、近 7 天成功率，以及上次有人审查它是什么时候。'),
    readLimit: 50,
    primary: 'name',
    status: 'status',
    fields: [
      field('name', 'Agent', 'Agent', 'text', {}, true),
      field('team', 'Team', '团队', 'select', choices(
        ['support', 'Support', '客服'],
        ['sales', 'Sales', '销售'],
        ['engineering', 'Engineering', '研发', 'accent'],
        ['finance', 'Finance', '财务'],
        ['marketing', 'Marketing', '市场'],
        ['operations', 'Operations', '运营'],
      )),
      field('owner', 'Owner', '负责人', 'text'),
      field('job', 'Job', '职责', 'text'),
      field('platform', 'Platform', '平台', 'text'),
      field('model', 'Model', '模型', 'text'),
      field('access-level', 'Access', '权限级别', 'select', ACCESS),
      field('access-scopes', 'Access in detail', '具体权限', 'text'),
      field('status', 'Status', '状态', 'select', STATUS),
      field('monthly-budget', 'Monthly budget ($)', '月预算（美元）', 'number'),
      field('spend-mtd', 'Spend this month ($)', '本月花费（美元）', 'number'),
      field('spend-as-of', 'Spend counted through', '花费截至', 'date'),
      field('runs-7d', 'Runs, last 7 days', '近 7 天运行次数', 'number'),
      field('success-rate', 'Success rate, last 7 days (%)', '近 7 天成功率（%）', 'number'),
      field('open-incidents', 'Open incidents', '未关闭的事故', 'number'),
      field('last-run', 'Last run', '最近运行', 'date'),
      field('last-review', 'Last reviewed', '最近审查', 'date'),
      field('reviewer', 'Reviewed by', '审查人', 'text'),
      field('summary', 'Latest word', '最新情况', 'longtext'),
    ],
    views: [
      { slug: 'roster', name: 'Roster', description: 'Every agent, with owner, access and status', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'last-review', direction: 'asc' }], visibleFieldSlugs: ['name', 'team', 'owner', 'access-level', 'status', 'spend-mtd', 'success-rate', 'last-review'] } },
      { slug: 'external', name: 'Acts outside the company', description: 'Agents that can send, pay or change something outside', type: 'table', config: { filters: [{ fieldSlug: 'access-level', operator: 'equals', value: 'acts-external' }], sorts: [], visibleFieldSlugs: ['name', 'owner', 'access-scopes', 'status', 'last-review'] } },
    ],
    agentPrompts: [
      prompt('review-agent', loc('Review this agent', '审查这个 Agent'),
        skillBody('For the agent I name, give a one-screen review: its job, owner, access in detail, spend against budget and its pace for the month, runs and success rate, open incidents, every change in the last 60 days and who approved it, and whether its access is wider than its job needs. End with keep, narrow access, pause or retire, and why. Do not change anything.', '针对我说的 Agent，给一屏审查：职责、负责人、具体权限、花费对比预算及本月节奏、运行次数和成功率、未关闭的事故、近 60 天的每次变更及审批人，以及权限是否超出职责所需。最后给出保留、收窄权限、暂停或下线的建议和理由。不要修改任何记录。'), 'read-only'),
      prompt('mark-reviewed', loc('Record that I reviewed this agent', '记下我审查过这个 Agent'),
        skillBody('Set `last-review` to today and `reviewer` to me for the agent I name, and rewrite `summary` in one sentence from what I tell you.', '把我说的 Agent 的 `last-review` 设为今天、`reviewer` 设为我，并根据我说的内容用一句话重写 `summary`。')),
    ],
  },
  {
    key: 'incidents',
    slug: slug('incidents'),
    name: 'Incidents',
    localizedName: loc('Incidents', '事故'),
    description: 'Every time an agent did something wrong or failed in a way a person had to notice: how bad it was, what happened, and the fix.',
    localizedDescription: loc('Every time an agent did something wrong or failed in a way a person had to notice: how bad it was, what happened, and the fix.', 'Agent 每一次做错事、或失败到需要人来处理时记一行：严重程度、发生了什么、怎么修。'),
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Incident', '事故', 'text', {}, true),
      field('agent', 'Agent', 'Agent', 'relation', relation(slug('agents'))),
      field('severity', 'Severity', '严重程度', 'select', choices(
        ['high', 'High', '高', 'danger'],
        ['medium', 'Medium', '中', 'warning'],
        ['low', 'Low', '低', 'neutral'],
      )),
      field('status', 'Status', '状态', 'select', choices(
        ['open', 'Open', '待处理', 'danger'],
        ['investigating', 'Investigating', '排查中', 'warning'],
        ['resolved', 'Resolved', '已解决', 'positive'],
      )),
      field('opened-on', 'Opened', '发现日期', 'date'),
      field('resolved-on', 'Resolved', '解决日期', 'date'),
      field('found-by', 'Found by', '发现者', 'text'),
      field('what-happened', 'What happened', '发生了什么', 'longtext'),
      field('fix', 'Fix', '修复', 'longtext'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every incident, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'opened-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'agent', 'severity', 'status', 'opened-on'] } },
      { slug: 'open', name: 'Open', description: 'Incidents nobody has started on', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'open' }], sorts: [{ fieldSlug: 'opened-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'agent', 'severity', 'opened-on', 'found-by'] } },
    ],
    agentPrompts: [
      prompt('log-incident', loc('Log an incident with an agent', '记一次 Agent 事故'),
        skillBody('Record what I tell you as one incident on the agent I name: severity, today’s date, who found it and what happened in my words. Update the agent’s `open-incidents`. If the severity is high and the agent acts outside the company, propose pausing it — a person decides.', '把我说的情况记成某个 Agent 的一条事故：严重程度、今天的日期、发现者、发生了什么用我的原话。更新这个 Agent 的 `open-incidents`。如果严重程度为高且这个 Agent 有对外操作权限，建议暂停它——由人来决定。')),
      prompt('incident-pattern', loc('Which agents keep failing the same way?', '哪些 Agent 反复出同样的问题'),
        skillBody('Group the incidents of the last 90 days by agent and by cause, and name any agent with two or more incidents of the same kind, with what would stop it. Do not change anything.', '把近 90 天的事故按 Agent 和原因分组，列出同类事故两次及以上的 Agent，并说明怎样能杜绝。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'changes',
    slug: slug('changes'),
    name: 'Change Log',
    localizedName: loc('Change Log', '变更记录'),
    description: 'Every change to an agent’s prompt, model, tools, access, budget or status: before and after, who made it, and who approved it.',
    localizedDescription: loc('Every change to an agent’s prompt, model, tools, access, budget or status: before and after, who made it, and who approved it.', '每一次修改 Agent 的提示词、模型、工具、权限、预算或状态：改前改后、谁改的、谁批准的。'),
    readLimit: 50,
    primary: 'title',
    status: 'kind',
    fields: [
      field('title', 'Change', '变更', 'text', {}, true),
      field('agent', 'Agent', 'Agent', 'relation', relation(slug('agents'))),
      field('kind', 'Kind', '类型', 'select', choices(
        ['prompt', 'Prompt', '提示词', 'neutral'],
        ['model', 'Model', '模型', 'accent'],
        ['tool', 'Tool', '工具', 'neutral'],
        ['access', 'Access', '权限', 'danger'],
        ['budget', 'Budget', '预算', 'warning'],
        ['status', 'Status', '状态', 'neutral'],
      )),
      field('changed-on', 'Date', '日期', 'date'),
      field('changed-by', 'Changed by', '修改人', 'text'),
      field('approved-by', 'Approved by', '批准人', 'text'),
      field('before', 'Before', '改前', 'text'),
      field('after', 'After', '改后', 'text'),
      field('reason', 'Why', '原因', 'longtext'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every change, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'changed-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'agent', 'kind', 'changed-on', 'changed-by', 'approved-by'] } },
      { slug: 'access', name: 'Access changes', description: 'Every change to how far an agent can reach', type: 'table', config: { filters: [{ fieldSlug: 'kind', operator: 'equals', value: 'access' }], sorts: [{ fieldSlug: 'changed-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'agent', 'before', 'after', 'approved-by'] } },
    ],
    agentPrompts: [
      prompt('log-change', loc('Log a change to an agent', '记一次 Agent 变更'),
        skillBody('Record the change I describe on the agent I name: the kind, today’s date, who made it, who approved it, before and after, and why. Then update the agent’s matching field. If nobody approved an access or budget change, say so plainly.', '把我描述的变更记到某个 Agent 上：类型、今天的日期、修改人、批准人、改前改后、原因。然后更新这个 Agent 对应的字段。如果权限或预算变更没有人批准，要明确指出。')),
      prompt('unapproved', loc('Which changes went in without an approval?', '哪些变更没有经过批准'),
        skillBody('List every change with no approver, newest first, with the agent, what changed and who made it. Do not change anything.', '列出所有没有批准人的变更，新的在前，附 Agent、改了什么、谁改的。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: 'Ops Reviews',
    localizedName: loc('Ops Reviews', 'Agent 运营周报'),
    description: 'The weekly agent-operations review an agent writes from the records above: spend against budget, failing agents, open incidents, reviews due, unapproved changes.',
    localizedDescription: loc('The weekly agent-operations review an agent writes from the records above: spend against budget, failing agents, open incidents, reviews due, unapproved changes.', 'Agent 每周根据以上记录写的运营周报：花费对比预算、失败率高的 Agent、未关闭的事故、待审查的 Agent、未经批准的变更。'),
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
      field('spend-mtd-total', 'Spend this month ($)', '本月花费（美元）', 'number'),
      field('budget-total', 'Monthly budget ($)', '月预算（美元）', 'number'),
      field('live-count', 'Agents running', '运行中的 Agent', 'number'),
      field('failing-count', 'Failing', '失败率高', 'number'),
      field('over-pace-count', 'Over budget pace', '超预算节奏', 'number'),
      field('review-due-count', 'Reviews due', '待审查', 'number'),
      field('open-incident-count', 'Open incidents', '未关闭事故', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Review', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every ops review, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'period-end', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'period-end', 'spend-mtd-total', 'headline'] } },
    ],
    agentPrompts: [
      prompt('write-review', loc('Write this week’s agent ops review', '写本周的 Agent 运营周报'),
        skillBody('Write the review for last Monday to Sunday from the agents, incidents and change log: a one-line headline, spend this month against budget and the pace, every failing agent, every agent over its budget pace, every open incident, every review due, every change without an approval, and what changed since last week. Save it as a draft.', '根据 Agent 名册、事故和变更记录写上周一到周日的周报：一句话结论、本月花费对比预算及节奏、每个失败率高的 Agent、每个超预算节奏的 Agent、每个未关闭的事故、每个待审查的 Agent、每个未经批准的变更、与上周相比的变化。保存为草稿。')),
      prompt('compare-weeks', loc('What got better or worse since last week?', '和上周比哪些变好了、哪些变差了'),
        skillBody('Compare the two latest reviews and the incidents and changes between them. Do not change anything.', '对比最近两份周报及期间的事故和变更。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('ask-roster', loc('Which agents need attention?', '哪些 Agent 需要关注'),
    skillBody('Answer as the head of operations: how many agents are running, spend this month against budget and the pace, the success rate; then every open incident, every failing agent, every agent over its budget pace, every review due and every change without an approval, each with its owner. Keep it to one screen. Do not change anything.', '以运营负责人的口吻回答：多少 Agent 在运行、本月花费对比预算及节奏、成功率；然后列出每个未关闭的事故、每个失败率高的 Agent、每个超预算节奏的 Agent、每个待审查的 Agent、每个未经批准的变更，各附负责人。控制在一屏以内。不要修改任何记录。'), 'read-only'),
  prompt('daily-sync', loc('Run today’s agent sync', '跑今天的 Agent 同步'),
    skillBody('From each platform’s run logs and the billing dashboards, update every agent’s `runs-7d`, `success-rate`, `spend-mtd`, `spend-as-of` and `last-run`. Log anything that looks like an incident. Never change an agent’s prompt, model, access or budget yourself; list what you would propose.', '从各平台的运行日志和账单后台，更新每个 Agent 的 `runs-7d`、`success-rate`、`spend-mtd`、`spend-as-of` 和 `last-run`。看起来像事故的都记一条。不要自己修改任何 Agent 的提示词、模型、权限或预算；把你的建议列出来。')),
  prompt('write-review', loc('Write this week’s agent ops review', '写本周的 Agent 运营周报'),
    skillBody('Write the review for last Monday to Sunday: headline, spend against budget, failing agents, agents over budget pace, open incidents, reviews due, unapproved changes, and what changed since last week. Save it as a draft.', '写上周一到周日的周报：一句话结论、花费对比预算、失败率高的 Agent、超预算节奏的 Agent、未关闭的事故、待审查的 Agent、未经批准的变更、与上周相比的变化。保存为草稿。')),
  prompt('access-audit', loc('Which agents have more access than their job needs?', '哪些 Agent 的权限超出了职责所需'),
    skillBody('For every running agent, compare its job with its access in detail and name the ones that could do the same job with less, starting with those that act outside the company. Do not change anything.', '对每个运行中的 Agent，对比职责和具体权限，列出权限更小也能完成工作的，从有对外操作权限的开始。不要修改任何记录。'), 'read-only'),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Agent Roster',
  title: loc('Agent Roster', 'Agent 花名册'),
  description: 'Every AI agent the company runs, on any platform, in one roster: who owns it, how far its access reaches, what it costs, how often it fails, every change and who approved it — and the ones that need a person to look.',
  localizedDescription: loc(
    'Every AI agent the company runs, on any platform, in one roster: who owns it, how far its access reaches, what it costs, how often it fails, every change and who approved it — and the ones that need a person to look.',
    '公司在各个平台上运行的所有 AI Agent，一张名册管起来：谁负责、权限伸到哪里、花多少钱、多常失败、每次变更及批准人——以及哪些需要人来看一眼。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#7c3aed' },
  asOf: '2026-11-23',
  // An agent's success rate under this many percent over seven days is failing.
  successFloor: 90,
  // A person reviews every running agent at least this often; an agent that
  // acts outside the company, twice as often.
  reviewWindowDays: 30,
  externalReviewWindowDays: 14,
  folder: { name: 'Agent Roster', slug: APP, description: 'Every AI agent the company runs, with its owner, access, budget, success rate, incidents and change log, kept current from each platform’s run logs and billing.' },
  airApp: { name: 'Agent Roster', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side
  // sort, so a roster with years of changes still opens on the current rows.
  sources: [
    { key: 'agents', base: 'agents', limit: 50, sort: { fieldSlug: 'last-run', fieldType: 'date', direction: 'desc' } },
    { key: 'incidents', base: 'incidents', limit: 50, sort: { fieldSlug: 'opened-on', fieldType: 'date', direction: 'desc' } },
    { key: 'changes', base: 'changes', limit: 50, sort: { fieldSlug: 'changed-on', fieldType: 'date', direction: 'desc' } },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'period-end', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Every agent: an owner, a budget, a review date', '每个 Agent：有负责人、有预算、有人审查'),
    detail_modes: { agents: 'page', incidents: 'split', changes: 'drawer', reviews: 'split' },
    recentDays: 7,
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. People own every agent’s prompt, model, access, budget and status: an agent reports numbers and proposes changes, and a person makes and approves them.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。每个 Agent 的提示词、模型、权限、预算和状态都由人来定：Agent 只汇报数字、提出建议，修改和批准由人来做。',
  ),
};
