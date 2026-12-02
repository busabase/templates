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
  `Read the \`busa-experiments\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-experiments\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-experiments';
const slug = (key) => `${APP}-${key}`;

const AREA = choices(
  ['acquisition', 'Acquisition', '获客', 'accent'],
  ['activation', 'Activation', '激活', 'accent'],
  ['retention', 'Retention', '留存', 'accent'],
  ['monetization', 'Monetization', '变现', 'accent'],
  ['referral', 'Referral', '推荐', 'accent'],
);
const COUNT_FIELDS = [
  field('control-visitors', 'Control: users', '对照组：用户数', 'number'),
  field('control-conversions', 'Control: conversions', '对照组：转化数', 'number'),
  field('variant-visitors', 'Variant: users', '实验组：用户数', 'number'),
  field('variant-conversions', 'Variant: conversions', '实验组：转化数', 'number'),
];

const bases = [
  {
    key: 'experiments',
    slug: slug('experiments'),
    name: 'Experiments',
    localizedName: loc('Experiments', '实验'),
    description: 'Every growth experiment from idea to decision: the hypothesis, the one metric that decides it, its ICE score, the sample it needs, the users and conversions in each arm so far, and the decision.',
    localizedDescription: loc('Every growth experiment from idea to decision: the hypothesis, the one metric that decides it, its ICE score, the sample it needs, the users and conversions in each arm so far, and the decision.', '每一个增长实验，从想法到结论：假设、决定成败的那一个指标、ICE 评分、需要的样本量、两组目前的用户数和转化数，以及最后的决定。'),
    readLimit: 50,
    primary: 'name',
    status: 'stage',
    fields: [
      field('name', 'Experiment', '实验', 'text', {}, true),
      field('area', 'Area', '环节', 'select', AREA),
      field('owner', 'Owner', '负责人', 'text'),
      field('stage', 'Stage', '阶段', 'select', choices(
        ['idea', 'Idea', '想法'],
        ['queued', 'Queued', '排队中'],
        ['running', 'Running', '进行中', 'accent'],
        ['analyzing', 'Analyzing', '分析中', 'warning'],
        ['decided', 'Decided', '已定论', 'positive'],
      )),
      field('hypothesis', 'Hypothesis', '假设', 'longtext'),
      field('metric', 'Primary metric', '主指标', 'text'),
      field('impact', 'Impact (1–10)', '影响（1–10）', 'number'),
      field('confidence', 'Confidence (1–10)', '把握（1–10）', 'number'),
      field('ease', 'Ease (1–10)', '容易（1–10）', 'number'),
      field('ice', 'ICE score', 'ICE 评分', 'number'),
      field('start-date', 'Started', '开始日期', 'date'),
      field('end-date', 'Planned end', '计划结束', 'date'),
      field('sample-target', 'Users needed per arm', '每组需要的用户数', 'number'),
      ...COUNT_FIELDS,
      field('decision', 'Decision', '决定', 'select', choices(
        ['ship', 'Ship', '上线', 'positive'],
        ['iterate', 'Iterate', '改了再试', 'warning'],
        ['kill', 'Kill', '放弃', 'danger'],
      )),
      field('decided-on', 'Decided', '决定日期', 'date'),
      field('decided-by', 'Decided by', '决定人', 'text'),
      field('summary', 'Latest word', '最新情况', 'longtext'),
    ],
    views: [
      { slug: 'running', name: 'Running', description: 'Experiments collecting data now', type: 'table', config: { filters: [{ fieldSlug: 'stage', operator: 'equals', value: 'running' }], sorts: [{ fieldSlug: 'end-date', direction: 'asc' }], visibleFieldSlugs: ['name', 'area', 'owner', 'metric', 'end-date', 'sample-target'] } },
      { slug: 'backlog', name: 'Backlog by ICE', description: 'Queued experiments, highest ICE first', type: 'table', config: { filters: [{ fieldSlug: 'stage', operator: 'equals', value: 'queued' }], sorts: [{ fieldSlug: 'ice', direction: 'desc' }], visibleFieldSlugs: ['name', 'area', 'owner', 'impact', 'confidence', 'ease', 'ice'] } },
    ],
    agentPrompts: [
      prompt('read-result', loc('Read this experiment’s result', '解读这个实验的结果'),
        skillBody('For the experiment I name, give the conversion rate in each arm, the lift, the p-value and whether it is significant at 95%, how far the sample is from the target, and what the skill’s rule proposes: wait, ship, iterate or kill. Do not change anything.', '针对我说的实验，给出两组的转化率、提升幅度、p 值以及在 95% 置信度下是否显著，样本离目标还差多少，以及按 Skill 的规则建议怎么做：继续等、上线、改了再试还是放弃。不要修改任何记录。'), 'read-only'),
      prompt('add-idea', loc('Add an experiment idea', '加一个实验想法'),
        skillBody('Turn what I describe into one experiment at stage idea: a one-line name, the area, a hypothesis in the form “If we …, then … will …, because …”, one primary metric, and impact, confidence and ease from 1 to 10 with the ICE score. Ask me for anything missing; never invent a baseline number.', '把我描述的内容变成一条阶段为想法的实验：一句话名称、环节、按「如果我们……，那么……会……，因为……」写的假设、一个主指标，以及 1–10 分的影响、把握、容易和 ICE 评分。缺什么就问我；不要编造基线数字。')),
    ],
  },
  {
    key: 'readings',
    slug: slug('readings'),
    name: 'Readings',
    localizedName: loc('Readings', '数据读数'),
    description: 'One row each time the analytics agent reads a running experiment’s numbers: users and conversions in each arm, the date, the source.',
    localizedDescription: loc('One row each time the analytics agent reads a running experiment’s numbers: users and conversions in each arm, the date, the source.', '分析 Agent 每读一次进行中实验的数据记一行：两组的用户数和转化数、日期、数据来源。'),
    readLimit: 50,
    primary: 'title',
    status: 'writer',
    fields: [
      field('title', 'Reading', '读数', 'text', {}, true),
      field('experiment', 'Experiment', '实验', 'relation', relation(slug('experiments'))),
      field('recorded-on', 'Date', '日期', 'date'),
      ...COUNT_FIELDS,
      field('written-by', 'Written by', '写入者', 'text'),
      field('writer', 'Writer', '写入方', 'select', choices(
        ['agent', 'Agent', 'Agent', 'accent'],
        ['person', 'Person', '人', 'neutral'],
      )),
      field('notes', 'Notes', '备注', 'longtext'),
      field('source-url', 'Source link', '来源链接', 'url'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every reading, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'recorded-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'experiment', 'recorded-on', 'control-visitors', 'variant-visitors', 'written-by'] } },
    ],
    agentPrompts: [
      prompt('take-reading', loc('Take today’s reading for a running experiment', '给一个进行中的实验读今天的数'),
        skillBody('For the experiment I name, read users and conversions in each arm from the analytics source, write one reading with the source link, and copy the four counts onto the experiment. Never stop an experiment or decide it yourself.', '针对我说的实验，从分析数据源读取两组的用户数和转化数，写一条读数并附来源链接，再把这四个数同步到实验上。不要自己停止实验或下结论。')),
      prompt('peeking', loc('Which experiments look significant before their sample is reached?', '哪些实验在样本没够之前就看起来显著'),
        skillBody('List running experiments that look significant now but have not reached their sample, and say plainly that stopping early inflates false wins. Do not change anything.', '列出现在看起来显著、但还没达到样本量的进行中实验，并明确说明提前停止会让假阳性变多。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'learnings',
    slug: slug('learnings'),
    name: 'Learnings',
    localizedName: loc('Learnings', '经验库'),
    description: 'What each decided experiment taught: won, lost or flat, the insight in one or two sentences, and where else it applies.',
    localizedDescription: loc('What each decided experiment taught: won, lost or flat, the insight in one or two sentences, and where else it applies.', '每个定论的实验教会了什么：赢、输还是持平，一两句话的结论，以及还能用在哪里。'),
    readLimit: 50,
    primary: 'title',
    status: 'result',
    fields: [
      field('title', 'Learning', '经验', 'text', {}, true),
      field('experiment', 'Experiment', '实验', 'relation', relation(slug('experiments'))),
      field('area', 'Area', '环节', 'select', AREA),
      field('result', 'Result', '结果', 'select', choices(
        ['won', 'Won', '赢', 'positive'],
        ['lost', 'Lost', '输', 'danger'],
        ['flat', 'Flat', '持平', 'neutral'],
      )),
      field('learned-on', 'Date', '日期', 'date'),
      field('insight', 'Insight', '结论', 'longtext'),
      field('applies-to', 'Also applies to', '还能用在', 'text'),
      field('written-by', 'Written by', '写入者', 'text'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every learning, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'learned-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'area', 'result', 'learned-on', 'applies-to'] } },
    ],
    agentPrompts: [
      prompt('write-learning', loc('Write the learning for a decided experiment', '给一个已定论的实验写经验'),
        skillBody('For the experiment I name, write one learning: won, lost or flat by the skill’s rule, the insight in one or two sentences with the numbers, and where else it might apply.', '针对我说的实验写一条经验：按 Skill 的规则判断赢、输还是持平，用一两句话写结论并附数字，以及还能用在哪里。')),
      prompt('before-we-test', loc('Have we tested something like this before?', '我们以前测过类似的吗'),
        skillBody('Search the learnings and decided experiments for anything close to the idea I describe, and summarise what happened with the numbers. Do not change anything.', '在经验库和已定论的实验里找和我描述的想法相近的，附数字总结当时的结果。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: 'Growth Reviews',
    localizedName: loc('Growth Reviews', '增长周报'),
    description: 'The weekly growth review an agent writes from the records above: what is running, what is ready to call, what was decided, and what was learned.',
    localizedDescription: loc('The weekly growth review an agent writes from the records above: what is running, what is ready to call, what was decided, and what was learned.', 'Agent 每周根据以上记录写的增长周报：哪些在跑、哪些可以下结论、做了哪些决定、学到了什么。'),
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
      field('running-count', 'Running', '进行中', 'number'),
      field('ready-count', 'Ready to call', '可以下结论', 'number'),
      field('decided-count', 'Decided this quarter', '本季度已定论', 'number'),
      field('win-rate', 'Win rate this quarter (%)', '本季度胜率（%）', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Review', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every growth review, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'period-end', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'period-end', 'win-rate', 'headline'] } },
    ],
    agentPrompts: [
      prompt('write-review', loc('Write this week’s growth review', '写本周的增长周报'),
        skillBody('Write the review for last Monday to Sunday from the experiments, readings and learnings: a one-line headline, what is running and how far each is from its sample, what is ready to call with the result, what is past its planned end, what was decided and learned, the win rate this quarter, and the top three queued ideas by ICE. Save it as a draft.', '根据实验、读数和经验写上周一到周日的周报：一句话结论、哪些在跑及各自离样本量还差多少、哪些可以下结论及结果、哪些超过了计划结束日期、做了哪些决定和学到了什么、本季度胜率，以及 ICE 最高的三个排队想法。保存为草稿。')),
      prompt('compare-weeks', loc('What changed since last week?', '和上周比有什么变化'),
        skillBody('Compare the two latest reviews and the readings and decisions between them. Do not change anything.', '对比最近两份周报及期间的读数和决定。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('ask-board', loc('What should we decide this week?', '这周该对哪些实验下结论'),
    skillBody('Answer as the head of growth: every experiment ready to call with its lift, p-value and what the rule proposes; every experiment past its planned end; every analysis stalled; every decided experiment with no learning; then the win rate this quarter and the top three queued ideas by ICE. Keep it to one screen. Do not change anything.', '以增长负责人的口吻回答：每个可以下结论的实验及其提升幅度、p 值和规则建议；每个超过计划结束日期的实验；每个分析停滞的实验；每个已定论但没写经验的实验；然后是本季度胜率和 ICE 最高的三个排队想法。控制在一屏以内。不要修改任何记录。'), 'read-only'),
  prompt('daily-readings', loc('Take today’s readings', '读今天的实验数据'),
    skillBody('For every running experiment, read users and conversions in each arm from the analytics source, write one reading each, and copy the counts onto the experiment. Then list the experiments that reached their sample. Never stop, ship or kill an experiment yourself.', '为每个进行中的实验从分析数据源读取两组的用户数和转化数，各写一条读数，并把数字同步到实验上。然后列出达到样本量的实验。不要自己停止、上线或放弃任何实验。')),
  prompt('write-review', loc('Write this week’s growth review', '写本周的增长周报'),
    skillBody('Write the review for last Monday to Sunday: headline, running experiments and their sample progress, ready to call, past their end, decided and learned, the win rate this quarter and the top queued ideas. Save it as a draft.', '写上周一到周日的周报：一句话结论、进行中的实验及样本进度、可以下结论的、超期的、已定论的和学到的、本季度胜率和排队中的最佳想法。保存为草稿。')),
  prompt('next-test', loc('What should we test next?', '下一个该测什么'),
    skillBody('Rank the queued experiments by ICE, check each against the learnings for something we already tested, and propose the next two to start with why. Do not change anything.', '按 ICE 给排队中的实验排序，对照经验库看有没有已经测过的，提议接下来先启动哪两个并说明理由。不要修改任何记录。'), 'read-only'),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Growth Experiments',
  title: loc('Growth Experiments', '增长实验'),
  description: 'Every growth experiment from idea to decision: an analytics agent reads the numbers in each arm, the app works out the lift and whether it is real, and every result becomes a learning the next idea can check against.',
  localizedDescription: loc(
    'Every growth experiment from idea to decision: an analytics agent reads the numbers in each arm, the app works out the lift and whether it is real, and every result becomes a learning the next idea can check against.',
    '每个增长实验从想法到结论：分析 Agent 读取两组的数据，应用算出提升幅度和是否显著，每个结果都沉淀成经验，下一个想法可以先查一查。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#ea580c' },
  asOf: '2026-11-30',
  // A result counts as real below this p-value (two-sided).
  significance: 0.05,
  // An analysis left this many days past the planned end without a decision is stalled.
  stallDays: 7,
  // The quarter the win rate covers starts on this day of the year.
  quarterStart: '2026-10-01',
  folder: { name: 'Growth Experiments', slug: APP, description: 'Every growth experiment from idea to decision, with the readings an analytics agent takes from each arm, the result worked out by one rule, and the learnings every decision leaves behind.' },
  airApp: { name: 'Growth Experiments', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side
  // sort, so a desk with years of readings still opens on the current rows.
  sources: [
    { key: 'experiments', base: 'experiments', limit: 50, sort: { fieldSlug: 'start-date', fieldType: 'date', direction: 'desc' } },
    { key: 'readings', base: 'readings', limit: 50, sort: { fieldSlug: 'recorded-on', fieldType: 'date', direction: 'desc' } },
    { key: 'learnings', base: 'learnings', limit: 50, sort: { fieldSlug: 'learned-on', fieldType: 'date', direction: 'desc' } },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'period-end', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Every test, one rule for what is real', '每个实验，一条规则判断真假'),
    detail_modes: { experiments: 'page', readings: 'drawer', learnings: 'split', reviews: 'split' },
    recentDays: 7,
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. People start, stop and decide every experiment and own every change to the product; an agent reads numbers and proposes.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。每个实验的启动、停止和结论，以及对产品的每一处改动，都由人来定；Agent 只读数字、提建议。',
  ),
};
