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
  `Read the \`busa-commissions\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-commissions\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-commissions';
const slug = (key) => `${APP}-${key}`;
const MONEY = 'number';

const bases = [
  {
    key: 'plans',
    slug: slug('plans'),
    name: both('Commission Rules', '提成规则'),
    localizedName: loc('Rules', '提成规则'),
    description: 'One row per rule: what it covers, the rate, the monthly threshold after which a higher rate applies, and what has to happen before the commission is payable. 每条提成规则一行：适用哪些订单、比例多少、每月超过多少换高一档、什么时候才能发。',
    readLimit: 50,
    primary: 'name',
    status: 'status',
    fields: [
      field('name', 'Rule', '规则', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(['active', 'In force', '生效中', 'positive'], ['retired', 'Retired', '已停用'])),
      field('covers', 'What it covers', '适用订单', 'longtext'),
      field('rate', 'Rate (%)', '比例（%）', 'number'),
      field('threshold', 'Monthly threshold', '每月起跳线', MONEY),
      field('higher-rate', 'Rate above it (%)', '超出部分比例（%）', 'number'),
      field('released', 'Payable when', '什么时候能发', 'text'),
      field('from', 'In force from', '生效日', 'date'),
      field('approved-by', 'Approved by', '批准人', 'text'),
    ],
    views: [
      { slug: 'in-force', name: both('In force', '生效中的'), description: 'Rules in force', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'active' }], sorts: [{ fieldSlug: 'from', direction: 'desc' }], visibleFieldSlugs: ['name', 'covers', 'rate', 'threshold', 'higher-rate', 'released'] } },
    ],
    agentPrompts: [
      prompt('explain', loc('Explain this rule with an example', '拿一单举例讲讲这条规则'),
        skillBody('Explain the rule I name in three lines and work one real deal through it, step by step. Change nothing.', '用三句话讲清我说的这条规则，再拿一单真实的一步步算给我看。不要修改任何记录。'), 'read-only'),
      prompt('what-if', loc('What would a different rate cost?', '比例改一改，要多发多少'),
        skillBody('Work last month’s lines again with the rate or threshold I name and show the difference per salesperson. This is arithmetic for a person to decide with; do not change the rule or any line.', '用我说的比例或起跳线把上个月的明细重算一遍，按人列出差多少。只给人做决定用，不改规则，也不改任何明细。'), 'read-only'),
    ],
  },
  {
    key: 'statements',
    slug: slug('statements'),
    name: both('Statements', '提成单'),
    localizedName: loc('Statements', '提成单'),
    description: 'One row per salesperson per month: what was earned on money that arrived, what is taken back for returns, what to pay, what is not settled yet, and what is held until customers pay. 每人每月一行：按到账算出多少、退货扣回多少、本月应发多少、多少待核实、多少待回款。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Statement', '提成单', 'text', {}, true),
      field('salesperson', 'Salesperson', '销售', 'text'),
      field('month', 'Month', '月份', 'date'),
      field('status', 'Status', '状态', 'select', choices(['draft', 'Month still running', '当月未结'], ['checking', 'With the salesperson', '销售核对中', 'warning'], ['questioned', 'Questioned', '有异议', 'danger'], ['confirmed', 'Confirmed', '主管已确认', 'positive'], ['paid', 'Paid', '已发放', 'accent'])),
      field('earned', 'Earned', '已挣到', MONEY),
      field('clawed-back', 'Taken back', '扣回', MONEY),
      field('to-pay', 'To pay', '本月应发', MONEY),
      field('unsettled', 'Not settled', '待核实', MONEY),
      field('held', 'Held', '待回款', MONEY),
      field('sent-on', 'Sent to check', '发去核对', 'date'),
      field('confirmed-by', 'Confirmed by', '谁确认的', 'text'),
      field('note', 'Note', '说明', 'longtext'),
    ],
    views: [
      { slug: 'by-month', name: both('Latest month first', '最近月份在前'), description: 'Statements, newest month first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'month', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'earned', 'clawed-back', 'to-pay', 'unsettled', 'held', 'sent-on'] } },
      { slug: 'questioned', name: both('Questioned', '有异议的'), description: 'Statements a salesperson disagrees with', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'questioned' }], sorts: [{ fieldSlug: 'month', direction: 'desc' }], visibleFieldSlugs: ['title', 'to-pay', 'sent-on', 'note'] } },
    ],
    agentPrompts: [
      prompt('work-out', loc('Work this month out again', '把这个月重算一遍'),
        skillBody('Add up the lines of each statement for the month I name and update earned, taken back, to pay, not settled and held. Skip statements that are confirmed or paid; if one of those no longer adds up, tell me instead.', '把我说的月份每张提成单的明细加一遍，更新已挣到、扣回、本月应发、待核实、待回款。已确认或已发放的不动；如果对不上，告诉我就行。')),
      prompt('explain', loc('Explain one person’s statement', '讲讲某个人的提成单'),
        skillBody('For the salesperson and month I name, list every line as money × rate = commission, then what is not settled, what is held and what was taken back, and why. Change nothing.', '针对我说的人和月份，逐单写清「金额 × 比例 = 提成」，再写哪些待核实、哪些待回款、哪些扣回、为什么。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'entries',
    slug: slug('entries'),
    name: both('Deal Lines', '逐单明细'),
    localizedName: loc('Deal lines', '逐单明细'),
    description: 'One row per order on a statement: the money it is worked out on, the rate, the commission, whether it is payable, not settled, held or taken back, and any question from the salesperson. 提成单上的每一单一行：按多少钱算、比例多少、提成多少，可发、待核实、待回款还是扣回，销售有没有异议。',
    readLimit: 50,
    primary: 'title',
    status: 'state',
    fields: [
      field('title', 'Line', '明细', 'text', {}, true),
      field('statement', 'Statement', '提成单', 'relation', relation(slug('statements'))),
      field('plan', 'Rule', '规则', 'relation', relation(slug('plans'))),
      field('state', 'State', '状态', 'select', choices(['payable', 'Payable', '可发', 'positive'], ['unsettled', 'Not settled', '待核实', 'warning'], ['held', 'Held', '待回款', 'accent'], ['clawback', 'Taken back', '扣回', 'danger'])),
      field('order', 'Order', '订单号', 'text'),
      field('customer', 'Customer', '客户', 'text'),
      field('on', 'Received on', '到账日期', 'date'),
      field('money', 'Money received', '到账金额', MONEY),
      field('share', 'Share (%)', '分成（%）', 'number'),
      field('rate', 'Rate (%)', '比例（%）', 'number'),
      field('above', 'Part above the threshold', '超过起跳线的部分', MONEY),
      field('commission', 'Commission', '提成', MONEY),
      field('basis', 'How it was worked out', '怎么算的', 'longtext'),
      field('question', 'Question', '销售的异议', 'longtext'),
      field('answer', 'Answer', '答复', 'longtext'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every line, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'on', direction: 'desc' }], visibleFieldSlugs: ['title', 'statement', 'state', 'on', 'money', 'share', 'rate', 'commission'] } },
      { slug: 'held', name: both('Held', '待回款的'), description: 'Commission waiting for the customer to pay, oldest first', type: 'table', config: { filters: [{ fieldSlug: 'state', operator: 'equals', value: 'held' }], sorts: [{ fieldSlug: 'on', direction: 'asc' }], visibleFieldSlugs: ['title', 'statement', 'on', 'money', 'commission'] } },
    ],
    agentPrompts: [
      prompt('add', loc('Add this month’s receipts', '把这个月的到账算进来'),
        skillBody('For each customer payment this month, add a payable line to the salesperson’s statement with the rule, the money and the working. Turn a held line into a payable one when its money arrives. A deal no rule covers gets an unsettled line with no rule and no commission, for a person to decide.', '把这个月每一笔客户到账，加成一条可发明细，写清用哪条规则、按多少钱、怎么算。待回款的钱到了，就把那条改成可发。没有规则管的单记成「待核实」，规则和提成留空，等人定。')),
      prompt('answer', loc('Answer the open questions', '回复销售的异议'),
        skillBody('For each question without an answer: if a rule settles it, write the answer with the working. If it needs a decision, write the facts and both amounts for the sales head, and leave the answer empty.', '没答复的异议逐条看：规则写明了的，把算法写成答复；要人定的，把事实和两种算法的金额列给销售主管，答复先空着。')),
      prompt('held', loc('What is held, and for how long?', '还有哪些提成待回款'),
        skillBody('List held lines, oldest first, with the customer, the money, the commission and the days since delivery. Change nothing.', '列出待回款的明细，最久的在前，写客户、货款、提成和发货后过了几天。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: both('Month Notes', '月结说明'),
    localizedName: loc('Month notes', '月结说明'),
    description: 'One page per month: what to pay, what is held, what was taken back, the open questions and what someone has to decide before paying. 每月一页：发多少、待核实多少、待回款多少、扣回多少、还有哪些异议、发放前要人定什么。',
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Month', '月份说明', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(['draft', 'Draft', '草稿', 'warning'], ['final', 'Final', '定稿', 'positive'])),
      field('month', 'Month', '月份', 'date'),
      field('to-pay', 'To pay', '本月应发', MONEY),
      field('unsettled', 'Not settled', '待核实', MONEY),
      field('held', 'Held', '待回款', MONEY),
      field('clawed-back', 'Taken back', '扣回', MONEY),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Page', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every month, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'month', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'to-pay', 'unsettled', 'held', 'clawed-back'] } },
    ],
    agentPrompts: [
      prompt('write', loc('Write this month’s note', '写这个月的月结说明'),
        skillBody('Write one page under 250 words: to pay, not settled, held and taken back; the questions still open with both amounts; deals no rule covers; splits that do not add up; what someone must decide before Finance pays. Plain numbers.', '写一页，400 字以内：应发、待核实、待回款、扣回各多少；还没解决的异议和两种算法的金额；没有规则管的单；分成加起来不对的单；发放前谁要定什么。只写数字。')),
      prompt('compare', loc('Compare with last month', '和上个月比一比'),
        skillBody('Compare this month with the last one: total to pay, held, and which salesperson moved the most and because of which deals. Change nothing.', '和上个月比：应发多少、待回款多少、谁变化最大、因为哪几单。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('ready', loc('Can we pay this month’s commission?', '这个月的提成能发了吗'),
    skillBody('Answer in a few lines: the total to pay, how many statements are confirmed, and exactly what blocks each of the others. Change nothing.', '几行话回答：一共要发多少、几张提成单已确认、剩下的每张卡在哪。不要修改任何记录。'), 'read-only'),
  prompt('settle', loc('Settle last month', '把上个月结一下'),
    skillBody('Add last month’s customer payments as lines, take back commission on returned goods, check splits and rules, add up every statement, and write the month note as a draft. Do not confirm or pay anything.', '把上个月的客户到账逐单算进来，退货的扣回，查分成和规则，把每张提成单加总，再写一份月结说明草稿。不要替人确认，也不要发放。')),
  prompt('why', loc('Why is this commission what it is?', '这笔提成为什么是这个数'),
    skillBody('For the deal or person I name, show the working: money × share × rate, the part above the threshold, what is held and why. Change nothing.', '针对我说的单或人，把算法写出来：金额 × 分成 × 比例、超过起跳线的部分、哪些待回款、为什么。不要修改任何记录。'), 'read-only'),
  prompt('question', loc('Record a salesperson’s question', '记一条销售的异议'),
    skillBody('Write the question on the line it is about, in the salesperson’s own words, set the line to not settled and the statement to questioned. Do not change the amount.', '把异议用销售自己的话写到对应那条明细上，这条改成「待核实」，提成单改成「有异议」。金额先不动。')),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Sales Commissions',
  title: loc('Sales Commissions', '销售提成核算'),
  description: 'Each salesperson’s commission, order by order: money that arrived × rate, what is held until the customer pays, and what is taken back for returns, with the working on every line.',
  localizedDescription: loc(
    'Each salesperson’s commission, order by order: money that arrived × rate, what is held until the customer pays, and what is taken back for returns, with the working on every line.',
    '每个销售的提成逐单算清楚：到账的钱乘比例，客户没付的算待回款，退货的扣回，每一单都写明怎么算的。Agent 负责算和解释，销售核对，主管确认，财务发放。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#7c3aed' },
  asOf: '2026-12-28',
  currency: 'CNY',
  // A month's statements should be confirmed by this day of the next month.
  confirmBy: 25,
  // Commission held longer than this many days after delivery needs a look.
  heldDays: 90,
  folder: { name: 'Sales Commissions', slug: APP, description: 'Each salesperson’s commission, order by order, with the working. 每个销售的提成，逐单写明怎么算的。' },
  airApp: { name: 'Sales Commissions', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side sort.
  sources: [
    { key: 'statements', base: 'statements', limit: 50, sort: { fieldSlug: 'month', fieldType: 'date', direction: 'desc' } },
    { key: 'entries', base: 'entries', limit: 50, sort: { fieldSlug: 'on', fieldType: 'date', direction: 'desc' } },
    { key: 'plans', base: 'plans', limit: 50 },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'month', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('What each salesperson is paid, and why', '每个人发多少、怎么算的'),
    detail_modes: { plans: 'split', statements: 'page', entries: 'split', reviews: 'split' },
    icons: { plans: 'file-text', statements: 'folder-kanban', entries: 'git-merge', reviews: 'badge-check' },
    no_owner: ['reviews', 'plans'],
    money: ['threshold', 'earned', 'clawed-back', 'to-pay', 'unsettled', 'held', 'money', 'above', 'commission'],
    percent: ['rate', 'higher-rate', 'share'],
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. An agent works out lines, adds up statements and explains them. It never changes a rate or a rule, never confirms a statement and never pays anyone.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。Agent 只算明细、加总和解释；不改比例和规则，不替主管确认，不发钱。',
  ),
};
