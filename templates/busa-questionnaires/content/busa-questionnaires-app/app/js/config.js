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
  `Read the \`busa-questionnaires\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`busa-questionnaires\` Skill，按它的规则做。${zh}`,
);

const APP = 'busa-questionnaires';
const slug = (key) => `${APP}-${key}`;
const MONEY = 'number';

const bases = [
  {
    key: 'questionnaires',
    slug: slug('questionnaires'),
    name: both('Questionnaires', '客户问卷'),
    localizedName: loc('Questionnaires', '客户问卷'),
    description: 'One row per questionnaire a customer sent before it will place or renew an order: what kind, when it is due, who answers for it, how many questions it has and the order waiting on it. 客户下单或续单前发来的每份问卷一行：哪一类、哪天交、谁负责、一共多少题、关系到多少钱的订单。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Questionnaire', '问卷', 'text', {}, true),
      field('customer', 'Customer', '客户', 'text'),
      field('kind', 'Kind', '类型', 'select', choices(['security', 'Information security', '信息安全'], ['factory-audit', 'Factory audit', '验厂'], ['onboarding', 'Supplier onboarding', '供应商准入'], ['esg', 'ESG', 'ESG'])),
      field('status', 'Status', '状态', 'select', choices(['new', 'Just arrived', '刚收到', 'accent'], ['answering', 'Being answered', '填写中', 'warning'], ['sent', 'Sent', '已交', 'positive'])),
      field('due-on', 'Due', '哪天交', 'date'),
      field('owner', 'Owner', '负责人', 'text'),
      field('order-value', 'Order waiting on it', '待成交订单', MONEY),
      field('questions', 'Questions in all', '一共多少题', 'number'),
      field('confirmed', 'Confirmed', '已确认', 'number'),
      field('drafted', 'Drafted', '已起草待确认', 'number'),
      field('no-basis', 'No basis', '没依据', 'number'),
      field('blocked', 'Proof outdated', '证明过期或待复核', 'number'),
      field('sent-on', 'Sent on', '哪天交的', 'date'),
      field('note', 'Note', '说明', 'longtext'),
    ],
    views: [
      { slug: 'by-due', name: both('Soonest due first', '先到期的在前'), description: 'Every questionnaire, soonest due date first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'due-on', direction: 'asc' }], visibleFieldSlugs: ['title', 'kind', 'status', 'due-on', 'owner', 'questions', 'confirmed', 'drafted', 'no-basis', 'blocked', 'order-value'] } },
    ],
    agentPrompts: [
      prompt('take-in', loc('Take in the questionnaire I give you', '把我给的问卷录进来'),
        skillBody('Add one row for the questionnaire and one row per question, in its own sections and its own words. Then draft each question that an approved, current answer in the library covers, and hand every other question to a named person. Ask me for the due date or the order value if the file does not say.', '给这份问卷建一行，再按它自己的分组和原话，一题一行录进去。答案库里有已批准、没过期的答案就引用着起草，其余的每题交给一个具体的人。文件里没写哪天交或订单金额，就问我。')),
      prompt('can-we-send', loc('Can this one go out?', '这份能交了吗'),
        skillBody('For the questionnaire I name, say whether every question is entered and confirmed and whether any cites expired proof or an answer past its review date. If it cannot go out, list what is missing and who has it. Change nothing and send nothing.', '针对我说的这份：是不是每题都录了、都确认了，有没有引用已过期的证明文件或过了复核日的答案。不能交就列出还差什么、在谁手上。不修改，也不要替人交。'), 'read-only'),
    ],
  },
  {
    key: 'questions',
    slug: slug('questions'),
    name: both('Questions', '全部题目'),
    localizedName: loc('Questions', '全部题目'),
    description: 'One row per question: the draft answer quoted from the library, the library answer it rests on, the file to attach, and the person who confirms it. With nothing in the library to rest on, the answer stays empty and a person is named. 每道题一行：从答案库引用来的答案、依据哪一条、要附哪份文件、谁来确认。答案库里没有依据的，答案留空，写明交给谁。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Question', '题目', 'text', {}, true),
      field('questionnaire', 'Questionnaire', '问卷', 'relation', relation(slug('questionnaires'))),
      field('number', 'No.', '题号', 'number'),
      field('section', 'Section', '分组', 'text'),
      field('status', 'Status', '状态', 'select', choices(['no-basis', 'No basis', '没依据', 'warning'], ['drafted', 'Drafted', '已起草待确认', 'accent'], ['confirmed', 'Confirmed', '已确认', 'positive'])),
      field('owner', 'Who confirms', '谁确认', 'text'),
      field('draft-answer', 'Answer', '答案', 'longtext'),
      field('basis', 'Library answer used', '依据', 'relation', relation(slug('answers'))),
      field('evidence', 'File to attach', '附件', 'text'),
      field('needs', 'What is needed', '缺什么', 'longtext'),
      field('asked-on', 'Entered', '录入日期', 'date'),
    ],
    views: [
      { slug: 'no-basis', name: both('No basis yet', '没依据的'), description: 'Questions waiting for a person', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'no-basis' }], sorts: [], visibleFieldSlugs: ['title', 'questionnaire', 'section', 'owner', 'needs'] } },
      { slug: 'to-confirm', name: both('To confirm', '等确认的'), description: 'Drafted answers waiting for their owner', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'drafted' }], sorts: [], visibleFieldSlugs: ['title', 'questionnaire', 'owner', 'draft-answer', 'basis', 'evidence'] } },
    ],
    agentPrompts: [
      prompt('mine', loc('Which questions are mine?', '哪些题在我手上'),
        skillBody('List the open questions with my name on them: first those with no basis and what each needs, then the drafts I have to confirm, soonest due questionnaire first. Change nothing.', '列出还没完、写着我名字的题：先列没依据的和各缺什么，再列等我确认的，先到期的问卷在前。不要修改任何记录。'), 'read-only'),
      prompt('answer', loc('Record my answer to a question', '记下我对某一题的回答'),
        skillBody('Save the answer I give, in my words, as a new library answer marked waiting for approval, with the file I name. Ask whether I approve it for reuse. Only when I have confirmed the question itself, mark it confirmed.', '把我给的回答按原话存进答案库，标成待批准，附上我说的文件，再问我能不能批准以后复用。只有我确认了这一题，才标成已确认。')),
    ],
  },
  {
    key: 'answers',
    slug: slug('answers'),
    name: both('Answer Library', '答案库'),
    localizedName: loc('Answer library', '答案库'),
    description: 'One row per approved answer: the wording to quote, who approved it, when it has to be looked at again, the document that proves it and when that document expires. 每条批准过的答案一行：可以引用的原文、谁批准的、哪天要复核、哪份文件能证明、文件哪天到期。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Topic', '主题', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(['approved', 'Approved', '已批准', 'positive'], ['draft', 'To approve', '待批准', 'warning'], ['retired', 'Retired', '已停用'])),
      field('answer', 'Approved answer', '批准的答案', 'longtext'),
      field('owner', 'Owner', '负责人', 'text'),
      field('approved-on', 'Approved on', '批准日期', 'date'),
      field('review-by', 'Review by', '复核日', 'date'),
      field('evidence', 'Evidence document', '证明文件', 'text'),
      field('evidence-expires', 'Document expires', '文件到期', 'date'),
      field('note', 'Note', '说明', 'longtext'),
    ],
    views: [
      { slug: 'expiring', name: both('Expiring first', '先到期的在前'), description: 'Answers by when their document expires', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'evidence-expires', direction: 'asc' }], visibleFieldSlugs: ['title', 'status', 'owner', 'evidence', 'evidence-expires', 'review-by'] } },
    ],
    agentPrompts: [
      prompt('expiring', loc('What is about to expire?', '哪些快过期了'),
        skillBody('List proof documents that have expired or expire within 30 days and answers past their review date, each with its owner and the open questions that cite it. Change nothing.', '列出已过期或 30 天内到期的证明文件，以及过了复核日的答案，每条写负责人和正在引用它的题。不要修改任何记录。'), 'read-only'),
      prompt('renew', loc('A document was renewed', '有份证明文件换新了'),
        skillBody('Update the evidence document and expiry of the answer I name from the new document I give you. Set drafted any confirmed question of an unsent questionnaire that cites it, so its owner looks again.', '按我给的新文件，更新我说的那条答案的文件和到期日。还没交的问卷里引用它的题，如果已确认，改回「已起草待确认」，让负责人再看一眼。')),
    ],
  },
  {
    key: 'reviews',
    slug: slug('reviews'),
    name: both('Weekly Reviews', '问卷周报'),
    localizedName: loc('Weekly reviews', '问卷周报'),
    description: 'One page every Monday: which questionnaires are open, which may miss their date, who holds the questions with no basis, and which proof needs renewing. 每周一一页：哪些问卷没交、哪些可能来不及、没依据的题在谁手上、哪些证明文件要更新。',
    readLimit: 20,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Review', '周报', 'text', {}, true),
      field('status', 'Status', '状态', 'select', choices(['draft', 'Draft', '草稿', 'warning'], ['final', 'Final', '定稿', 'positive'])),
      field('day', 'Day', '日期', 'date'),
      field('open-count', 'Questionnaires open', '没交的问卷', 'number'),
      field('order-value', 'Orders waiting', '待成交订单', MONEY),
      field('no-basis', 'No basis', '没依据的题', 'number'),
      field('written-by', 'Written by', '写入者', 'text'),
      field('body', 'Page', '正文', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every review, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'day', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'day', 'open-count', 'order-value', 'no-basis'] } },
    ],
    agentPrompts: [
      prompt('write', loc('Write this week’s review', '写这周的问卷周报'),
        skillBody('Write one page under 250 words: open questionnaires and the orders behind them, the ones that may miss their date, questions with no basis by person, proof to renew, and what can go out now. Plain facts, no adjectives.', '写一页，400 字以内：还没交的问卷和相关订单、可能来不及的、没依据的题按人列、要更新的证明文件、现在就能交的。只写事实，不写形容词。')),
      prompt('compare', loc('What keeps coming up?', '哪些题老是答不上来'),
        skillBody('Across the questionnaires on record, list the subjects that had no basis more than once, with who has answered them so far, so they can be added to the library. Change nothing.', '翻一遍记录里的问卷，列出不止一次没依据的主题、以前是谁答的，方便补进答案库。不要修改任何记录。'), 'read-only'),
    ],
  },
];

// The jobs that span the whole desk. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('where', loc('Where does every questionnaire stand?', '每份问卷到哪一步了'),
    skillBody('For each questionnaire not sent: days left, questions confirmed, drafted, with no basis, with outdated proof and not entered, the order waiting on it, and whether it may miss its date. Change nothing.', '每份没交的问卷：还剩几天，已确认、已起草待确认、没依据、证明过期、还没录的各多少题，关系到多少钱的订单，会不会来不及。不要修改任何记录。'), 'read-only'),
  prompt('new', loc('A customer sent a questionnaire', '客户发来一份问卷'),
    skillBody('Take in the file I give you: one row for it, one per question. Draft from approved, current library answers only, quoting them word for word; give every other question to a named person with what is needed. Send nothing.', '把我给的文件录进来：问卷一行，每题一行。只用已批准、没过期的答案起草，照原文引用；其余每题交给具体的人，写明缺什么。不要发给客户。')),
  prompt('monday', loc('Run the Monday round', '跑一遍周一的流程'),
    skillBody('Update each open questionnaire’s counts from its questions, check every cited document and review date, redraft questions whose library answer has since been approved, then write this week’s review. Send nothing.', '按全部题目更新每份问卷的题数；检查引用到的证明文件和复核日；答案库里新批准了的，把对应的题补上草稿；最后写这周的周报。不要发给客户。')),
  prompt('send-pack', loc('Prepare the pack to send', '整理一份可以交的'),
    skillBody('For a questionnaire that is ready, lay out every question with its confirmed answer in the customer’s order and list the files to attach. I check it and send it myself.', '把已经齐了的问卷，按客户的题序排好每题的答案，列出要附的文件。我检查后自己发。'), 'read-only'),
];

const DESC_EN = 'Customer security, factory-audit, onboarding and ESG questionnaires, answered from one library of approved answers. The agent drafts and quotes its source, a named person confirms each question, and expired proof is flagged.';
const DESC_ZH = '客户下单前的问卷，从批准过的答案起草。每题有依据、有人确认，证明过期会提醒。';

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Customer Questionnaires',
  title: loc('Customer Questionnaires', '客户审核问卷'),
  description: DESC_EN,
  localizedDescription: loc(DESC_EN, DESC_ZH),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#0e7490' },
  asOf: '2026-12-28',
  currency: 'CNY',
  // A questionnaire may miss its date once more questions are unconfirmed than
  // people can confirm in the days left, at this many a day.
  confirmPerDay: 2,
  // A proof document this many days from expiry is flagged on every question citing it.
  proofSoon: 30,
  folder: { name: 'Customer Questionnaires', slug: APP, description: 'Security, factory-audit, onboarding and ESG questionnaires, answered from one approved library. 安全、验厂、准入、ESG 问卷，用同一个答案库来答。' },
  airApp: { name: 'Customer Questionnaires', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side sort.
  sources: [
    { key: 'questionnaires', base: 'questionnaires', limit: 50, sort: { fieldSlug: 'due-on', fieldType: 'date', direction: 'desc' } },
    { key: 'questions', base: 'questions', limit: 50, sort: { fieldSlug: 'asked-on', fieldType: 'date', direction: 'desc' } },
    { key: 'answers', base: 'answers', limit: 50, sort: { fieldSlug: 'evidence-expires', fieldType: 'date', direction: 'asc' } },
    { key: 'reviews', base: 'reviews', limit: 20, sort: { fieldSlug: 'day', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Every question, its answer and its proof', '每道题、答案、依据'),
    detail_modes: { questionnaires: 'page', questions: 'split', answers: 'split', reviews: 'split' },
    icons: { questionnaires: 'folder-kanban', questions: 'square-kanban', answers: 'file-text', reviews: 'badge-check' },
    no_owner: ['reviews'],
    money: ['order-value'],
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. An agent drafts only from approved, current answers and quotes them. It never invents an answer, never claims a certificate the company does not hold, never confirms a question for its owner and never sends anything to a customer.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入，只用已批准、没过期的答案起草并照原文引用；不编答案，不声称公司没有的证书，不替负责人确认，也不把任何东西发给客户。',
  ),
};
