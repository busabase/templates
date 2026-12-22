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
  `Read the \`busa-tenders\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-tenders\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-tenders';
const slug = (key) => `${APP}-${key}`;

const STAGES = choices(
  ['found', 'Found', '已发现', 'neutral'], ['deciding', 'Deciding', '评估中', 'warning'], ['preparing', 'Preparing', '准备中', 'accent'],
  ['submitted', 'Submitted', '已投', 'accent'], ['won', 'Won', '中标', 'positive'], ['lost', 'Lost', '未中', 'danger'], ['dropped', 'Dropped', '放弃', 'neutral'],
);

const bases = [
  {
    key: 'tenders',
    slug: slug('tenders'),
    name: both('Tenders', '投标项目'),
    localizedName: loc('Tenders', '投标项目'),
    description: 'One row per tender the company is looking at, bidding for or has bid for: the buyer, the money, the deadline, the bond, and the result. 每个在看、在投、投过的标一行：招标方、预算、截止时间、保证金和结果。',
    readLimit: 50,
    primary: 'title',
    status: 'stage',
    fields: [
      field('title', 'Tender', '项目', 'text', {}, true),
      field('short', 'Short name', '简称', 'text'),
      field('buyer', 'Buyer', '招标方', 'text'),
      field('kind', 'Kind', '方式', 'select', choices(['open', 'Open tender', '公开招标'], ['invited', 'Invited tender', '邀请招标'], ['negotiation', 'Competitive negotiation', '竞争性谈判'], ['inquiry', 'Request for quotation', '询价'], ['single', 'Single source', '单一来源'])),
      field('stage', 'Stage', '阶段', 'select', STAGES),
      field('owner', 'Owner', '负责人', 'text'),
      field('budget', 'Budget', '预算', 'number'),
      field('our-price', 'Our price', '我方报价', 'number'),
      field('deadline', 'Bids due', '投标截止', 'date'),
      field('opening-on', 'Opening', '开标日期', 'date'),
      field('bond', 'Bid bond', '投标保证金', 'number'),
      field('bond-paid-on', 'Bond paid', '保证金交出', 'date'),
      field('bond-back-on', 'Bond back', '保证金退回', 'date'),
      field('winner', 'Winner', '中标单位', 'text'),
      field('winning-price', 'Winning price', '中标价', 'number'),
      field('lost-reason', 'Lost on', '输在哪', 'select', choices(['price', 'Price', '价格', 'danger'], ['technical', 'Technical score', '技术分', 'warning'], ['past-projects', 'Past projects', '业绩', 'warning'], ['delivery', 'Delivery time', '交期', 'warning'], ['documents', 'Rejected documents', '废标', 'danger'], ['other', 'Other', '其他'])),
      field('go-reason', 'Why bid, or why not', '为什么投 / 不投', 'longtext'),
      field('note', 'Note', '备注', 'longtext'),
    ],
    views: [
      { slug: 'preparing', name: both('Preparing', '准备中'), description: 'Bids being written, nearest deadline first', type: 'table', config: { filters: [{ fieldSlug: 'stage', operator: 'equals', value: 'preparing' }], sorts: [{ fieldSlug: 'deadline', direction: 'asc' }], visibleFieldSlugs: ['title', 'stage', 'buyer', 'budget', 'deadline', 'owner'] } },
      { slug: 'lost', name: both('Lost', '未中的'), description: 'Tenders we lost, latest opening first', type: 'table', config: { filters: [{ fieldSlug: 'stage', operator: 'equals', value: 'lost' }], sorts: [{ fieldSlug: 'opening-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'stage', 'our-price', 'winner', 'winning-price', 'lost-reason'] } },
    ],
    agentPrompts: [
      prompt('add-tender', loc('Add a tender from this notice', '把这条招标公告录进来'),
        skillBody('Read the tender notice I give you and add the tender: buyer, kind, budget, deadline, opening date and bond, exactly as the notice says. List each qualification it asks for as a requirement and say which ones we hold. Set the stage to found and ask me who owns it.', '读我给的招标公告，录入这个项目：招标方、方式、预算、截止时间、开标日期、保证金，以公告原文为准。把公告要求的每一项资质条件各录一条，说明我们有没有。阶段设为已发现，问我谁负责。')),
      prompt('result', loc('Record the result', '记下开标结果'),
        skillBody('For the tender I name, record the result from the announcement: won or lost, the winner, the winning price, and if lost, what we lost on in one sentence. Note when the bond should come back.', '针对我说的项目，按中标公告记下结果：中没中、中标单位、中标价；没中的话用一句话写清输在哪。注明保证金该什么时候退回。')),
    ],
  },
  {
    key: 'requirements',
    slug: slug('requirements'),
    name: both('Requirements', '资质与条件'),
    localizedName: loc('Requirements', '资质与条件'),
    description: 'One row per qualification a tender asks for: what it is, whether the company holds it, and until when. 一个标要求的每一项资质或条件一行：要什么、我们有没有、有效期到哪天。',
    readLimit: 50,
    primary: 'requirement',
    status: 'have',
    fields: [
      field('requirement', 'Requirement', '要求', 'text', {}, true),
      field('tender', 'Tender', '项目', 'relation', relation(slug('tenders'))),
      field('kind', 'Kind', '类别', 'select', choices(['licence', 'Licence', '证照'], ['certificate', 'Certificate or test report', '认证与检测'], ['past-project', 'Past projects', '业绩'], ['financial', 'Financial', '财务'], ['staff', 'Staff', '人员'])),
      field('have', 'Do we hold it', '手上有没有', 'select', choices(['yes', 'Held', '有', 'positive'], ['partly', 'Partly', '不够', 'warning'], ['no', 'No', '没有', 'danger'])),
      field('expires-on', 'Valid until', '有效期至', 'date'),
      field('who', 'Who prepares it', '谁准备', 'text'),
      field('note', 'Note', '说明', 'longtext'),
    ],
    views: [
      { slug: 'missing', name: both('Missing', '没有的'), description: 'Requirements we do not hold', type: 'table', config: { filters: [{ fieldSlug: 'have', operator: 'equals', value: 'no' }], sorts: [], visibleFieldSlugs: ['requirement', 'tender', 'have', 'expires-on', 'who'] } },
    ],
    agentPrompts: [
      prompt('check-certs', loc('Check our certificates against open tenders', '对一遍证书和在跟的标'),
        skillBody('For every tender still being prepared, check each requirement against the certificates and records we hold. Mark any certificate that expires before the opening date, and any requirement we only partly meet. Say what would fix each one and how long it takes; do not change anything.', '对每个还在准备的标，把每一项要求和我们手上的证书、业绩一一对照。开标前就过期的证书、只满足一部分的条件都标出来，说清怎么补、要多久。不要修改任何记录。'), 'read-only'),
      prompt('have-it', loc('We have this now', '这一项补上了'),
        skillBody('Mark the requirement I name as met, with the document and its valid-until date as I give them.', '把我说的这一项标成「有」，按我给的文件写上有效期。')),
    ],
  },
  {
    key: 'sections',
    slug: slug('sections'),
    name: both('Bid Sections', '标书分工'),
    localizedName: loc('Bid Sections', '标书分工'),
    description: 'One row per part of a bid somebody has to write: who, by when, and how far along. 标书里要有人写的每一部分一行：谁写、哪天交、写到哪了。',
    readLimit: 50,
    primary: 'section',
    status: 'status',
    fields: [
      field('section', 'Section', '部分', 'text', {}, true),
      field('tender', 'Tender', '项目', 'relation', relation(slug('tenders'))),
      field('status', 'Status', '进度', 'select', choices(['not-started', 'Not started', '没开始', 'danger'], ['drafting', 'Drafting', '在写', 'warning'], ['review', 'In review', '在审', 'accent'], ['done', 'Done', '完成', 'positive'])),
      field('owner', 'Writer', '谁写', 'text'),
      field('due-on', 'Due', '哪天交', 'date'),
      field('note', 'Note', '说明', 'longtext'),
    ],
    views: [
      { slug: 'by-due', name: both('By due date', '按交稿日'), description: 'Every section, earliest due first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'due-on', direction: 'asc' }], visibleFieldSlugs: ['section', 'tender', 'status', 'owner', 'due-on'] } },
    ],
    agentPrompts: [
      prompt('split', loc('Split this bid into sections', '把这个标拆成分工'),
        skillBody('For the tender I name, read the bid documents and list the parts that must be written (commercial, technical, price, qualification files, and anything the notice adds). Propose who writes each and a due date that leaves two working days for review before the deadline. Ask me before assigning anybody.', '针对我说的项目，读招标文件，列出标书要写的每一部分（商务、技术、报价、资质文件，以及公告另外要求的）。建议每部分谁写、哪天交，截止前留两个工作日审。派给谁之前先问我。')),
      prompt('chase', loc('What is not written yet?', '还有哪些没写完'),
        skillBody('List the sections not done for tenders due in the next 14 days, by deadline, with the writer and due date. Do not change anything.', '列出 14 天内截止的标里还没写完的部分，按截止时间排，写上谁写、哪天交。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: both('Weekly Reviews', '投标周报'),
    localizedName: loc('Weekly Reviews', '投标周报'),
    description: 'One page a week: what is due, what is missing, results, and bonds still out. 每周一页：要交哪些、缺什么、开标结果、哪些保证金还没退。',
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Review', '周报', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(['draft', 'Draft', '草稿', 'warning'], ['final', 'Final', '定稿', 'positive'])),
      field('week-end', 'Week ending', '周末日期', 'date'),
      field('in-hand', 'Tenders in hand', '在跟几个标', 'number'),
      field('bonds-out', 'Bonds still out', '未退保证金', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Page', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every review, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'week-end', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'week-end', 'in-hand', 'bonds-out'] } },
    ],
    agentPrompts: [
      prompt('write-review', loc('Write this week’s review', '写本周的投标周报'),
        skillBody('Write one page: tenders due in the next 14 days and what each still lacks; results announced this week and what we lost on; bonds still out and those past the chase line. Plain facts, no praise.', '写一页：14 天内要交的标、各自还缺什么；本周开标的结果、输在哪；还没退的保证金和超期该催的。只写事实，不夸。')),
      prompt('losses', loc('Why do we lose?', '我们都输在哪'),
        skillBody('Go through the results of the last 12 months: win rate by count and by money, what we lost on, and how far our price was from the winning price. Do not change anything.', '翻近 12 个月的开标结果：按个数和按金额的中标率、输在哪、我们的报价和中标价差多少。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('this-week', loc('What is due, and what is missing?', '最近要交哪些，还缺什么'),
    skillBody('List tenders due in the next 14 days, nearest first: days left, sections not done, requirements not met. Then bonds past the chase line. One line each. Do not change anything.', '列出 14 天内截止的标，最近的在前：还剩几天、哪几部分没写完、哪几项条件不满足。然后是超期没退的保证金。一件一行。不要修改任何记录。'), 'read-only'),
  prompt('go-no-go', loc('Should we bid for this one?', '这个标投不投'),
    skillBody('For the tender I name, check every requirement against what we hold, the time left against the sections to write, and the budget against our past prices for similar work. Give the facts for and against in a few lines; the decision is mine.', '针对我说的项目，把每一项要求和我们手上有的对一遍，剩下的时间和要写的部分对一遍，预算和我们以往同类报价对一遍。几行字列出投和不投的理由，决定我来做。'), 'read-only'),
  prompt('bonds', loc('Which bonds have not come back?', '哪些保证金还没退'),
    skillBody('List every bond paid and not yet returned: the tender, amount, opening date and days since, and whether it is past the chase line. Do not change anything.', '列出所有交了还没退的保证金：哪个项目、多少钱、哪天开标、过了几天、有没有超过该催的天数。不要修改任何记录。'), 'read-only'),
  prompt('weekly', loc('Run the weekly round', '跑一遍每周的流程'),
    skillBody('Check certificates against the tenders being prepared, list the sections not done, record any results announced, then write this week’s review.', '把证书和在准备的标对一遍，列出没写完的部分，把已公布的结果记上，然后写本周的投标周报。')),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Tender Desk',
  title: loc('Tender Desk', '招投标管理'),
  description: 'Every tender the company bids for, in one place: the deadline, who is writing which part, the qualifications it asks for and whether we hold them, the bid bond and whether it came back, and why we won or lost.',
  localizedDescription: loc(
    'Every tender the company bids for, in one place: the deadline, who is writing which part, the qualifications it asks for and whether we hold them, the bid bond and whether it came back, and why we won or lost.',
    '公司投的每一个标放在一处：哪天截止、标书谁在写哪部分、要求的资质我们有没有、保证金交了退没退、中没中、输在哪。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#4338ca' },
  asOf: '2026-12-21',
  currency: 'CNY',
  // A tender due within this many days with anything unfinished is at risk.
  riskDays: 7,
  // A bond not back this many days after opening is worth chasing.
  bondChaseDays: 30,
  // Results counted for the win rate.
  winRateDays: 365,
  folder: { name: 'Tender Desk', slug: APP, description: 'Tenders, the qualifications they ask for, who writes which part of the bid, and the bonds still out. 投标项目、资质条件、标书分工和没退的保证金。' },
  airApp: { name: 'Tender Desk', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side sort.
  sources: [
    { key: 'tenders', base: 'tenders', limit: 50, sort: { fieldSlug: 'deadline', fieldType: 'date', direction: 'desc' } },
    { key: 'requirements', base: 'requirements', limit: 50, sort: { fieldSlug: 'expires-on', fieldType: 'date', direction: 'asc' } },
    { key: 'sections', base: 'sections', limit: 50, sort: { fieldSlug: 'due-on', fieldType: 'date', direction: 'asc' } },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'week-end', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Deadlines, gaps and bonds still out', '截止日、缺项和没退的保证金'),
    detail_modes: { tenders: 'page', requirements: 'split', sections: 'split', reviews: 'split' },
    icons: { tenders: 'folder-kanban', requirements: 'badge-check', sections: 'square-kanban', reviews: 'file-text' },
    no_owner: ['reviews'],
    money: ['budget', 'our-price', 'bond', 'winning-price', 'bonds-out'],
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. An agent reads notices, checks requirements, splits the work and reminds. It never submits a bid, signs anything, sets a price, contacts a competitor or another bidder, or prepares a document that is not true.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。Agent 只读公告、对资质、拆分工、做提醒；不递交标书、不签字、不定价，不联系竞争对手或其他投标人，不准备任何不真实的材料。',
  ),
};
