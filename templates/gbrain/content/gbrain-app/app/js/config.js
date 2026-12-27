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
  `Read the \`gbrain\` skill in this folder and follow it. ${en}`,
  `先阅读本文件夹里的 \`gbrain\` Skill，按它的规则做。${zh}`,
);

const APP = 'gbrain';
const slug = (key) => `${APP}-${key}`;

const bases = [
  {
    key: 'companies',
    slug: slug('companies'),
    name: both('Companies', '公司'),
    localizedName: loc('Companies', '公司'),
    description: 'One row per company you deal with: customers, suppliers, partners, investors. Everything known about it hangs off this row. 和你打交道的每家公司一行：客户、供应商、合作方、投资人。关于它的一切都挂在这一行上。',
    readLimit: 50,
    primary: 'name',
    status: 'kind',
    fields: [
      field('name', 'Company', '公司', 'text', {}, true),
      field('kind', 'Kind', '类型', 'select', choices(['customer', 'Customer', '客户', 'accent'], ['supplier', 'Supplier', '供应商', 'neutral'], ['partner', 'Partner', '合作方', 'positive'], ['investor', 'Investor', '投资人', 'warning'])),
      field('city', 'City', '城市', 'text'),
      field('owner', 'Looked after by', '我方负责人', 'text'),
      field('about', 'About', '简介', 'longtext'),
      field('updated-on', 'Last updated', '最近更新', 'date'),
    ],
    views: [
      { slug: 'all', name: both('All', '全部'), description: 'Every company, latest update first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'updated-on', direction: 'desc' }], visibleFieldSlugs: ['name', 'kind', 'city', 'owner', 'updated-on'] } },
    ],
    agentPrompts: [
      prompt('company-brief', loc('Tell me where we stand with this company', '说说这家公司现在什么情况'),
        skillBody('For the company I name: what is agreed now, what changed and when, what we still owe them, what they still owe us, and what is missing. Every line names the meeting it came from. Do not change anything.', '针对我说的公司：现在算数的决定、哪些改过、什么时候改的、我们还欠对方什么、对方还欠我们什么、还缺什么信息。每一条都写明出自哪次会议。不要修改任何记录。'), 'read-only'),
      prompt('add-company', loc('Remember this company', '记住这家公司'),
        skillBody('Add the company and the people I describe. Look for an existing row first; if one looks like the same company or person, ask me instead of adding a second.', '把我说的公司和人记下来。先查有没有已经记过的；看着像同一家或同一个人，就先问我，不要重复添加。')),
    ],
  },
  {
    key: 'people',
    slug: slug('people'),
    name: both('People', '人'),
    localizedName: loc('People', '人'),
    description: 'One row per person you meet: where they work, what they decide and what they care about at work. No private details. 见过或要见的每个人一行：在哪家公司、管什么、工作上在意什么。不记私人信息。',
    readLimit: 50,
    primary: 'name',
    status: 'met',
    fields: [
      field('name', 'Name', '姓名', 'text', {}, true),
      field('company', 'Company', '公司', 'relation', relation(slug('companies'))),
      field('role', 'Role', '职务', 'text'),
      field('met', 'Met before', '见过没有', 'select', choices(['yes', 'Met', '见过', 'positive'], ['no', 'Not yet', '还没见过', 'warning'])),
      field('cares-about', 'Cares about', '在意什么', 'longtext'),
      field('updated-on', 'Last updated', '最近更新', 'date'),
    ],
    views: [
      { slug: 'all', name: both('All', '全部'), description: 'Everyone, latest update first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'updated-on', direction: 'desc' }], visibleFieldSlugs: ['name', 'company', 'role', 'met'] } },
    ],
    agentPrompts: [
      prompt('person-brief', loc('What do I need to know before I meet them?', '见这个人之前，我要知道什么'),
        skillBody('Write the brief for the person I name, the way the skill describes: what is agreed now, what we owe, what they owe, what they care about, and the gaps. Every line names its meeting. Do not change anything.', '按 Skill 里的写法，给我说的这个人写一页见面前要知道的：现在算数的决定、我们欠的、对方欠的、对方在意什么、还缺什么。每一条都写明出自哪次会议。不要修改任何记录。'), 'read-only'),
      prompt('promises-person', loc('What did this person promise us?', '这个人答应过我们什么'),
        skillBody('List every open promise from this person’s company to us, with the date it was due and the meeting it came from. Do not change anything.', '列出对方公司答应过、还没做到的每一件事：哪天该做到、出自哪次会议。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'meetings',
    slug: slug('meetings'),
    name: both('Meetings', '会议'),
    localizedName: loc('Meetings', '会议'),
    description: 'One row per meeting, call or visit, past or planned. The notes are the evidence every decision and promise points back to. 每次会议、电话或拜访一行，已经开的和要开的都在。会议记录就是每条决定和承诺的出处。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Meeting', '会议', 'text', {}, true),
      field('on', 'Date', '日期', 'date'),
      field('status', 'Status', '状态', 'select', choices(['planned', 'Planned', '要开的', 'accent'], ['done', 'Done', '已开', 'neutral'])),
      field('company', 'Company', '公司', 'relation', relation(slug('companies'))),
      field('people', 'With', '对方到场的人', 'relation', relation(slug('people'), true)),
      field('ours', 'From our side', '我方到场', 'text'),
      field('source', 'Notes came from', '记录来源', 'text'),
      field('notes', 'Notes', '会议记录', 'markdown'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every meeting, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'on', direction: 'desc' }], visibleFieldSlugs: ['title', 'on', 'status', 'company', 'ours'] } },
      { slug: 'planned', name: both('Planned', '要开的'), description: 'Meetings still to come', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'planned' }], sorts: [{ fieldSlug: 'on', direction: 'asc' }], visibleFieldSlugs: ['title', 'on', 'company', 'people', 'ours'] } },
    ],
    agentPrompts: [
      prompt('log-meeting', loc('Save these meeting notes', '把这份会议记录存进来'),
        skillBody('Save the notes I give you as one meeting, linked to the company and the people. Then pull out each decision and promise as its own row, with the exact words and a link to this meeting, status proposed. If one changes an earlier decision, say which. Show me the list to confirm.', '把我给你的记录存成一次会议，关联到公司和人。再把里面的每条决定和承诺单独记一条：附上原话、关联这次会议、状态先写「待确认」。如果改了以前的决定，指出是哪一条。列出来让我确认。')),
      prompt('prepare', loc('Prepare me for this meeting', '帮我准备这次会'),
        skillBody('Write the brief for the planned meeting I name. Every line names the earlier meeting it came from, and the gaps are listed. Do not change anything.', '给我说的这次会写一页要知道的。每一条都写明出自以前哪次会，缺的也列出来。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'facts',
    slug: slug('facts'),
    name: both('Decisions & Promises', '决定和承诺'),
    localizedName: loc('Decisions & Promises', '决定和承诺'),
    description: 'One row per decision or promise, with the exact words and the meeting it came from. A changed decision is never overwritten: the old row points to the new one. 每条决定或承诺一行，附原话和出自哪次会议。决定改了不覆盖：旧的那条指向新的那条。',
    readLimit: 50,
    primary: 'statement',
    status: 'status',
    fields: [
      field('statement', 'What', '内容', 'text', {}, true),
      field('kind', 'Kind', '类型', 'select', choices(['decision', 'Decision', '决定', 'accent'], ['we-promised', 'We promised', '我们答应的', 'warning'], ['they-promised', 'They promised', '对方答应的', 'neutral'])),
      field('status', 'Status', '状态', 'select', choices(['proposed', 'To confirm', '待确认', 'warning'], ['current', 'Current', '算数', 'accent'], ['done', 'Done', '已做到', 'positive'], ['replaced', 'Replaced', '已被取代', 'neutral'])),
      field('company', 'Company', '公司', 'relation', relation(slug('companies'))),
      field('meeting', 'Source meeting', '出自哪次会', 'relation', relation(slug('meetings'))),
      field('quote', 'Exact words', '原话', 'longtext'),
      field('owner', 'Who does it', '谁来做', 'text'),
      field('due-on', 'Due', '哪天前', 'date'),
      field('replaced-by', 'Replaced by', '被哪条取代', 'relation', relation(slug('facts'))),
      field('recorded-on', 'Recorded', '记录日期', 'date'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Everything recorded, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'recorded-on', direction: 'desc' }], visibleFieldSlugs: ['statement', 'kind', 'status', 'company', 'meeting', 'due-on'] } },
      { slug: 'to-confirm', name: both('To confirm', '待确认'), description: 'Pulled out by an agent, waiting for a person', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'proposed' }], sorts: [{ fieldSlug: 'recorded-on', direction: 'desc' }], visibleFieldSlugs: ['statement', 'kind', 'company', 'meeting', 'quote'] } },
    ],
    agentPrompts: [
      prompt('changed', loc('This decision has changed', '这个决定改了'),
        skillBody('Record the new decision with its source, then set the old one to replaced and point it at the new one. Never edit the words of the old row.', '把新的决定记下来，写明出处；再把旧的那条改成「已被取代」，并指向新的那条。旧那条的内容一个字都不改。')),
      prompt('confirm', loc('Go through what is waiting for me', '一条条过待确认的'),
        skillBody('Show me every row with status proposed, one at a time, with the exact words and the meeting. Set it to current only when I say yes.', '把状态为「待确认」的逐条给我看，附原话和会议。我说对，才改成「算数」。')),
      prompt('late', loc('What have we promised and not done?', '我们答应了、还没做到的有哪些'),
        skillBody('List our open promises, late ones first, with who does it, the date and the meeting. Then list what others owe us. Do not change anything.', '列出我们答应了还没做到的，超期的在前：谁来做、哪天前、出自哪次会。再列别人欠我们的。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'projects',
    slug: slug('projects'),
    name: both('Projects', '项目'),
    localizedName: loc('Projects', '项目'),
    description: 'One row per thing somebody is working on, deals included: what is true now, the next step, and a timeline that only grows. 有人在做的每件事一行，生意也算：现在的结论、下一步，以及只增不改的时间线。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Project', '项目', 'text', {}, true),
      field('kind', 'Kind', '类型', 'select', choices(['project', 'Project', '项目', 'accent'], ['deal', 'Deal', '生意', 'positive'])),
      field('status', 'Status', '状态', 'select', choices(['active', 'Active', '进行中', 'accent'], ['paused', 'Paused', '暂停', 'warning'], ['done', 'Done', '已完成', 'positive'])),
      field('company', 'Company', '公司', 'relation', relation(slug('companies'))),
      field('owner', 'Owner', '负责人', 'text'),
      field('next-step', 'Next step', '下一步', 'text'),
      field('next-on', 'Next step by', '下一步哪天前', 'date'),
      field('truth', 'What is true now', '现在的结论', 'markdown'),
      field('timeline', 'Timeline', '时间线', 'markdown'),
      field('updated-on', 'Last updated', '最近更新', 'date'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every project, latest update first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'updated-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'status', 'company', 'owner', 'next-step', 'next-on'] } },
      { slug: 'active', name: both('Active', '进行中'), description: 'What somebody is working on now, nearest step first', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'active' }], sorts: [{ fieldSlug: 'next-on', direction: 'asc' }], visibleFieldSlugs: ['title', 'company', 'owner', 'next-step', 'next-on'] } },
    ],
    agentPrompts: [
      prompt('project-state', loc('Where does this project stand?', '这个项目现在怎么样'),
        skillBody('For the project I name: what is true now, what changed and when, the next step and who does it, and what is missing. Every line has its source. Do not change anything.', '针对我说的项目：现在的结论、什么时候改过什么、下一步是什么、谁来做、还缺什么。每一条写明出处。不要修改任何记录。'), 'read-only'),
      prompt('project-update', loc('Update this project', '更新这个项目'),
        skillBody('Add what I tell you to the timeline with today’s date and its source, then rewrite what is true now and the next step. Never edit an old timeline line.', '把我说的加进时间线，写上今天的日期和出处，再改写「现在的结论」和下一步。旧的时间线一行都不改。')),
    ],
  },
  {
    key: 'pages',
    slug: slug('pages'),
    name: both('Knowledge pages', '知识页'),
    localizedName: loc('Knowledge pages', '知识页'),
    description: 'Ideas, concepts and your own thinking. The top is what is true now; the timeline below only grows. 想法、概念、自己的观点。上面写现在的结论，下面的时间线只增不改。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Title', '标题', 'text', {}, true),
      field('kind', 'Kind', '类型', 'select', choices(['idea', 'Idea', '想法', 'warning'], ['concept', 'Concept', '概念', 'accent'], ['original', 'Original', '原创', 'positive'], ['note', 'Note', '笔记', 'neutral'])),
      field('status', 'Status', '状态', 'select', choices(['inbox', 'To file', '待整理', 'warning'], ['current', 'Current', '现行', 'accent'], ['retired', 'Retired', '不再用', 'neutral'])),
      field('truth', 'What is true now', '现在的结论', 'markdown'),
      field('timeline', 'Timeline', '时间线', 'markdown'),
      field('company', 'Company', '公司', 'relation', relation(slug('companies'))),
      field('meeting', 'Source meeting', '出自哪次会', 'relation', relation(slug('meetings'))),
      field('source', 'Source', '出处', 'text'),
      field('owner', 'Kept by', '谁维护', 'text'),
      field('updated-on', 'Last updated', '最近更新', 'date'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every page, latest update first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'updated-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'kind', 'status', 'source', 'owner', 'updated-on'] } },
      { slug: 'to-file', name: both('To file', '待整理'), description: 'Quick captures nobody has filed yet', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'inbox' }], sorts: [{ fieldSlug: 'updated-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'kind', 'truth', 'source', 'updated-on'] } },
    ],
    agentPrompts: [
      prompt('capture', loc('Save this thought', '把这个想法记下来'),
        skillBody('Use its `capture` skill. Save what I give you in my own words, with where it came from. If a page on the same thing exists, add to it instead of making a second one.', '用里面的 `capture` 技能。用我的原话记下来，写明出处。如果已经有同一件事的页，就补进去，不要另建一页。')),
      prompt('file-inbox', loc('File what is waiting', '整理待归档的'),
        skillBody('Use its `capture` skill. Go through the pages with status inbox, propose a kind and links for each, and change them after I say yes.', '用里面的 `capture` 技能。把「待整理」的逐条过一遍，建议类型和关联，我点头后再改。')),
    ],
  },
  {
    key: 'sources',
    slug: slug('sources'),
    name: both('Sources', '资料'),
    localizedName: loc('Sources', '资料'),
    description: 'One row per article, book, video, document or transcript worth going back to. The original stays whole in Files; this row says what it is and what to take from it. 值得回头看的文章、书、视频、文件、录音稿一行一份。原件完整放在文件盘，这里写它是什么、能用上什么。',
    readLimit: 50,
    primary: 'title',
    status: 'status',
    fields: [
      field('title', 'Title', '标题', 'text', {}, true),
      field('kind', 'Kind', '类型', 'select', choices(['article', 'Article', '文章', 'accent'], ['book', 'Book', '书', 'positive'], ['video', 'Video or podcast', '视频或播客', 'warning'], ['document', 'Document', '文件', 'neutral'], ['transcript', 'Transcript or chat', '录音稿或聊天', 'neutral'])),
      field('status', 'Status', '状态', 'select', choices(['to-read', 'To read', '待读', 'warning'], ['read', 'Read', '已读', 'positive'])),
      field('author', 'Author or sender', '作者或来源', 'text'),
      field('link', 'Link', '链接', 'url'),
      field('file', 'Path in Files', '文件盘里的位置', 'text'),
      field('takeaway', 'What to take from it', '能用上什么', 'markdown'),
      field('quotes', 'Exact quotes', '原文摘录', 'longtext'),
      field('company', 'Company', '公司', 'relation', relation(slug('companies'))),
      field('added-on', 'Added', '收录日期', 'date'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every source, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'added-on', direction: 'desc' }], visibleFieldSlugs: ['title', 'kind', 'status', 'author', 'company', 'added-on'] } },
    ],
    agentPrompts: [
      prompt('read-this', loc('Read this for me', '帮我读这份'),
        skillBody('Pick the right skill in it for what I give you (an article, a book, a video, a PDF). Say what it is in three lines, what I can use, and one or two exact quotes. Keep the original in Files and add a row here.', '按我给你的东西（文章、书、视频、PDF）挑里面合适的技能。用三行说清它讲什么、我能用上什么，再附一两句原文。原件放进文件盘，在这张表加一行。')),
      prompt('where-from', loc('Which source says this?', '这句话出自哪份资料'),
        skillBody('Find the source that supports what I quote, with the exact words. If none does, say so. Do not change anything.', '找出能支持我这句话的资料，附原文。没有就直说。不要修改任何记录。'), 'read-only'),
    ],
  },
  {
    key: 'takes',
    slug: slug('takes'),
    name: both('Views & bets', '观点和预测'),
    localizedName: loc('Views & bets', '观点和预测'),
    description: 'Who believes what, how sure they are, and whether it turned out right. A view is not a fact, so it never goes into Decisions & Promises. 谁这么认为、有多大把握、后来对不对。观点不是事实，所以不放进「决定和承诺」。',
    readLimit: 50,
    primary: 'claim',
    status: 'status',
    fields: [
      field('claim', 'Claim', '说法', 'text', {}, true),
      field('kind', 'Kind', '类型', 'select', choices(['view', 'View', '观点', 'accent'], ['bet', 'Bet', '预测', 'warning'], ['hunch', 'Hunch', '直觉', 'neutral'])),
      field('status', 'Outcome', '结果', 'select', choices(['open', 'Not known yet', '还不知道', 'accent'], ['right', 'Right', '说对了', 'positive'], ['wrong', 'Wrong', '说错了', 'danger'], ['partly', 'Partly', '对了一半', 'warning'])),
      field('holder', 'Who says so', '谁说的', 'text'),
      field('sure', 'How sure (0-100)', '把握（0-100）', 'number'),
      field('said-on', 'Said on', '哪天说的', 'date'),
      field('check-on', 'Check on', '哪天回头看', 'date'),
      field('company', 'Company', '公司', 'relation', relation(slug('companies'))),
      field('meeting', 'Source meeting', '出自哪次会', 'relation', relation(slug('meetings'))),
      field('source', 'Source', '出处', 'text'),
      field('outcome', 'What happened', '后来怎样', 'longtext'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every view and bet, newest first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'said-on', direction: 'desc' }], visibleFieldSlugs: ['claim', 'kind', 'holder', 'sure', 'status', 'check-on'] } },
      { slug: 'open', name: both('Not known yet', '还不知道'), description: 'Bets still to be checked, nearest first', type: 'table', config: { filters: [{ fieldSlug: 'status', operator: 'equals', value: 'open' }], sorts: [{ fieldSlug: 'check-on', direction: 'asc' }], visibleFieldSlugs: ['claim', 'holder', 'sure', 'check-on'] } },
    ],
    agentPrompts: [
      prompt('log-bet', loc('Write down this bet', '把这个预测记下来'),
        skillBody('Record who says it, how sure they are, the day to check it, and the source. Keep the exact claim. If they gave no number, leave it empty.', '记下谁说的、多大把握、哪天回头看、出处。说法保留原话。没说多大把握就空着。')),
      prompt('check-bets', loc('Which bets can we check now?', '哪些预测该揭晓了'),
        skillBody('List the open bets whose check date has passed, with what the brain knows about how it went. Do not mark any as right or wrong until I say so.', '列出已经到日子、还没揭晓的预测，附上大脑里现有的结果。我说了再标对错。'), 'read-only'),
    ],
  },
  {
    key: 'questions',
    slug: slug('questions'),
    name: both('Standing questions', '常问的问题'),
    localizedName: loc('Standing questions', '常问的问题'),
    description: 'Questions people keep asking, each with its answer, where the answer came from, and the day it was last checked. 大家反复会问的问题：答案、答案的出处、最近一次核对的日期。',
    readLimit: 50,
    primary: 'question',
    status: 'status',
    fields: [
      field('question', 'Question', '问题', 'text', {}, true),
      field('answer', 'Answer', '答案', 'markdown'),
      field('status', 'Status', '状态', 'select', choices(['current', 'Holds', '有效', 'positive'], ['recheck', 'Check again', '要重新核对', 'warning'])),
      field('source', 'Based on', '依据', 'longtext'),
      field('company', 'Company', '公司', 'relation', relation(slug('companies'))),
      field('owner', 'Who can confirm', '谁能确认', 'text'),
      field('checked-on', 'Last checked', '最近核对', 'date'),
    ],
    views: [
      { slug: 'latest', name: both('Latest first', '最新在前'), description: 'Every question, last checked first', type: 'table', config: { filters: [], sorts: [{ fieldSlug: 'checked-on', direction: 'desc' }], visibleFieldSlugs: ['question', 'status', 'owner', 'checked-on'] } },
    ],
    agentPrompts: [
      prompt('recheck', loc('Are these answers still right?', '这些答案还对吗'),
        skillBody('Check each answer against what the brain holds now. Show the ones that no longer match, with the old and the new source. Change them after I say yes.', '拿大脑里现在的内容逐条核对。不再成立的列出来，写明旧依据和新依据。我点头后再改。')),
      prompt('pin', loc('Keep this question', '把这个问题留下来'),
        skillBody('Save the question I name with its answer and every row it is based on. Use only what the brain holds; if it is not on file, say so.', '把我说的问题存下来，写上答案和每一条依据。只用大脑里有的内容；没有就直说。')),
    ],
  },
];

// The jobs that span the whole brain. They become the Folder's and the
// AirApp's own prompts, and the guide dialog lists them.
const folderPrompts = [
  prompt('brief', loc('What do I need to know before my next meeting?', '下一个要见的人，我要知道什么'),
    skillBody('Find my next planned meeting and write the brief: what is agreed now, what changed, what we owe, what they owe, who is coming, and the gaps. Every line names the meeting it came from. Do not change anything.', '找到我下一场要开的会，写一页要知道的：现在算数的决定、哪些改过、我们欠的、对方欠的、谁会来、还缺什么。每一条都写明出自哪次会议。不要修改任何记录。'), 'read-only'),
  prompt('remember', loc('Remember this', '把这个记住'),
    skillBody('Take what I give you (notes, a chat, a transcript) and file it: the meeting, the people, and each decision or promise with its exact words. Leave them as proposed and show me the list.', '把我给你的东西（笔记、聊天、录音转文字）归好：会议、人，以及每条决定和承诺，附原话。先记成「待确认」，列给我看。')),
  prompt('owe', loc('Who is waiting for us?', '谁在等我们'),
    skillBody('List every promise we made that is still open, late ones first, with who does it and the meeting. Do not change anything.', '列出我们答应了还没做到的每一件，超期的在前，写清谁来做、出自哪次会。不要修改任何记录。'), 'read-only'),
  prompt('start-real', loc('Replace the samples with my own meetings', '把示例换成我自己的'),
    skillBody('First list the sample rows and ask me before archiving them. Then ask for my last three meeting notes and file them one by one.', '先列出示例记录，问过我再归档。然后请我给最近三次会议的记录，一份一份归好。')),
];

export const appConfig = {
  appId: APP,
  appSlug: APP,
  appName: 'Company Brain',
  title: loc('Company Brain', '公司大脑'),
  description: 'Ask one question before you meet someone and get what was agreed, what changed and who owes what, each with the meeting it came from.',
  localizedDescription: loc(
    'Ask one question before you meet someone and get what was agreed, what changed and who owes what, each with the meeting it came from. Every AI your team uses reads and writes the same memory.',
    '见一个人之前问一句，就知道谈定了什么、改过什么、谁还欠谁，每一条都写明出自哪次会议。团队里不管用哪个 AI，读写的都是同一份记忆。',
  ),
  deployment: 'cloud',
  binding: 'runtime',
  readOnly: true,
  schemaVersion: 1,
  locale: 'en',
  brand: { accent: '#4f46e5' },
  asOf: '2026-12-28',
  currency: 'CNY',
  // Notes older than this are called out as a gap before a meeting.
  staleDays: 30,
  folder: { name: 'Company Brain 公司大脑', slug: APP, description: 'Companies, people, meetings, every decision and promise with the meeting it came from, plus projects, ideas, sources, bets and standing questions. 公司、人、会议、每条决定和承诺出自哪次会，以及项目、想法、资料、预测和常问的问题。' },
  airApp: { name: 'Company Brain 公司大脑', slug: `${APP}-app`, resourceKey: `${APP}-app` },
  bases,
  folderPrompts,
  // What each screen reads. Every source is ONE bounded page with server-side sort.
  sources: [
    { key: 'companies', base: 'companies', limit: 50, sort: { fieldSlug: 'updated-on', fieldType: 'date', direction: 'desc' } },
    { key: 'people', base: 'people', limit: 50, sort: { fieldSlug: 'updated-on', fieldType: 'date', direction: 'desc' } },
    { key: 'meetings', base: 'meetings', limit: 50, sort: { fieldSlug: 'on', fieldType: 'date', direction: 'desc' } },
    { key: 'facts', base: 'facts', limit: 50, sort: { fieldSlug: 'recorded-on', fieldType: 'date', direction: 'desc' } },
    { key: 'projects', base: 'projects', limit: 50, sort: { fieldSlug: 'updated-on', fieldType: 'date', direction: 'desc' } },
    { key: 'pages', base: 'pages', limit: 50, sort: { fieldSlug: 'updated-on', fieldType: 'date', direction: 'desc' } },
    { key: 'sources', base: 'sources', limit: 50, sort: { fieldSlug: 'added-on', fieldType: 'date', direction: 'desc' } },
    { key: 'takes', base: 'takes', limit: 50, sort: { fieldSlug: 'said-on', fieldType: 'date', direction: 'desc' } },
    { key: 'questions', base: 'questions', limit: 50, sort: { fieldSlug: 'checked-on', fieldType: 'date', direction: 'desc' } },
  ],
  permissions: { readProcedures: ['nodes.list', 'nodes.get', 'bases.get', 'records.list', 'records.count'], setupProcedures: [], change_request_procedures: [] },
  onboarding: { version: 0, fields: [], rationale: 'No integration or setup required; the installed Bases are the workflow.' },
  ui: {
    summary: loc('Know what matters before you meet anyone', '见谁之前，都先知道要紧的事'),
    detail_modes: { companies: 'page', people: 'split', meetings: 'page', facts: 'split', projects: 'page', pages: 'page', sources: 'page', takes: 'split', questions: 'page' },
    icons: { companies: 'folder-kanban', people: 'users', meetings: 'file-text', facts: 'badge-check', projects: 'square-kanban', pages: 'boxes', sources: 'external-link', takes: 'git-merge', questions: 'circle-alert' },
    no_owner: [],
  },
  boundary: loc(
    'This app only reads. Agents write through change requests, following the skill in this folder. An agent never states something without its source, never turns its own summary into a decision without a person saying yes, and never overwrites a decision that changed. No private details about people.',
    '这个应用只读。Agent 按本文件夹里的 Skill 通过变更请求写入。没有出处的话，Agent 不当事实说；自己提取的决定，要有人点头才算数；改过的决定不覆盖旧的。不记别人的私人信息。',
  ),
};
