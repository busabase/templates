// Sample rows for one fictional company: Pebblecoast Home (砾岸家居), a
// home-goods company with a cross-border shop, 36 stores and a wholesale arm,
// 620 people, on Monday 2026-12-14. Every name and number is fictional. Money
// is in yuan.
//
// Every text is written twice, [English, 中文]. A fresh install opens on the
// Chinese rows (`demoRecords`, which scripts/sync-content.mjs writes into
// content/<base>/records.ndjson); `?demo=1` shows the language of the page.
//
// Relation values name another row's `key`. Each workflow's before and now are
// its latest timings; the unit test checks it.

const D = {
  shop: ['Online shop', '电商部'], design: ['Design', '设计部'], service: ['Customer service', '客服部'], finance: ['Finance', '财务部'],
  office: ['CEO office', '总经办'], marketing: ['Marketing', '市场部'], stores: ['Store operations', '门店运营部'], wholesale: ['Wholesale', '批发部'],
  hr: ['People', '人事部'], legal: ['Legal & admin', '法务行政部'], it: ['IT', '信息部'],
};
const P = {
  lin: ['Lin Xiao', '林晓'], zhou: ['Zhou Min', '周敏'], chen: ['Chen Rui', '陈锐'], he: ['He Jing', '何静'], gao: ['Gao Yuan', '高远'],
  wu: ['Wu Di', '吴迪'], xu: ['Xu Lan', '徐岚'], fang: ['Fang Hao', '方浩'], tang: ['Tang Yue', '唐悦'], luo: ['Luo Bin', '罗斌'],
};
const AGENT = ['Check-up agent · Claude Code', '体检 Agent · Claude Code'];
const BILLS = ['Billing agent · Codex', '账单 Agent · Codex'];

// [key, name, department, owner, from → to, before days, before hours, now days, now hours,
//  last timed, times a month, staff hour, AI cost, how AI is used, what is going on]
const WORK = [
  ['wf-listing', ['Put a new product on sale', '新品上架'], D.shop, P.lin, ['Sample approved → live in the shop', '样品定下来 → 店铺能买到'], 9, 14, 8, 5, '2026-12-09', 60, 70, 9800, 'solo',
    ['Copy that took a day now takes an hour. Then it waits: three days for the product meeting, two for photos, one for the compliance check.', '以前写一天的文案，现在一小时就好。然后开始等：等选品会三天，等图两天，等合规一天。']],
  ['wf-returns', ['Answer a return or refund', '客服退换货'], D.service, P.zhou, ['Customer asks → refund sent or refused', '客人提出 → 退款或答复'], 3, 0.7, 0.5, 0.2, '2026-12-10', 2600, 45, 14500, 'connected',
    ['The agent reads the order and the rules, and anything under ¥200 that fits the rules is settled without asking a supervisor.', 'Agent 自己查订单和规则，200 元以内符合规则的直接处理，不用再问主管。']],
  ['wf-recon', ['Reconcile with a supplier', '供应商对账'], D.finance, P.chen, ['Month end → both sides sign', '月底 → 双方确认'], 12, 16, 4, 5, '2026-12-08', 45, 75, 3200, 'connected',
    ['Deliveries, invoices and payments sit in one table; the agent lists only the lines that do not match.', '送货单、发票、付款都在一张表里，Agent 只把对不上的几行挑出来。']],
  ['wf-weekly', ['Write the weekly business report', '经营周报'], D.office, P.he, ['Friday close → owner reads it', '周五收盘 → 老板看到'], 4, 20, 3.5, 9, '2026-12-07', 4, 110, 5600, 'solo',
    ['Nine departments each write a longer report with their own AI. Somebody still copies the numbers into one deck by hand.', '九个部门各自用 AI 写出更长的周报，最后还是有人手工把数字抄到一份 PPT 里。']],
  ['wf-promo', ['Plan a promotion', '促销方案'], D.marketing, P.gao, ['Idea raised → plan approved', '提出想法 → 方案通过'], 10, 18, 10, 6, '2026-12-07', 8, 85, 12400, 'solo',
    ['Three versions of every plan instead of one. The meeting that picks one is still every second Thursday.', '以前一个方案，现在一次出三个。可拍板的会还是隔周四才开。']],
  ['wf-restock', ['Restock a store', '门店补货'], D.stores, P.wu, ['Shelf runs low → order placed', '货架见底 → 下补货单'], 5, 3, 1, 0.6, '2026-12-11', 144, 60, 4800, 'connected',
    ['Till sales go straight into a suggested order; the store manager taps yes or changes it.', '收银数据直接变成补货建议，店长点一下同意，或者改个数。']],
  ['wf-quote', ['Quote a wholesale customer', '批发报价'], D.wholesale, P.xu, ['Customer asks → quote sent', '客户询价 → 报价发出'], 6, 5, 5, 1.5, '2026-12-09', 70, 80, 6900, 'shared',
    ['The quote is ready in twenty minutes and then waits about four days for the owner to approve the discount.', '报价单二十分钟就做好了，然后平均等老板批折扣四天。']],
  ['wf-hire', ['Hire a store clerk', '招一个店员'], D.hr, P.tang, ['Store asks → clerk starts', '门店提需求 → 人到岗'], 24, 11, 21, 4, '2026-12-04', 14, 65, 5200, 'solo',
    ['Résumés are screened in minutes. Store managers still take nine days to find time for an interview.', '简历几分钟就筛完。店长平均还是要九天才抽得出时间面试。']],
  ['wf-creator', ['Book a creator', '达人合作'], D.marketing, P.gao, ['Creator picked → post is live', '选定达人 → 内容发出'], null, null, 11, 6, '2026-12-03', 25, 85, 8600, 'solo',
    ['Nobody wrote down how long this took before AI, so nobody can say whether it helped.', '用 AI 以前要多久没人记过，所以现在谁也说不清有没有用。']],
  ['wf-contract', ['Check a contract', '合同审核'], D.legal, P.luo, ['Contract received → signed or sent back', '收到合同 → 签字或退回'], 7, 4, 2, 1, '2026-12-08', 38, 90, 2900, 'shared',
    ['The agent marks the clauses that differ from our standard; Legal reads only those.', 'Agent 把和公司范本不一样的条款标出来，法务只看这几条。']],
  ['wf-photo', ['Make product photos', '做商品图'], D.design, P.fang, ['Request → photos approved', '提需求 → 图片定稿'], 6, 9, 5, 2, '2026-12-09', 60, 70, 11600, 'solo',
    ['A set of photos takes two hours, then goes back and forth in chat for days because the brief is in somebody else’s AI.', '一组图两小时就做完，然后在群里来回改几天，因为需求写在别人的 AI 里。']],
  ['wf-video', ['Cut a short video', '剪短视频'], D.marketing, P.gao, ['Footage in → video posted', '素材到手 → 视频发出'], 5, 8, 2, 3, '2026-09-20', 40, 85, 9300, 'solo',
    ['Looked good in September. Nobody has timed it since the team changed tools in October.', '九月份看着不错。十月换了工具以后没人再量过。']],
];

// Timings: every before, every now. [key, work, period, date, days, hours, sample, source]
const SRC = {
  order: ['Order and ticket system: created and closed times.', '订单和工单系统里的创建、关闭时间。'],
  table: ['Shared table: first and last edit of each job.', '共享表格里每一单的第一次和最后一次修改时间。'],
  chat: ['Approval chat: request and reply times.', '审批群里提出和回复的时间。'],
  people: ['Old project folders and the people who did the work.', '翻旧项目文件夹，加上问当事人。'],
};
const SOURCE = { 'wf-listing': SRC.table, 'wf-returns': SRC.order, 'wf-recon': SRC.table, 'wf-weekly': SRC.table, 'wf-promo': SRC.chat, 'wf-restock': SRC.order, 'wf-quote': SRC.chat, 'wf-hire': SRC.table, 'wf-creator': SRC.chat, 'wf-contract': SRC.table, 'wf-photo': SRC.table, 'wf-video': SRC.table };
const SAMPLE = { 'wf-returns': 200, 'wf-restock': 72, 'wf-weekly': 10, 'wf-hire': 14 };

// [key, department, tool, kind, amount, seats, used]
const CHAT = ['AI assistant seats', 'AI 助手账号'];
const BILL = [
  ['bl-it-api', D.it, ['Model usage', '大模型调用费'], 'usage', 27800],
  ['bl-service', D.service, ['Service agent', '客服 Agent'], 'service', 14500],
  ['bl-mkt-video', D.marketing, ['AI video seats', 'AI 视频账号'], 'seats', 12800, 10, 6],
  ['bl-design', D.design, ['AI image seats', 'AI 绘图账号'], 'seats', 11600, 16, 15],
  ['bl-shop', D.shop, CHAT, 'seats', 9600, 48, 41],
  ['bl-stores', D.stores, CHAT, 'seats', 7200, 36, 7],
  ['bl-mkt', D.marketing, CHAT, 'seats', 7000, 35, 22],
  ['bl-mkt-design', D.marketing, ['AI design seats', 'AI 设计账号'], 'seats', 6400, 8, 5],
  ['bl-wholesale', D.wholesale, CHAT, 'seats', 6000, 30, 24],
  ['bl-office-report', D.office, ['Report writer', '报告生成工具'], 'service', 5600],
  ['bl-restock', D.stores, ['Restock agent', '补货 Agent'], 'service', 4800],
  ['bl-office', D.office, CHAT, 'seats', 4000, 20, 11],
  ['bl-finance', D.finance, ['Reconciliation agent', '对账 Agent'], 'service', 3200],
  ['bl-legal', D.legal, ['Contract checker', '合同审核工具'], 'service', 2900],
  ['bl-hr-cv', D.hr, ['Résumé screening', '简历筛选工具'], 'service', 2800],
  ['bl-hr', D.hr, CHAT, 'seats', 2400, 12, 9],
];

// [key, title, work, blocker, status, owner, due, plan]
const FIX = [
  ['fx-quote', ['Let the sales director approve discounts up to 8%', '8% 以内的折扣由业务总监直接批'], 'wf-quote', 'approval', 'open', P.xu, '2026-12-11',
    ['51 of last month’s 70 quotes asked for 8% or less and every one was approved. Let the director sign those; the owner sees only the rest.', '上个月 70 份报价里有 51 份折扣在 8% 以内，全都批了。这些让总监签，老板只看剩下的。']],
  ['fx-video', ['Time short videos again with the new tool', '换了新工具，重新给短视频计时'], 'wf-video', 'not-measured', 'open', P.gao, '2026-12-10',
    ['Take the 20 latest videos and read the times from the shared table.', '取最近 20 条视频，从共享表格里读时间。']],
  ['fx-listing-vote', ['Replace the product meeting with a 48-hour online yes or no', '选品会改成线上过单，48 小时不回就算同意'], 'wf-listing', 'approval', 'in-progress', P.lin, '2026-12-18',
    ['Put each sample in the shared table with price, cost and competitor. Buyers tick yes or no within 48 hours; silence means yes.', '每个样品进共享表，写上售价、成本和竞品。采购 48 小时内打勾或打叉，不回就算同意。']],
  ['fx-listing-brief', ['One product card for copy, photos and compliance', '文案、图片、合规共用一张新品卡'], 'wf-photo', 'disconnected', 'open', P.fang, '2026-12-25',
    ['The shop’s agent writes the brief into the product card; Design and Compliance read it from there instead of asking in chat.', '电商部的 Agent 把需求写进新品卡，设计和合规直接从卡里读，不用再到群里问。']],
  ['fx-weekly', ['Stop nine reports; read one table', '停掉九份周报，改看一张表'], 'wf-weekly', 'nobody-reads', 'open', P.he, '2026-12-20',
    ['Each department’s agent fills five numbers every Friday. The owner asks questions; nobody writes a report.', '每个部门的 Agent 周五填五个数，老板有问题直接问，没人再写周报。']],
  ['fx-promo', ['Return the 13 marketing seats nobody uses', '退掉市场部没人用的 13 个账号'], 'wf-promo', 'unused', 'in-progress', P.gao, '2026-12-22',
    ['35 seats paid, 22 used in the last 30 days.', '买了 35 个，近 30 天只有 22 个在用。']],
  ['fx-creator', ['Find out how long booking a creator took before AI', '补上达人合作以前要多久'], 'wf-creator', 'not-measured', 'open', P.gao, '2026-12-19',
    ['Read the first and last message of ten bookings from early 2025.', '翻 2025 年初的十次合作，看第一条和最后一条消息的时间。']],
  ['fx-returns', ['Share the refund rules as one agent for every channel', '把退款规则做成全渠道共用的 Agent'], 'wf-returns', 'disconnected', 'done', P.zhou, '2026-10-30',
    ['Four chat groups had four versions of the rules. One agent now reads one page.', '以前四个客服群四套说法，现在一个 Agent 只认一页规则。']],
];

/** The sample rows in one language. */
export function demoRecordsFor(locale) {
  const at = locale === 'zh-CN' ? 1 : 0;
  const x = (pair) => pair[at];
  const num = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
  const workflows = WORK.map(([key, name, department, owner, fromTo, bd, bh, nd, nh, timed, jobs, rate, cost, mode, note]) => {
    const fields = { name: x(name), department: x(department), owner: x(owner), 'from-to': x(fromTo), 'now-days': nd, 'now-hours': nh, 'measured-on': timed, 'jobs-per-month': jobs, 'hour-cost': rate, 'ai-cost': cost, 'ai-mode': mode, note: x(note) };
    if (bd != null) Object.assign(fields, { 'before-days': bd, 'before-hours': bh });
    return { key, fields };
  });
  const timings = WORK.flatMap(([key, name, , , , bd, bh, nd, nh, timed]) => {
    const row = (period, date, days, hours, source, sample) => ({ key: `tm-${key.slice(3)}-${period}`, fields: {
      title: at ? `${name[1]}：${num.format(days)} 天，动手 ${num.format(hours)} 小时` : `${name[0]}: ${num.format(days)} days, ${num.format(hours)} hands-on hours`,
      workflow: key, period, 'timed-on': date, days, hours, sample, 'written-by': x(AGENT), source: x(source),
    } });
    const now = row('now', timed, nd, nh, SOURCE[key], SAMPLE[key] || 20);
    return bd == null ? [now] : [row('before', '2026-02-27', bd, bh, SRC.people, 10), now];
  });
  const bills = BILL.map(([key, department, tool, kind, amount, seats, used]) => {
    const fields = { title: `${x(department)} · ${x(tool)}`, department: x(department), kind, 'billed-on': '2026-11-30', amount, 'written-by': x(BILLS) };
    if (seats) Object.assign(fields, { seats, 'seats-used': used });
    return { key, fields };
  });
  const fixes = FIX.map(([key, title, workflow, blocker, status, owner, due, plan]) => ({ key, fields: { title: x(title), workflow, blocker, status, owner: x(owner), 'due-date': due, 'proposed-by': x(AGENT), plan: x(plan) } }));
  return { workflows, timings, bills, fixes };
}

/** What a fresh install opens on. */
export const demoRecords = demoRecordsFor('zh-CN');
