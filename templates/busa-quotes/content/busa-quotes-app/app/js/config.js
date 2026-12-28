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
  `Read the \`busa-quotes\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-quotes\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-quotes';
const slug = (key) => `${APP}-${key}`;
const MONEY = 'number';

const LEVELS = choices(['salesperson', 'Salesperson', '销售自己定', 'positive'], ['sales-head', 'Sales head', '销售总监', 'warning'], ['owner', 'Owner', '老板', 'danger']);

const bases = [
  {
    key: 'products',
    slug: slug('products'),
    name: both('Price List', '价目表'),
    localizedName: loc('Price List', '价目表'),
    description: 'One row per product sold to business customers: list price, what it costs now, and the floor price nobody goes under without asking. 卖给企业客户的每个产品一行：目录价、现在的成本、不问人不能低于的底价。',
    readLimit: 50,
    primary: 'name',
    status: 'status',
    fields: [
      field('name', 'Product', '产品', 'text', {}, true),
      field('sku', 'SKU', '货号', 'text'),
      field('list-price', 'List price', '目录价', MONEY),
      field('unit-cost', 'Cost now', '现在的成本', MONEY),
      field('floor-price', 'Floor price', '底价', MONEY),
      field('previous-cost', 'Cost before', '之前的成本', MONEY),
      field('cost-changed-on', 'Cost changed on', '成本变动日期', 'date'),
      field('status', 'Status', '状态', 'select', choices(['selling', 'On sale', '在售', 'positive'], ['stopped', 'No longer quoted', '不再报价'])),
      field('note', 'Note', '说明', 'longtext'),
    ],
    views: [
      { slug: 'by-price', name: both('Highest price first', '价高的在前'), description: 'Every product by list price', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'list-price', direction: 'desc' }], visibleFieldSlugs: ['name', 'sku', 'list-price', 'unit-cost', 'floor-price', 'cost-changed-on', 'status'] } },
    ],
    agentPrompts: [
      prompt('cost-change', loc('A cost changed. Which quotes does it touch?', '成本变了，影响哪些报价'),
        skillBody('Record the new cost I give you, keep the old one in `previous-cost` with the date, then list every quote not yet won or lost that was priced on the old cost, with its margin before and after. Do not change any price or floor price.', '记下我给的新成本，把旧成本和日期留在「之前的成本」里，再列出所有还没成交也没丢单、按旧成本报的报价，写出毛利率前后各是多少。不要改任何售价和底价。')),
      prompt('floor-check', loc('Is any floor price too low?', '有没有底价定低了'),
        skillBody('For each product, work out the margin at its floor price from the cost now, and list the ones under the owner’s line. Change nothing; people set floor prices.', '按现在的成本算每个产品卖到底价时的毛利率，列出低于「要老板批」那条线的。底价由人定，不要修改。'), 'read-only'),
    ],
  },
  {
    key: 'quotes',
    slug: slug('quotes'),
    name: both('Quotes', '报价单'),
    localizedName: loc('Quotes', '报价单'),
    description: 'One row per quote to a customer: how much, how far under list, what margin is left, whose approval it needs, who gave it, and how it ended. 给客户的每份报价一行：多少钱、比目录价低多少、还剩多少毛利、该谁批、谁批的、最后成没成。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Quote', '报价', 'text', {}, true),
      field('customer', 'Customer', '客户', 'text'),
      field('salesperson', 'Salesperson', '负责销售', 'text'),
      field('version', 'Version', '第几版', 'number'),
      field('status', 'Status', '状态', 'select', choices(['draft', 'Draft', '草稿'], ['waiting', 'Waiting for approval', '等审批', 'warning'], ['approved', 'Approved, not sent', '已批未发', 'accent'], ['sent', 'With the customer', '客户在看', 'accent'], ['won', 'Won', '成交', 'positive'], ['lost', 'Lost', '丢单', 'danger'])),
      field('quoted-on', 'Quoted on', '报价日', 'date'),
      field('valid-until', 'Valid until', '有效到', 'date'),
      field('total', 'Total', '总价', MONEY),
      field('cost', 'Cost when quoted', '报价时的成本', MONEY),
      field('discount', 'Under list', '比目录价低', 'number'),
      field('margin', 'Margin', '毛利率', 'number'),
      field('below-floor', 'Lines below floor', '低于底价的行数', 'number'),
      field('approver', 'Needs approval from', '该谁批', 'select', LEVELS),
      field('reason-asked', 'Why this price', '报价理由', 'longtext'),
      field('decided-by', 'Approved by', '谁批的', 'text'),
      field('decided-on', 'Approved on', '哪天批的', 'date'),
      field('decision', 'What was decided', '怎么批的', 'longtext'),
      field('closed-on', 'Won or lost on', '成交或丢单日', 'date'),
      field('outcome', 'What the customer said', '客户怎么说', 'longtext'),
    ],
    views: [
      { slug: 'waiting', name: both('Waiting for approval', '等审批的'), description: 'Quotes somebody has to decide', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'waiting' }], sorts: [{ fieldSlug: 'quoted-on', direction: 'asc' }], visibleFieldSlugs: ['title', 'salesperson', 'total', 'discount', 'margin', 'below-floor', 'approver', 'reason-asked'] } },
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every quote, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'quoted-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'salesperson', 'total', 'discount', 'margin', 'approver', 'valid-until'] } },
    ],
    agentPrompts: [
      prompt('draft', loc('Draft a quote for this customer', '给这家客户起草一份报价'),
        skillBody('Ask for the customer, products and quantities if I have not said them. Price each line from the price list and what this customer paid last time, work out discount and margin, and say whose approval it needs. Save it as a draft; do not send it.', '我没说清客户、产品和数量就先问。每行按价目表和这家客户上次的成交价来定，算出折扣和毛利率，写明该谁批。存成草稿，不要发出去。')),
      prompt('ask', loc('Prepare this quote for approval', '把这份报价整理好送审'),
        skillBody('Recompute the quote from its lines, write in plain words why it needs approval — lines below floor, discount, margin, the last price — and the salesperson’s reason, then set it to waiting. If the reason is missing, ask for it. Do not approve anything.', '按明细重算这份报价，用大白话写清为什么要审批：哪几行低于底价、折扣多少、毛利率多少、上次成交价，以及销售给的理由，再把状态改成等审批。没有理由就先问。不要替人批。')),
      prompt('last-price', loc('What did we charge them last time?', '上次给他们什么价'),
        skillBody('For the customer I name, list each product they have bought, the last price they paid, the date and the margin at that price. Change nothing.', '针对我说的客户，列出买过的每个产品、上次成交价、日期和当时的毛利率。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'lines',
    slug: slug('lines'),
    name: both('Quote Lines', '报价明细'),
    localizedName: loc('Quote Lines', '报价明细'),
    description: 'One row per product on a quote: how many, at what price, with the list price and cost as they were on the day. 报价单上的每个产品一行：数量、单价，以及报价当天的目录价和成本。',
    readLimit: 50,
    primary: 'title',
    status: '',
    fields: [
      field('title', 'Line', '明细', 'text', {}, true),
      field('quote', 'Quote', '报价单', 'relation', relation(slug('quotes'))),
      field('product', 'Product', '产品', 'relation', relation(slug('products'))),
      field('qty', 'Quantity', '数量', 'number'),
      field('price', 'Quoted price', '报价', MONEY),
      field('list-price', 'List price that day', '当天目录价', MONEY),
      field('unit-cost', 'Cost that day', '当天成本', MONEY),
      field('quoted-on', 'Quoted on', '报价日', 'date'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every line, newest quote first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'quoted-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'quote', 'product', 'qty', 'price', 'list-price', 'unit-cost'] } },
    ],
    agentPrompts: [
      prompt('below-floor', loc('Which lines are below the floor?', '哪些行低于底价'),
        skillBody('List every line on a quote not yet won or lost whose price is under the product’s floor price: quote, product, quoted price, floor price, the gap per piece and in total. Change nothing.', '列出还没成交也没丢单的报价里，单价低于底价的每一行：哪份报价、什么产品、报价、底价、每件差多少、一共差多少。不要修改任何记录。'), 'read-only'),
      prompt('add', loc('Add a line to a quote', '给报价加一行'),
        skillBody('Add the product and quantity I describe to the draft I name, copying today’s list price and cost onto the line, then recompute the quote’s totals and whose approval it needs. A quote already sent needs a new version first.', '把我说的产品和数量加到指定的草稿上，抄下当天的目录价和成本，再重算这份报价的合计和该谁批。已经发给客户的报价，要先出新版本。')),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: both('Weekly Reviews', '报价周报'),
    localizedName: loc('Weekly Reviews', '报价周报'),
    description: 'One page every Monday: what is quoted and at what margin, what waits for a decision, what was won and lost and why. 每周一一页：进行中的报价有多少、毛利率多少、哪些等人批、成了哪些、丢了哪些、为什么。',
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Review', '周报', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(['draft', 'Draft', '草稿', 'warning'], ['final', 'Final', '定稿', 'positive'])),
      field('day', 'Day', '日期', 'date'),
      field('open-total', 'Open quotes', '进行中的金额', MONEY),
      field('margin', 'Margin on open quotes', '进行中的毛利率', 'number'),
      field('waiting', 'Waiting for approval', '等审批的份数', 'number'),
      field('won', 'Won last week', '上周成交', MONEY),
      field('lost', 'Lost last week', '上周丢单', MONEY),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Page', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every review, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'day', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'day', 'open-total', 'margin', 'waiting', 'won', 'lost'] } },
    ],
    agentPrompts: [
      prompt('write', loc('Write this week’s review', '写这周的报价周报'),
        skillBody('Write one page under 250 words: open quotes and their margin; what waits for whom and why; quotes sent without the approval they needed; quotes whose cost went up or whose date has passed; what was won and lost last week and what the customer said. Plain numbers, no adjectives.', '写一页，400 字以内：进行中的报价多少、毛利率多少；等谁批、为什么；该批没批就发出去的；成本涨了或过了有效期的；上周成交和丢单各多少、客户怎么说。只写数字，不写形容词。')),
      prompt('discounts', loc('Who discounts the most?', '谁打折打得最多'),
        skillBody('By salesperson: money quoted, average discount and margin weighted by money, and how many quotes needed the owner. Say how many quotes each number rests on. Change nothing.', '按销售列：报了多少钱、按金额加权的平均折扣和毛利率、有几份要老板批。写明每个数字是几份报价算出来的。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('waiting', loc('What is waiting for approval?', '有哪些报价等审批'),
    skillBody('For each quote waiting: customer, total, discount, margin, lines below floor, whose approval it needs, the last price this customer paid and the salesperson’s reason. Largest first. Change nothing.', '每份等审批的报价写：客户、总价、折扣、毛利率、几行低于底价、该谁批、这家客户上次成交价、销售的理由。金额大的在前。不要修改任何记录。'), 'read-only'),
  prompt('new-quote', loc('Quote this for a customer', '给客户报个价'),
    skillBody('Draft the quote I describe from the price list and this customer’s last prices, work out discount and margin, and say whose approval it needs. Save it as a draft and send nothing.', '按价目表和这家客户上次成交价，起草我说的报价，算出折扣和毛利率，写明该谁批。存成草稿，什么都不要发出去。')),
  prompt('monday', loc('Run the Monday round', '跑一遍周一的流程'),
    skillBody('Recompute every open quote from its lines, list the ones whose cost went up or whose date has passed, list any that were sent without the approval they needed, then write this week’s review. Approve nothing and send nothing.', '按明细重算每份进行中的报价；列出成本涨了的、过了有效期的、该批没批就发出去的；最后写这周的报价周报。不要替人审批，也不要发任何东西。')),
  prompt('approve', loc('Record a decision on a quote', '记下一份报价的审批结果'),
    skillBody('Record the decision I give you in my words, with who decided and when, and move the quote to approved or back to draft. If I am not the person whose approval it needs, say so and do not record it as approved.', '用我的原话记下审批结果、谁批的、哪天批的，把报价改成已批，或者退回草稿。如果我不是该批的那个人，先说明，不要记成已批。')),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Quote Approvals',
  title: loc('Quote Approvals', '报价审批'),
  description: 'Every price quoted to a business customer, checked before it goes out: discount, margin, lines below the floor price and what the same customer paid last time. The agent drafts and works it out; people approve discounts and send.',
  localizedDescription: loc(
    'Every price quoted to a business customer, checked before it goes out: discount, margin, lines below the floor price and what the same customer paid last time. The agent drafts and works it out; people approve discounts and send.',
    '给企业客户报的每个价，发出去之前先算清：打了多少折、还剩多少毛利、哪几行低于底价、这家客户上次成交价。Agent 起草和核算；折扣由人批，报价由人发。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#1d4ed8' },
  asOf: '2026-12-28',
  currency: 'CNY',
  // Who may approve a price. A salesperson decides alone up to `discount` % under
  // list with at least `margin` % left and no line below its floor price; the
  // sales head up to the second pair; anything past that goes to the owner.
  approval: { salesperson: { discount: 10, margin: 30 }, 'sales-head': { discount: 20, margin: 22 } },
  folder: { name: 'Quote Approvals', slug: APP, description: 'Every price quoted, checked and approved before it goes out. 每个报价，算清、批过再发。' },
  airApp: { name: 'Quote Approvals', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side sort.
  sources: [
    { key: 'products', base: 'products', limit: 50 },
    { key: 'quotes', base: 'quotes', limit: 50, sort: { fieldSlug: 'quoted-on', fieldType: 'date', direction: 'desc' } },
    { key: 'lines', base: 'lines', limit: 50, sort: { fieldSlug: 'quoted-on', fieldType: 'date', direction: 'desc' } },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'day', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Checked and approved before it goes out', '算清、批过，再发给客户'),
    detail_modes: { products: 'split', quotes: 'page', lines: 'split', reviews: 'split' },
    icons: { products: 'boxes', quotes: 'file-text', lines: 'square-kanban', reviews: 'badge-check' },
    no_owner: ['products', 'reviews'],
    money: ['list-price', 'unit-cost', 'floor-price', 'previous-cost', 'price', 'total', 'cost', 'open-total', 'won', 'lost'],
    percent: ['discount', 'margin'],
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. An agent drafts quotes, works out discount and margin and compares with the last price. It never approves a discount, never sends a quote, and never changes a list price, a floor price or a price already with the customer.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。Agent 只起草报价、算折扣和毛利、对比上次成交价；不替人批折扣，不替人发报价，不改目录价和底价，也不改已经发给客户的价。',
  ),
};
