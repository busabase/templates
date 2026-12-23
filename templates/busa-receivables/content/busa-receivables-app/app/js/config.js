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
  `Read the \`busa-receivables\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-receivables\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-receivables';
const slug = (key) => `${APP}-${key}`;
const MONEY = 'number';

const bases = [
  {
    key: 'customers',
    slug: slug('customers'),
    name: both('Customers', '客户'),
    localizedName: loc('Customers', '客户'),
    description: 'One row per company that buys on credit: its terms, its credit limit, what it owes now, how much of that is late, and whether shipping to it has been stopped. 每家赊账的客户一行：账期、额度、现在欠多少、多少已经逾期、有没有停止发货。',
    readLimit: 50,
    primary: 'name',
    status: 'credit-status',
    fields: [
      field('name', 'Customer', '客户', 'text', {}, true),
      field('salesperson', 'Salesperson', '负责销售', 'text'),
      field('terms-days', 'Terms (days)', '账期（天）', 'number'),
      field('credit-limit', 'Credit limit', '信用额度', MONEY),
      field('owed', 'Owes now', '现在欠', MONEY),
      field('overdue', 'Past terms', '已逾期', MONEY),
      field('oldest-days', 'Oldest late (days)', '最久逾期（天）', 'number'),
      field('credit-status', 'Shipping', '发货', 'select', choices(['normal', 'Normal', '正常发货', 'positive'], ['watch', 'Watch', '关注', 'warning'], ['stop', 'Stopped', '已停止发货', 'danger'])),
      field('note', 'Note', '说明', 'longtext'),
    ],
    views: [
      { slug: 'late', name: both('Late first', '逾期多的在前'), description: 'Customers by money past terms', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'overdue', direction: 'desc' }], visibleFieldSlugs: ['name', 'salesperson', 'owed', 'overdue', 'oldest-days', 'credit-limit', 'credit-status'] } },
    ],
    agentPrompts: [
      prompt('refresh', loc('Bring every customer up to date', '把每家客户的欠款更新一遍'),
        skillBody('Recompute what each customer owes, how much is past terms and the oldest late days from its open invoices, and update those three fields. Do not touch terms, credit limits or shipping status.', '按每家客户没收清的应收单，重算现在欠多少、已逾期多少、最久逾期几天，只更新这三项。账期、额度、发货状态一律不动。')),
      prompt('stop-list', loc('Who should we think about stopping?', '哪些客户该考虑停发货'),
        skillBody('List customers more than 60 days late or over their credit limit who are still shipped to, with the money, the oldest invoice and their last promise. This is a list for people to decide on; change nothing.', '列出逾期超过 60 天或超过信用额度、但还在正常发货的客户，附金额、最老的那张单和最近一次承诺。只给人做决定用，不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'invoices',
    slug: slug('invoices'),
    name: both('Invoices', '应收单'),
    localizedName: loc('Invoices', '应收单'),
    description: 'One row per bill a customer has to pay: amount, when it was issued and fell due, what has been paid, the latest promise to pay, and any dispute. 客户要付的每一笔一行：金额、开单日、到期日、已收多少、最近一次答应哪天付、有没有争议。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Invoice', '应收单', 'text', {}, true),
      field('customer', 'Customer', '客户', 'relation', relation(slug('customers'))),
      field('amount', 'Amount', '金额', MONEY),
      field('issued-on', 'Issued', '开单日', 'date'),
      field('due-on', 'Due', '到期日', 'date'),
      field('paid', 'Paid', '已收', MONEY),
      field('status', 'Status', '状态', 'select', choices(['open', 'Unpaid', '未收', 'warning'], ['part-paid', 'Part paid', '收了一部分', 'accent'], ['paid', 'Paid', '已收清', 'positive'], ['disputed', 'Disputed', '有争议', 'danger'], ['written-off', 'Written off', '已核销'])),
      field('promised-on', 'Promised to pay on', '答应哪天付', 'date'),
      field('promised-amount', 'Promised amount', '答应付多少', MONEY),
      field('dispute', 'What is disputed', '争议什么', 'longtext'),
    ],
    views: [
      { slug: 'by-due', name: both('Oldest due first', '到期早的在前'), description: 'Every invoice, oldest due date first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'due-on', direction: 'asc' }], visibleFieldSlugs: ['title', 'customer', 'amount', 'paid', 'due-on', 'status', 'promised-on'] } },
      { slug: 'disputed', name: both('Disputed', '有争议的'), description: 'Invoices the customer disputes', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'disputed' }], sorts: [{ fieldSlug: 'due-on', direction: 'asc' }], visibleFieldSlugs: ['title', 'customer', 'amount', 'due-on', 'dispute'] } },
    ],
    agentPrompts: [
      prompt('match', loc('Match this week’s payments', '把这周的到账对上'),
        skillBody('Read this week’s bank receipts, match each one to the invoice it pays by customer and amount, and update `paid` and `status`. A receipt you cannot match goes in a list for Finance; never guess.', '读这周的银行到账，按客户和金额对到它付的那张应收单，更新「已收」和「状态」。对不上的到账单独列给财务，不要猜。')),
      prompt('aging', loc('Show me the aging', '看一下账龄'),
        skillBody('Group the money still owed into not yet due, 1–30, 31–60, 61–90 and over 90 days late, with the total and the number of invoices in each, and the three largest invoices over 60 days. Change nothing.', '把没收回的钱按未到期、逾期 1–30 天、31–60 天、61–90 天、90 天以上分组，写出每组金额和单数，再列出逾期超过 60 天最大的三张。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'chases',
    slug: slug('chases'),
    name: both('Chases', '催收记录'),
    localizedName: loc('Chases', '催收记录'),
    description: 'One row per time somebody asked a customer for money, or a message the agent drafted for a person to send: what the customer said, what they promised, whether they kept it, and what comes next. 每联系一次客户要钱记一行，或者是 Agent 起草、等人发出的一条：客户怎么说、答应了什么、做到没有、下一步。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Chase', '催收', 'text', {}, true),
      field('customer', 'Customer', '客户', 'relation', relation(slug('customers'))),
      field('invoice', 'Invoice', '应收单', 'relation', relation(slug('invoices'))),
      field('status', 'Status', '状态', 'select', choices(['draft', 'Drafted, not sent', '草稿未发', 'warning'], ['done', 'Done', '已联系', 'positive'])),
      field('on', 'Date', '日期', 'date'),
      field('by', 'By', '谁联系的', 'text'),
      field('channel', 'How', '方式', 'select', choices(['phone', 'Phone', '电话'], ['wechat', 'WeChat', '微信'], ['email', 'Email', '邮件'], ['visit', 'Visit', '上门'], ['letter', 'Letter', '催款函', 'warning'])),
      field('said', 'What they said', '客户怎么说', 'longtext'),
      field('message', 'Message drafted', '起草的消息', 'longtext'),
      field('promised-on', 'Promised to pay on', '答应哪天付', 'date'),
      field('promised-amount', 'Promised amount', '答应付多少', MONEY),
      field('kept', 'Kept?', '做到了吗', 'select', choices(['kept', 'Kept', '做到了', 'positive'], ['partly', 'Paid part of it', '只付了一部分', 'warning'], ['broken', 'Not kept', '没做到', 'danger'])),
      field('next-step', 'Next step', '下一步', 'text'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every chase, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'on', direction: 'desc' }], visibleFieldSlugs: ['title', 'customer', 'channel', 'status', 'on', 'promised-on', 'kept'] } },
      { slug: 'drafts', name: both('Waiting to be sent', '等人发的'), description: 'Messages the agent drafted', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'draft' }], sorts: [{ fieldSlug: 'on', direction: 'desc' }], visibleFieldSlugs: ['title', 'customer', 'channel', 'on'] } },
    ],
    agentPrompts: [
      prompt('draft', loc('Draft a reminder for this customer', '给这家客户起草一条催款'),
        skillBody('Draft one polite, specific message for the customer I name: which invoices, how much, how late, and their last promise if they made one. Save it as a draft for the salesperson to send. No threats, no legal wording, and do not send it.', '给我说的客户起草一条客气、具体的消息：哪几张单、多少钱、逾期多久，如果之前答应过就提一句。存成草稿，由负责销售自己发。不威胁、不写法律措辞，也不要替人发出去。')),
      prompt('log', loc('Log what the customer told me', '记下客户刚才说的'),
        skillBody('Record the contact I describe in my words: who, how, what they said, and any date and amount they promised. Copy the promise onto the invoice it is for.', '用我的原话记下这次联系：谁、怎么联系的、客户怎么说、答应了哪天付多少。把这个承诺同步到对应的应收单上。')),
      prompt('promises', loc('Check yesterday’s promises', '查一下昨天到期的承诺'),
        skillBody('For every promise whose date has passed and is not yet marked, compare it with what reached the bank and set Kept, Paid part of it or Not kept. Then list the ones not kept.', '把日期已过、还没标结果的承诺，逐条和银行到账对一遍，标上做到了、只付了一部分或没做到，然后列出没做到的。')),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: both('Weekly Reviews', '回款周报'),
    localizedName: loc('Weekly Reviews', '回款周报'),
    description: 'One page every Monday: what is owed, what is late, what came in, which promises were broken and what needs a decision. 每周一一页：欠多少、逾期多少、收回多少、谁没兑现、哪些要人拍板。',
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Review', '周报', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(['draft', 'Draft', '草稿', 'warning'], ['final', 'Final', '定稿', 'positive'])),
      field('day', 'Day', '日期', 'date'),
      field('owed', 'Owed', '应收合计', MONEY),
      field('overdue', 'Past terms', '已逾期', MONEY),
      field('over-90', 'Over 90 days', '超过 90 天', MONEY),
      field('collected', 'Collected last week', '上周收回', MONEY),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Page', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every review, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'day', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'day', 'owed', 'overdue', 'collected'] } },
    ],
    agentPrompts: [
      prompt('write', loc('Write this week’s review', '写这周的回款周报'),
        skillBody('Write one page under 250 words: what is owed and how much is late, by aging bucket; what came in last week; promises not kept; customers over 90 days or over their limit, and what someone has to decide about each. Plain numbers, no adjectives.', '写一页，400 字以内：欠多少、逾期多少，按账龄分；上周收回多少；谁答应了没做到；超过 90 天或超额度的客户，每家要谁拍什么板。只写数字，不写形容词。')),
      prompt('compare', loc('Compare with last week', '和上周比一比'),
        skillBody('Compare this review with the last one: what got better, what got worse and which customer moved the most. Change nothing.', '把这周和上周比：哪里好了、哪里差了、哪家客户变化最大。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('who-owes', loc('Who owes us money, and how late?', '谁欠我们钱，欠了多久'),
    skillBody('Answer in a few lines: the total owed, how much is past terms, how much is over 90 days, then the five customers with the most money past terms, each with the oldest late days and their last promise. Change nothing.', '几行话回答：一共欠多少、过了账期多少、超过 90 天多少；再列逾期金额最多的五家客户，每家写最久逾期几天和最近一次承诺。不要修改任何记录。'), 'read-only'),
  prompt('monday', loc('Run the Monday round', '跑一遍周一的流程'),
    skillBody('Match last week’s receipts to invoices, mark the promises whose date has passed, bring every customer up to date, draft a reminder for each customer more than 30 days late with no promise, then write this week’s review. Send nothing.', '把上周到账对到应收单上；把日期已过的承诺标上结果；更新每家客户的欠款；给逾期超过 30 天又没答应付款的客户各起草一条催款；最后写这周的回款周报。什么都不要发出去。')),
  prompt('customer', loc('Tell me about one customer', '说说某一家客户'),
    skillBody('For the customer I name: what they owe by invoice, how late each is, every promise and whether it was kept, any dispute, and the salesperson. Change nothing.', '针对我说的客户：每张单欠多少、逾期多久、每次答应了什么做到没有、有没有争议、谁负责。不要修改任何记录。'), 'read-only'),
  prompt('add', loc('Add an invoice', '记一张新的应收单'),
    skillBody('Add the invoice I describe to the customer it belongs to, with the due date worked out from that customer’s terms unless I give one. If the customer is new, ask for its terms and credit limit first.', '把我说的应收单记到对应客户名下；除非我给了到期日，否则按这家客户的账期算。如果是新客户，先问清账期和信用额度。')),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Receivables',
  title: loc('Receivables', '应收回款'),
  description: 'Who owes the company money, how late it is, what each customer promised and whether they kept it. Aged by 30-day buckets, with a reminder drafted for every late customer and a weekly page.',
  localizedDescription: loc(
    'Who owes the company money, how late it is, what each customer promised and whether they kept it. Aged by 30-day buckets, with a reminder drafted for every late customer and a weekly page.',
    '谁欠公司钱、欠了多久、每家答应哪天付、做到没有。按 30 天一档算账龄；Agent 核对到账、起草催款消息，由销售发出；停不停发货、额度怎么调，由人决定。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#047857' },
  asOf: '2026-12-21',
  currency: 'CNY',
  // Aging buckets, by days past the due date. Each is the last day it covers.
  buckets: [30, 60, 90],
  // Shipping is worth a decision past this many days late, or over the credit limit.
  stopAfter: 60,
  // Over 90 days late, or this many broken promises, is a possible bad debt.
  brokenPromises: 2,
  folder: { name: 'Receivables', slug: APP, description: 'Who owes money, how late, and what each customer promised. 谁欠钱、欠多久、答应了什么。' },
  airApp: { name: 'Receivables', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side sort.
  sources: [
    { key: 'customers', base: 'customers', limit: 50 },
    { key: 'invoices', base: 'invoices', limit: 50, sort: { fieldSlug: 'due-on', fieldType: 'date', direction: 'asc' } },
    { key: 'chases', base: 'chases', limit: 50, sort: { fieldSlug: 'on', fieldType: 'date', direction: 'desc' } },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'day', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Who owes, how late, what they promised', '谁欠钱、欠多久、答应了什么'),
    detail_modes: { customers: 'page', invoices: 'split', chases: 'split', reviews: 'split' },
    icons: { customers: 'folder-kanban', invoices: 'file-text', chases: 'git-merge', reviews: 'badge-check' },
    no_owner: ['reviews'],
    money: ['credit-limit', 'owed', 'overdue', 'amount', 'paid', 'promised-amount', 'over-90', 'collected'],
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. An agent matches payments, keeps the aging current and drafts reminders. It never sends a message, never threatens a customer, never changes terms or credit limits, never stops shipping and never writes a debt off.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。Agent 只对到账、更新账龄、起草催款；不替人发消息，不威胁客户，不改账期和额度，不停发货，不核销坏账。',
  ),
};
