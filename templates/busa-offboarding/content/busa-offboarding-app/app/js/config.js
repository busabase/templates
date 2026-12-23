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
  `Read the \`busa-offboarding\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-offboarding\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-offboarding';
const slug = (key) => `${APP}-${key}`;
const YES_NO = choices(['yes', 'Yes', '是', 'positive'], ['no', 'Not yet', '还没有', 'warning']);
const KINDS = choices(
  ['customer', 'Customer', '客户', 'accent'], ['work', 'Open work', '在办的事', 'neutral'], ['access', 'Account or access', '账号权限', 'danger'],
  ['files', 'Files', '文件资料', 'neutral'], ['equipment', 'Equipment', '设备', 'neutral'], ['money', 'Advances and loans', '借款备用金', 'warning'],
);

const bases = [
  {
    key: 'leavers',
    slug: slug('leavers'),
    name: both('Leavers', '离职人员'),
    localizedName: loc('Leavers', '离职人员'),
    description: 'One row per person leaving: department, role, manager, the day notice was given and the last working day. No reason for leaving, no salary, no personal contact details. 每个要走的人一行：部门、岗位、直属负责人、提离职日期和最后工作日。不记离职原因、薪资和私人联系方式。',
    readLimit: 50,
    primary: 'name',
    status: 'status',
    fields: [
      field('name', 'Name', '姓名', 'text', {}, true),
      field('department', 'Department', '部门', 'text'),
      field('role', 'Role', '岗位', 'text'),
      field('manager', 'Manager', '直属负责人', 'text'),
      field('notice-on', 'Notice given', '提离职日期', 'date'),
      field('last-day', 'Last working day', '最后工作日', 'date'),
      field('status', 'Status', '状态', 'select', choices(['notice', 'Notice given', '已提离职', 'neutral'], ['handing-over', 'Handing over', '交接中', 'warning'], ['left', 'Left', '已离开', 'danger'], ['closed', 'Closed', '已办结', 'positive'])),
      field('customers', 'Customers they look after', '名下客户数', 'number'),
      field('note', 'Note', '说明', 'longtext'),
    ],
    views: [
      { slug: 'all', name: both('All', '全部'), description: 'Everyone leaving, latest last day first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'last-day', direction: 'desc' }], visibleFieldSlugs: ['name', 'department', 'role', 'manager', 'last-day', 'status'] } },
      { slug: 'handing-over', name: both('Handing over', '交接中'), description: 'Hand-overs still running', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'handing-over' }], sorts: [{ fieldSlug: 'last-day', direction: 'asc' }], visibleFieldSlugs: ['name', 'department', 'manager', 'last-day', 'status'] } },
    ],
    agentPrompts: [
      prompt('add-leaver', loc('Someone has given notice', '有人提离职了'),
        skillBody('Add the person I name with department, role, manager, notice date and last working day. Then draft their hand-over list from what they own: customers in the CRM, open work, every system account, shared files, equipment and any advance or petty cash. Ask the manager to fill in who takes each one.', '把我说的人加进来：部门、岗位、负责人、提离职日期、最后工作日。然后按他名下的东西起草交接清单：CRM 里的客户、在办的事、每个系统账号、共享文件、设备、借款和备用金。接手人请负责人来定。')),
      prompt('status', loc('Where is this hand-over?', '这个人交接到哪了'),
        skillBody('For the person I name, list what is done, what is waiting for the receiver to confirm, what is overdue and what has nobody to take it, with days to the last working day. Do not change anything.', '针对我说的人，列出：已交接的、等接手人确认的、超期的、还没人接的，以及离最后工作日还有几天。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'items',
    slug: slug('items'),
    name: both('Hand-over List', '交接清单'),
    localizedName: loc('Hand-over List', '交接清单'),
    description: 'One row per thing a leaver has to pass on: a customer, a piece of work, an account, files, equipment or money held. Who takes it, by when, whether they confirmed, and for accounts the day access was closed. 离职人要交出去的每一样东西一行：客户、在办的事、账号、文件、设备或借款备用金。谁接、哪天前、接手人确认没有；账号还要记哪天关掉。',
    readLimit: 50,
    primary: 'what',
    status: 'kind',
    fields: [
      field('what', 'What', '交接什么', 'text', {}, true),
      field('leaver', 'Leaver', '离职人', 'relation', relation(slug('leavers'))),
      field('kind', 'Kind', '类型', 'select', KINDS),
      field('to', 'Taken by', '接手人', 'text'),
      field('due-on', 'Due', '截止日期', 'date'),
      field('handed-on', 'Handed over', '交出日期', 'date'),
      field('confirmed', 'Receiver confirmed', '接手人确认', 'select', YES_NO),
      field('system', 'System', '系统', 'text'),
      field('revoked-on', 'Access closed', '权限关闭日期', 'date'),
      field('value', 'Money at stake', '涉及金额', 'number'),
      field('note', 'Note', '说明', 'longtext'),
    ],
    views: [
      { slug: 'all', name: both('All', '全部'), description: 'Every item, earliest due first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'due-on', direction: 'asc' }], visibleFieldSlugs: ['what', 'leaver', 'kind', 'to', 'due-on', 'confirmed'] } },
      { slug: 'access', name: both('Accounts', '账号权限'), description: 'Accounts and access, open ones first', type: 'table', config: { filters: [{ fieldSlug: 'kind', operator: 'equals', value: 'access' }], sorts: [{ fieldSlug: 'revoked-on', direction: 'asc' }], visibleFieldSlugs: ['what', 'leaver', 'system', 'due-on', 'revoked-on'] } },
    ],
    agentPrompts: [
      prompt('remind', loc('Remind whoever is behind', '提醒拖着的人'),
        skillBody('For every open item due within three days or already overdue, draft one short reminder to whoever has to act: the leaver to hand it over, the receiver to confirm, or the system owner to close access. Show me the drafts; send nothing.', '对三天内到期或已经超期的每一项，给该动手的人起草一句提醒：离职人去交、接手人去确认、系统管理员去关权限。草稿给我看，什么都不要发。')),
      prompt('accounts', loc('Which accounts are still open?', '哪些账号还没关'),
        skillBody('List every account or access of people who have already left that is not closed, with the system, the days since the last working day and who can close it. Do not change anything.', '列出已经离开的人还没关掉的账号权限：哪个系统、离开几天了、谁能关。不要修改任何记录。'), 'read-only'),
      prompt('confirm', loc('I have received this', '这一项我接到了'),
        skillBody('Mark the item I name as confirmed by me, with today’s date as the hand-over day if it has none.', '把我说的这一项标成接手人已确认；没写交出日期的，填今天。')),
    ],
  },
  {
    key: 'checks',
    slug: slug('checks'),
    name: both('After-leaving Checks', '离职后检查'),
    localizedName: loc('After-leaving Checks', '离职后检查'),
    description: 'Checks made after someone’s last day: logins on old accounts, money still being spent, customers and open orders that should have a new owner. 最后工作日之后做的检查：旧账号有没有人登录、有没有还在花钱的、客户和未完成订单有没有新负责人。',
    readLimit: 50,
    primary: 'check',
    status: 'result',
    fields: [
      field('check', 'Check', '检查项', 'text', {}, true),
      field('leaver', 'Leaver', '离职人', 'relation', relation(slug('leavers'))),
      field('on', 'Checked on', '检查日期', 'date'),
      field('result', 'Result', '结果', 'select', choices(['ok', 'Fine', '没问题', 'positive'], ['problem', 'Problem', '有问题', 'danger'])),
      field('by', 'Checked by', '谁查的', 'text'),
      field('found', 'What was found', '查到了什么', 'longtext'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every check, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'on', direction: 'desc' }], visibleFieldSlugs: ['check', 'leaver', 'on', 'result', 'by'] } },
    ],
    agentPrompts: [
      prompt('run-checks', loc('Run the after-leaving checks', '跑一遍离职后检查'),
        skillBody('For everyone whose last day has passed and whose hand-over is not closed, check each system’s login log for use of their account after that day, ads or subscriptions still spending under their name, and customers or open orders still assigned to them. Write one check per finding.', '对最后工作日已过、还没办结的人：查每个系统的登录记录，看旧账号那天之后有没有被用；看有没有挂在他名下还在花钱的广告或订阅；看客户和未完成订单是不是还挂在他名下。每查一样写一条。')),
      prompt('problems', loc('What went wrong after people left?', '人走以后出了哪些问题'),
        skillBody('List the checks marked as a problem in the last 90 days, what was found and whether the item behind it is now closed. Do not change anything.', '列出近 90 天结果为「有问题」的检查：查到了什么、背后那一项现在关没关。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: both('Weekly Reviews', '每周交接周报'),
    localizedName: loc('Weekly Reviews', '每周交接周报'),
    description: 'One page a week: who is leaving, what is still open, which accounts of people who left are still open and which customers have nobody. 每周一页：谁要走、还有什么没交、已离开的人哪些账号还开着、哪些客户没人接。',
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Review', '周报', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(['draft', 'Draft', '草稿', 'warning'], ['final', 'Final', '定稿', 'positive'])),
      field('week-end', 'Week ending', '周截止日', 'date'),
      field('handing-over', 'People handing over', '交接中人数', 'number'),
      field('open-items', 'Items open', '未完成项', 'number'),
      field('open-access', 'Accounts open after leaving', '离开后未关账号', 'number'),
      field('money-at-risk', 'Customers with nobody', '没人接的客户金额', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Page', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every review, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'week-end', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'week-end', 'open-items', 'open-access'] } },
    ],
    agentPrompts: [
      prompt('write-review', loc('Write this week’s review', '写本周交接周报'),
        skillBody('Write one page under 250 words: accounts still open after someone left, first; then customers with nobody to take them, by money; then each person handing over with what is left and days to go. Facts only, no judgement of anyone.', '写一页，400 字以内：先写离开后还开着的账号；再写没人接的客户，按金额排；然后每个交接中的人还剩什么、还有几天。只写事实，不评价任何人。')),
      prompt('compare', loc('Compare with last week', '和上周比'),
        skillBody('Compare the latest review with the one before: what closed, what is new, what has been open for both weeks. Do not change anything.', '把最新一期和上一期比：哪些办完了、哪些是新的、哪些两周都没动。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('today', loc('What needs doing on hand-overs today?', '今天交接上要处理什么'),
    skillBody('Answer in under a minute of reading: accounts still open after someone left, customers with nobody to take them, overdue items, then items waiting for the receiver to confirm, one line each with who acts. Do not change anything.', '一分钟能看完地回答：离开后还开着的账号、没人接的客户、超期的事项、等接手人确认的，一件一行，写清该谁动。不要修改任何记录。'), 'read-only'),
  prompt('start', loc('Start a hand-over', '开始一个人的交接'),
    skillBody('For the person I name, add them as a leaver and draft the full hand-over list from the CRM, the task tools, every system’s user list, shared drives, the equipment register and Finance’s open advances. Leave every receiver empty for the manager to fill in.', '针对我说的人：加为离职人员，并从 CRM、任务工具、各系统用户列表、共享盘、设备登记表、财务的借款记录里起草完整交接清单。接手人一律空着，由负责人来填。')),
  prompt('last-day', loc('It is their last day: what is left?', '今天最后一天，还差什么'),
    skillBody('For everyone whose last working day is today or tomorrow, list what is not handed over, the equipment and money not returned, and every account that must be closed at the end of the day with who closes it.', '对今天或明天是最后工作日的人：列出没交的、设备和借款没还的，以及当天下班必须关掉的每个账号、由谁来关。'), 'read-only'),
  prompt('close', loc('Close this hand-over', '这个人的交接办结'),
    skillBody('If every item of the person I name is done and the after-leaving checks found nothing open, set their status to closed. If anything is still open, list it instead and change nothing.', '如果我说的人每一项都办完了、离职后检查也没有遗留，把状态改成已办结。只要还有没办完的，就列出来，什么都不改。')),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Offboarding',
  title: loc('Offboarding', '离职交接'),
  description: 'When someone leaves, their customers, work in hand, accounts, files, equipment and money held each go to a named person by a date. Accounts are closed on the last day, and customers never end up with nobody.',
  localizedDescription: loc(
    'When someone leaves, their customers, work in hand, accounts, files, equipment and money held each go to a named person by a date. Accounts are closed on the last day, and customers never end up with nobody.',
    '有人离职，客户、在办的事、账号、文件、设备和借款都要交给具体的人，并定好日期。最后一天关掉账号，人走后再查旧账号有没有登录、名下有没有还在扣钱。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#0e7490' },
  asOf: '2026-12-21',
  currency: 'CNY',
  // A customer with nobody to take it is flagged once the last day is this close.
  customerWarnDays: 7,
  folder: { name: 'Offboarding', slug: APP, description: 'Everything a leaver hands over, to whom and by when; accounts closed on the last day; checks after they have gone. 离职人要交的每一样、交给谁、哪天前；最后一天关账号；人走后再查一遍。' },
  airApp: { name: 'Offboarding', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side sort.
  sources: [
    { key: 'leavers', base: 'leavers', limit: 50, sort: { fieldSlug: 'last-day', fieldType: 'date', direction: 'desc' } },
    { key: 'items', base: 'items', limit: 50, sort: { fieldSlug: 'due-on', fieldType: 'date', direction: 'desc' } },
    { key: 'checks', base: 'checks', limit: 50, sort: { fieldSlug: 'on', fieldType: 'date', direction: 'desc' } },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'week-end', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Who takes what, by when, and which accounts are still open', '谁接什么、哪天前，哪些账号还开着'),
    detail_modes: { leavers: 'page', items: 'split', checks: 'split', reviews: 'split' },
    icons: { leavers: 'folder-kanban', items: 'square-kanban', checks: 'badge-check', reviews: 'file-text' },
    no_owner: ['reviews'],
    money: ['value', 'money-at-risk'],
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. An agent lists, reminds and checks. It never closes an account itself outside the system owner’s normal process, never contacts customers on the leaver’s behalf, and never records why someone left, their pay or their performance.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。Agent 只列清单、提醒、检查；不绕过系统管理员自己去关账号，不替离职人联系客户，也不记录离职原因、薪资和绩效。',
  ),
};
