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
  `Read the \`busa-tool-stack\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-tool-stack\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-tool-stack';
const slug = (key) => `${APP}-${key}`;

const bases = [
  {
    key: 'tools',
    slug: slug('tools'),
    name: 'Tools',
    localizedName: loc('Tools', '工具订阅'),
    description: 'Every paid tool and API the company uses: the plan, who owns it, how it bills, seats paid and seats used in the last 30 days, the monthly cost, the budget for usage-billed APIs, the renewal date and the notice period to cancel.',
    localizedDescription: loc('Every paid tool and API the company uses: the plan, who owns it, how it bills, seats paid and seats used in the last 30 days, the monthly cost, the budget for usage-billed APIs, the renewal date and the notice period to cancel.', '公司在用的每一个付费工具和 API：套餐、谁负责、怎么计费、买了多少席位、近 30 天用了多少、每月成本、按用量计费的 API 的预算、续费日期和取消需要提前多少天通知。'),
    readLimit: 50,
    primary: 'name',
    status: 'status',
    fields: [
      field('name', 'Tool', '工具', 'text', {}, true),
      field('category', 'Category', '类别', 'select', choices(
        ['ai', 'AI assistants', 'AI 助手', 'accent'],
        ['ai-api', 'AI APIs', 'AI API', 'accent'],
        ['dev', 'Engineering', '研发'],
        ['design', 'Design', '设计'],
        ['sales', 'Sales', '销售'],
        ['marketing', 'Marketing', '市场'],
        ['productivity', 'Productivity', '协作办公'],
        ['security', 'Security', '安全'],
      )),
      field('plan', 'Plan', '套餐', 'text'),
      field('owner', 'Owner', '负责人', 'text'),
      field('billing', 'Billing', '计费方式', 'select', choices(
        ['monthly', 'Monthly', '按月'],
        ['annual', 'Annual', '按年', 'accent'],
        ['usage', 'Usage', '按用量', 'warning'],
      )),
      field('seats-paid', 'Seats paid', '已买席位', 'number'),
      field('seats-active', 'Seats used, 30 days', '近 30 天在用席位', 'number'),
      field('monthly-cost', 'Monthly cost ($)', '每月成本（美元）', 'number'),
      field('monthly-budget', 'Monthly budget ($)', '月预算（美元）', 'number'),
      field('renewal-date', 'Renews', '续费日期', 'date'),
      field('auto-renew', 'Auto-renews', '自动续费', 'select', choices(
        ['yes', 'Yes', '是', 'warning'],
        ['no', 'No', '否'],
      )),
      field('notice-days', 'Notice to cancel (days)', '取消需提前（天）', 'number'),
      field('overlap-group', 'Does the same job as', '功能重叠组', 'text'),
      field('status', 'Status', '状态', 'select', choices(
        ['trial', 'Trial', '试用', 'accent'],
        ['active', 'Active', '在用', 'positive'],
        ['cancelling', 'Cancelling', '取消中', 'warning'],
        ['cancelled', 'Cancelled', '已取消'],
      )),
      field('summary', 'Latest word', '最新情况', 'longtext'),
    ],
    views: [
      { slug: 'by-renewal', name: 'By renewal', description: 'Active tools, soonest renewal first', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'active' }], sorts: [{ fieldSlug: 'renewal-date', direction: 'asc' }], visibleFieldSlugs: ['name', 'owner', 'billing', 'monthly-cost', 'renewal-date', 'notice-days', 'auto-renew'] } },
      { slug: 'all', name: 'All tools', description: 'Every tool, with seats and cost', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'monthly-cost', direction: 'desc' }], visibleFieldSlugs: ['name', 'category', 'owner', 'seats-paid', 'seats-active', 'monthly-cost', 'status'] } },
    ],
    agentPrompts: [
      prompt('review-tool', loc('Should we keep this tool?', '这个工具还要不要续'),
        skillBody('For the tool I name, give its cost per month and per year, seats paid against seats used, the cost of the idle seats, any other tool doing the same job, the renewal date and the last day to give notice, and recommend renew, downsize, switch or cancel with the saving. Do not change anything.', '针对我说的工具，给出每月和每年的成本、已买和在用席位、闲置席位的成本、有没有别的工具做同样的事、续费日期和最晚通知日，并建议续、减席位、换还是取消，附能省多少钱。不要修改任何记录。'), 'read-only'),
      prompt('add-tool', loc('Add a tool to the stack', '把一个工具加进清单'),
        skillBody('Record the tool I describe: category, plan, owner, billing, seats, monthly cost, renewal date, auto-renew and notice period. Ask for anything missing; never guess a price.', '把我描述的工具记下来：类别、套餐、负责人、计费方式、席位、每月成本、续费日期、是否自动续费和通知期。缺什么就问我；不要猜价格。')),
    ],
  },
  {
    key: 'charges',
    slug: slug('charges'),
    name: 'Charges',
    localizedName: loc('Charges', '扣费记录'),
    description: 'Every charge the billing agent found on the company cards and invoices: amount, date, card, and the tool it belongs to — or none, when nobody has recognised it yet.',
    localizedDescription: loc('Every charge the billing agent found on the company cards and invoices: amount, date, card, and the tool it belongs to — or none, when nobody has recognised it yet.', '账单 Agent 在公司卡和发票里找到的每一笔扣费：金额、日期、哪张卡，以及属于哪个工具——还没人认领的就空着。'),
    readLimit: 50,
    primary: 'title',
    status: 'writer',
    fields: [
      field('title', 'Charge', '扣费', 'text', {}, true),
      field('tool', 'Tool', '工具', 'relation', relation(slug('tools'))),
      field('charged-on', 'Date', '日期', 'date'),
      field('amount', 'Amount ($)', '金额（美元）', 'number'),
      field('covers', 'Covers', '覆盖周期', 'select', choices(
        ['month', 'One month', '一个月'],
        ['year', 'One year', '一年', 'accent'],
      )),
      field('card', 'Card', '扣款卡', 'text'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('writer', 'Writer', '写入方', 'select', choices(
        ['agent', 'Agent', 'Agent', 'accent'],
        ['person', 'Person', '人'],
      )),
      field('notes', 'Notes', '备注', 'longtext'),
      field('source-url', 'Source link', '来源链接', 'url'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every charge, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'charged-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'tool', 'amount', 'charged-on', 'card'] } },
    ],
    agentPrompts: [
      prompt('sync-charges', loc('Read this month’s charges', '读本月的扣费'),
        skillBody('Read the company cards and vendor invoices since the last sync. Write one charge per line with the amount, date, card and what it covers, link it to its tool, and update the tool’s monthly cost. A charge you cannot match goes in with no tool — never guess which tool it is.', '读取上次同步以来的公司卡和供应商发票。每一笔扣费写一行，附金额、日期、扣款卡和覆盖周期，关联到对应工具，并更新工具的每月成本。对不上的扣费不挂工具——不要猜是哪个工具。')),
      prompt('unknown', loc('Which charges has nobody recognised?', '哪些扣费没人认领'),
        skillBody('List the charges with no tool, newest first, with the card and what the merchant name suggests. Do not change anything.', '列出没有关联工具的扣费，新的在前，附扣款卡和商户名透露的信息。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'decisions',
    slug: slug('decisions'),
    name: 'Renewal Decisions',
    localizedName: loc('Renewal Decisions', '续费决定'),
    description: 'What to do with a tool before it renews: renew, downsize, switch or cancel, the saving a year, the last day to act, and who decides.',
    localizedDescription: loc('What to do with a tool before it renews: renew, downsize, switch or cancel, the saving a year, the last day to act, and who decides.', '工具续费之前怎么处理：续、减席位、换还是取消，一年能省多少，最晚哪天要动手，谁来决定。'),
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Decision', '决定', 'text', {}, true),
      field('tool', 'Tool', '工具', 'relation', relation(slug('tools'))),
      field('action', 'Action', '处理方式', 'select', choices(
        ['renew', 'Renew', '续费', 'positive'],
        ['downsize', 'Downsize', '减席位', 'accent'],
        ['switch', 'Switch', '更换', 'warning'],
        ['cancel', 'Cancel', '取消', 'danger'],
      )),
      field('status', 'Status', '状态', 'select', choices(
        ['proposed', 'Proposed', '已提议', 'warning'],
        ['approved', 'Approved', '已批准', 'accent'],
        ['done', 'Done', '已完成', 'positive'],
        ['rejected', 'Rejected', '已否决'],
      )),
      field('saving-per-year', 'Saving a year ($)', '每年节省（美元）', 'number'),
      field('act-by', 'Act by', '最晚动手', 'date'),
      field('owner', 'Decides', '决定人', 'text'),
      field('proposed-by', 'Proposed by', '提议者', 'text'),
      field('reason', 'Why', '理由', 'longtext'),
    ],
    views: [
      { slug: 'by-date', name: 'By act-by date', description: 'Every decision, soonest deadline first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'act-by', direction: 'asc' }], visibleFieldSlugs: ['title', 'tool', 'action', 'status', 'saving-per-year', 'act-by'] } },
    ],
    agentPrompts: [
      prompt('propose', loc('Propose what to do with a tool before it renews', '在续费前给一个工具提处理建议'),
        skillBody('For the tool I name, propose one decision: renew, downsize, switch or cancel, the saving a year, the act-by date (the last day to give notice), the owner who decides, and the reason with the numbers. Never cancel, downsize or buy anything yourself.', '针对我说的工具提一条决定：续、减席位、换还是取消，每年能省多少，最晚动手日（最晚通知日），由谁决定，以及附数字的理由。不要自己取消、减席位或购买任何东西。')),
      prompt('due', loc('Which decisions are due in the next two weeks?', '未来两周哪些决定到期'),
        skillBody('List decisions not done whose act-by date is in the next 14 days, soonest first, with the owner and the saving. Do not change anything.', '列出 14 天内到最晚动手日、且还没完成的决定，最近的在前，附决定人和节省金额。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: 'Stack Reviews',
    localizedName: loc('Stack Reviews', '工具月报'),
    description: 'The monthly tool-stack review an agent writes from the records above: spend, idle seats, notices closing, APIs over budget, charges nobody recognised, savings on the table.',
    localizedDescription: loc('The monthly tool-stack review an agent writes from the records above: spend, idle seats, notices closing, APIs over budget, charges nobody recognised, savings on the table.', 'Agent 每月根据以上记录写的工具月报：总花费、闲置席位、快到期的通知期、超预算的 API、没人认领的扣费、可以省下的钱。'),
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Review', '月报', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(
        ['draft', 'Draft', '草稿', 'warning'],
        ['final', 'Final', '定稿', 'positive'],
      )),
      field('period-start', 'From', '开始', 'date'),
      field('period-end', 'To', '结束', 'date'),
      field('headline', 'Headline', '一句话结论', 'text'),
      field('monthly-spend', 'Monthly spend ($)', '每月花费（美元）', 'number'),
      field('idle-cost', 'Idle seats per month ($)', '闲置席位每月（美元）', 'number'),
      field('savings-proposed', 'Savings on the table a year ($)', '待落实节省每年（美元）', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Review', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: 'Latest first', description: 'Every review, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'period-end', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'period-end', 'monthly-spend', 'headline'] } },
    ],
    agentPrompts: [
      prompt('write-review', loc('Write this month’s stack review', '写本月的工具月报'),
        skillBody('Write the review for last month from the tools, charges and decisions: a one-line headline, total monthly spend and the change, idle seats and what they cost, notices closing in the next 30 days, APIs over budget, charges nobody recognised, tools doing the same job, and the savings proposed and approved. Save it as a draft.', '根据工具、扣费和决定写上个月的月报：一句话结论、每月总花费及变化、闲置席位及成本、30 天内到期的通知期、超预算的 API、没人认领的扣费、功能重叠的工具，以及已提议和已批准的节省。保存为草稿。')),
      prompt('compare-months', loc('What changed since last month?', '和上个月比有什么变化'),
        skillBody('Compare the two latest reviews and the charges and decisions between them. Do not change anything.', '对比最近两份月报及期间的扣费和决定。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('ask-stack', loc('Where are we wasting money on tools?', '我们在工具上浪费了多少钱'),
    skillBody('Answer as the head of operations: total monthly spend, idle seats and what they cost, charges nobody recognised, notices closing in the next 14 days with no decision, APIs over budget, tools doing the same job, and the savings already proposed. Each with its owner. Keep it to one screen. Do not change anything.', '以运营负责人的口吻回答：每月总花费、闲置席位及成本、没人认领的扣费、14 天内到期且没有决定的通知期、超预算的 API、功能重叠的工具，以及已经提议的节省。每条附负责人。控制在一屏以内。不要修改任何记录。'), 'read-only'),
  prompt('monthly-sync', loc('Run this month’s billing and seat sync', '跑本月账单和席位同步'),
    skillBody('Read the company cards, vendor invoices and each tool’s admin panel. Write every new charge, update each tool’s monthly cost, seats paid and seats used in the last 30 days, and propose a decision for any tool whose notice period closes in the next 30 days. Never cancel, downsize or buy anything.', '读取公司卡、供应商发票和每个工具的管理后台。写入每一笔新扣费，更新每个工具的每月成本、已买席位和近 30 天在用席位，并给 30 天内到期通知期的工具提一条决定。不要取消、减席位或购买任何东西。')),
  prompt('write-review', loc('Write this month’s stack review', '写本月的工具月报'),
    skillBody('Write the review for last month: headline, spend, idle seats, notices closing, APIs over budget, unrecognised charges, overlaps and savings. Save it as a draft.', '写上个月的月报：一句话结论、花费、闲置席位、快到期的通知期、超预算的 API、没人认领的扣费、重叠和节省。保存为草稿。')),
  prompt('cancel-list', loc('What can we cancel this month?', '这个月能取消什么'),
    skillBody('List the tools where cancelling or downsizing saves the most a year, with the last day to give notice and who decides. Do not change anything.', '列出取消或减席位一年能省最多的工具，附最晚通知日和决定人。不要修改任何记录。'), 'read-only'),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Tool Stack',
  title: loc('Tool Stack', '工具订阅'),
  description: 'Every paid tool and AI API the company uses, with seats, cost and renewal dates kept current by a billing agent — and the money leaking out: idle seats, renewals about to roll over, APIs over budget, charges nobody recognises.',
  localizedDescription: loc(
    'Every paid tool and AI API the company uses, with seats, cost and renewal dates kept current by a billing agent — and the money leaking out: idle seats, renewals about to roll over, APIs over budget, charges nobody recognises.',
    '公司在用的每个付费工具和 AI API，席位、成本和续费日期由账单 Agent 保持最新——并标出漏掉的钱：闲置席位、快要自动续费的、超预算的 API、没人认领的扣费。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#16a34a' },
  asOf: '2026-12-07',
  // A notice period closing within this many days needs a decision now.
  noticeWindowDays: 14,
  // A tool with this share of its seats idle, costing at least this much a month, is flagged.
  idleShare: 0.25,
  idleMinCost: 100,
  // A charge with no tool, found within this many days, is flagged.
  unknownChargeDays: 60,
  folder: { name: 'Tool Stack', slug: APP, description: 'Every paid tool and AI API the company uses, the charges a billing agent finds on the company cards, and the renewal decisions people make before each tool rolls over.' },
  airApp: { name: 'Tool Stack', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side
  // sort, so a desk with years of charges still opens on the current rows.
  sources: [
    { key: 'tools', base: 'tools', limit: 50, sort: { fieldSlug: 'renewal-date', fieldType: 'date', direction: 'asc' } },
    { key: 'charges', base: 'charges', limit: 50, sort: { fieldSlug: 'charged-on', fieldType: 'date', direction: 'desc' } },
    { key: 'decisions', base: 'decisions', limit: 50, sort: { fieldSlug: 'act-by', fieldType: 'date', direction: 'asc' } },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'period-end', fieldType: 'date', direction: 'desc' } },
  ],
  // Overview counts and sums asked of the server once a table outgrows the loaded page.
  totals: [
    { base: 'tools', by: 'status', sums: ['monthly-cost'] },
    { base: 'decisions', by: 'status', sums: ['saving-per-year'] },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count', 'records.groupBy'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Every tool: a cost, an owner, a renewal date', '每个工具：有成本、有负责人、有续费日'),
    detail_modes: { tools: 'page', charges: 'split', decisions: 'split', reviews: 'split' },
    recentDays: 7,
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. People buy, cancel, downsize and renew every tool and hold every card; an agent reads charges and seat usage and proposes.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。每个工具的购买、取消、减席位和续费，以及每张公司卡，都由人来管；Agent 只读取扣费和席位使用情况并提出建议。',
  ),
};
