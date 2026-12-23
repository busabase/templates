// Sample rows for one fictional company: Pebblecoast Home (砾岸家居), a
// home-goods company with a cross-border shop, 36 stores and a wholesale arm,
// 620 people, on the morning of Monday 2026-12-14. Every name and number is
// fictional. Money is in yuan.
//
// Every text is written twice, [English, 中文]. A fresh install opens on the
// Chinese rows (`demoRecords`, which scripts/sync-content.mjs writes into
// content/<base>/records.ndjson); `?demo=1` shows the language of the page.
//
// Relation values name another row's `key`. Each number's latest value is its
// latest daily report; the unit test checks it.

const TODAY = '2026-12-14';
const D = {
  shop: ['Online shop', '电商部'], service: ['Customer service', '客服部'], finance: ['Finance', '财务部'], marketing: ['Marketing', '市场部'], stores: ['Store operations', '门店运营部'],
  wholesale: ['Wholesale', '批发部'], hr: ['People', '人事部'], buying: ['Purchasing', '采购部'], warehouse: ['Warehouse', '仓储部'],
};
const BOT = {
  shop: ['Shop agent · Claude Code', '电商 Agent · Claude Code'], service: ['Service agent · Codex', '客服 Agent · Codex'], finance: ['Finance agent · Claude Code', '财务 Agent · Claude Code'], marketing: ['Marketing agent · Claude Code', '市场 Agent · Claude Code'], stores: ['Stores agent · Codex', '门店 Agent · Codex'],
  wholesale: ['Wholesale agent · Claude Code', '批发 Agent · Claude Code'], hr: ['People agent · Codex', '人事 Agent · Codex'], buying: ['Purchasing agent · Claude Code', '采购 Agent · Claude Code'], warehouse: ['Warehouse agent · Codex', '仓储 Agent · Codex'],
};
const CHECKER = ['Checker agent · Claude Code', '对数 Agent · Claude Code'];
const LASTWEEK = ['the same day last week', '上周同一天'];

// [key, name, department, what it counts, unit, value, compare, compared with, better, alarm,
//  every day, source, days reported (oldest to newest; the last is `value`), note]
const NUMBERS = [
  ['nb-stores', ['Store sales yesterday', '门店昨天卖了'], 'stores', ['Money taken at the tills of 36 stores, less returns at the till', '36 家店收银台实收，扣掉当场退货'], 'money', 538000, 561000, LASTWEEK, 'higher', 400000, 'yes', ['Till system', '收银系统'], [402000, 388000, 415000, 431000, 476000, 572000, 538000]],
  ['nb-shop', ['Online sales yesterday', '网店昨天卖了'], 'shop', ['Orders paid on all platforms, before returns', '各平台已付款订单，没扣退货'], 'money', 412000, 386000, LASTWEEK, 'higher', 250000, 'yes', ['Shop platforms', '各电商平台后台'], [341000, 329000, 352000, 367000, 398000, 455000, 412000]],
  ['nb-cash', ['Cash in the bank', '账上现金'], 'finance', ['All company accounts at 8:00, loans not counted', '早上 8 点所有公司账户余额，不算贷款额度'], 'money', 18600000, 19900000, ['last Monday', '上周一'], 'higher', 15000000, 'yes', ['Bank accounts', '银行账户'], [19900000, 19400000, 19500000, 19100000, 18800000, 18800000, 18600000]],
  ['nb-complaints', ['Complaints yesterday', '昨天客诉'], 'service', ['New complaints on every channel, the same customer counted once', '所有渠道新增投诉，同一个客人只算一次'], 'count', 46, 29, LASTWEEK, 'lower', 40, 'yes', ['Service tickets', '客服工单'], [27, 31, 28, 33, 37, 41, 46], ['17 of the 46 are about peeling paint on the oak coffee table.', '46 起里有 17 起是橡木茶几掉漆。']],
  ['nb-signed', ['Wholesale orders signed this month', '批发本月签了几单'], 'wholesale', ['Contracts signed by both sides', '双方都签了字的合同'], 'count', 12, 9, ['the same days last month', '上月同期'], 'higher', null, 'no', ['Sales table', '销售登记表']],
  ['nb-deposits', ['Wholesale deposits received this month', '批发本月收到几笔订金'], 'finance', ['Deposits that reached a company account', '已经到公司账户的订金'], 'count', 8, 9, ['the same days last month', '上月同期'], 'higher', null, 'no', ['Bank accounts', '银行账户']],
  ['nb-sofa-stock', ['Cloud sofa in stock', '云朵沙发现货'], 'warehouse', ['Sets that can ship today, reserved ones not counted', '今天能发的套数，已被订走的不算'], 'count', 420, null, null, 'neither', null, 'no', ['Warehouse system', '仓库系统']],
  ['nb-sofa-plan', ['Cloud sofa planned for New Year', '云朵沙发元旦计划卖'], 'marketing', ['Sets the New Year promotion is planned to sell', '元旦促销方案里打算卖的套数'], 'count', 1500, null, null, 'neither', null, 'no', ['Promotion plan', '促销方案']],
  ['nb-table-bad', ['Oak coffee table: paint complaints, 7 days', '橡木茶几 7 天掉漆投诉'], 'service', ['Complaints that mention peeling paint', '提到掉漆的投诉'], 'count', 38, 4, ['the week before', '前一周'], 'lower', 10, 'no', ['Service tickets', '客服工单']],
  ['nb-table-order', ['Oak coffee table on order', '橡木茶几在途'], 'buying', ['Ordered from the factory, not received yet', '已向工厂下单、还没到货的张数'], 'count', 1200, null, null, 'neither', null, 'no', ['Purchase orders', '采购单']],
  ['nb-ad-sales', ['Sales from ads this month', '本月广告带来的销售'], 'marketing', ['Orders placed after an ad, before returns', '看了广告下的单，没扣退货'], 'money', 1240000, 1080000, ['the same days last month', '上月同期'], 'higher', null, 'no', ['Ad platforms', '广告平台']],
  ['nb-ad-cash', ['Money received from those orders', '这些订单实际到账'], 'finance', ['The same orders, after returns, coupons and platform fees', '同一批订单，扣掉退货、优惠券和平台费'], 'money', 710000, 690000, ['the same days last month', '上月同期'], 'higher', null, 'no', ['Platform payouts', '平台结算单']],
  ['nb-staff', ['People employed', '在职人数'], 'hr', ['On the staff list today, trial staff included', '今天花名册上的人，含试用期'], 'count', 621, 618, ['a month ago', '一个月前'], 'neither', null, 'no', ['Staff list', '花名册']],
  ['nb-payroll', ['People on this month’s payroll', '这个月发工资的人数'], 'finance', ['Names in the December payroll file', '12 月工资表里的人数'], 'count', 634, 618, ['last month', '上个月'], 'neither', null, 'no', ['Payroll file', '工资表']],
  ['nb-shipped', ['Parcels shipped yesterday', '昨天发出包裹'], 'warehouse', ['Parcels handed to a carrier', '已交给快递的包裹'], 'count', 1870, 1790, LASTWEEK, 'higher', null, 'no', ['Warehouse system', '仓库系统'], null, ['The warehouse system was being updated over the weekend.', '周末仓库系统在升级。'], '2026-12-12'],
];

// What a count is counted in, for “4 orders apart” and 「差 4 单」.
const COUNTED = {
  'nb-complaints': ['complaints', '起'], 'nb-signed': ['orders', '单'], 'nb-deposits': ['deposits', '笔'], 'nb-sofa-stock': ['sets', '套'], 'nb-sofa-plan': ['sets', '套'],
  'nb-table-bad': ['complaints', '起'], 'nb-table-order': ['tables', '张'], 'nb-staff': ['people', '人'], 'nb-payroll': ['people', '人'], 'nb-shipped': ['parcels', '件'],
};

// [key, title, kind, status, left, says, right, says, money, found, settle by, who, question, why]
const CONFLICTS = [
  ['cf-sofa', ['420 Cloud sofas in stock, 1,500 about to be advertised', '云朵沙发只有 420 套，广告要卖 1,500 套'], 'plans', 'open', 'nb-sofa-plan', ['We sell 1,500 sets over New Year.', '元旦要卖 1,500 套。'], 'nb-sofa-stock', ['We have 420.', '仓库只有 420 套。'], 1294920, '2026-12-14', '2026-12-18', ['Gao Yuan and Mei Ting', '高远、梅婷'],
    ['Advertise another sofa, or move the ads to January 6?', '换一款主推，还是把广告推到 1 月 6 日？'],
    ['Ads start on December 20. The factory can deliver the next 1,200 sets on January 6 at the earliest. Marketing’s agent never saw the stock.', '广告 12 月 20 日开投，工厂最快 1 月 6 日才能再交 1,200 套。市场部的 Agent 看不到库存。']],
  ['cf-ads', ['¥1,240,000 sold through ads, ¥710,000 received', '广告说卖了 124 万，到账只有 71 万'], 'numbers', 'open', 'nb-ad-sales', ['Ads brought in ¥1,240,000.', '广告带来 124 万销售。'], 'nb-ad-cash', ['¥710,000 of that reached us.', '到账 71 万。'], 530000, '2026-12-13', '2026-12-17', ['Gao Yuan and Chen Rui', '高远、陈锐'],
    ['From now on, judge ads by money received?', '以后广告好不好，按到账算，行不行？'],
    ['31% was returned; coupons and platform fees took the rest. At ¥480,000 spent on ads, one yuan brings in 2.6 by Marketing’s count and 1.5 by Finance’s.', '退货占 31%，其余是优惠券和平台费。广告花了 48 万，按市场部算一块钱换回 2.6 元，按财务算只有 1.5 元。']],
  ['cf-table', ['38 complaints about a table we just ordered 1,200 more of', '茶几掉漆被投诉 38 次，采购又订了 1,200 张'], 'plans', 'open', 'nb-table-bad', ['38 customers say the paint peels.', '38 个客人说掉漆。'], 'nb-table-order', ['1,200 more are on the way.', '又订了 1,200 张，在路上。'], 504000, '2026-12-14', '2026-12-15', ['Zhou Min and Mei Ting', '周敏、梅婷'],
    ['Stop the 1,200 until the factory changes the paint?', '这 1,200 张先停，等工厂换了漆再收？'],
    ['All 38 came from the November batch. Purchasing ordered the same table with the same paint on Friday. The factory starts painting on Wednesday.', '38 起都是 11 月那一批。采购周五又下了同一款、同一种漆，工厂周三开始上漆。']],
  ['cf-orders', ['12 orders signed, 8 deposits received', '签了 12 单，只收到 8 笔订金'], 'numbers', 'open', 'nb-signed', ['We signed 12 orders.', '签了 12 单。'], 'nb-deposits', ['Eight deposits came in.', '只到了 8 笔订金。'], 356000, '2026-12-14', '2026-12-16', ['Xu Lan and Chen Rui', '徐岚、陈锐'], ['', ''],
    ['Two customers promised to pay on Wednesday. One paid under its old company name and Finance has now found it. The fourth contract was never sent to Finance.', '两家说好周三付。一家用旧公司名付的，财务刚找到。还有一份合同，销售一直没发给财务。']],
  ['cf-payroll', ['621 people employed, 634 about to be paid', '在职 621 人，工资要发 634 人'], 'numbers', 'open', 'nb-staff', ['621 people work here.', '在职 621 人。'], 'nb-payroll', ['634 are in the December payroll.', '12 月工资表里有 634 人。'], 97500, '2026-12-14', '2026-12-15', ['Tang Yue and Chen Rui', '唐悦、陈锐'], ['', ''],
    ['Eleven store clerks left in November and are still in the file; two people appear twice. Salaries go out tomorrow.', '11 个店员 11 月就离职了，还在工资表里；另外 2 个人重复。工资明天就发。']],
  ['cf-lamp', ['Two prices for the Harbour lamp', '「港湾」台灯两个价'], 'numbers', 'settled', null, ['Online it is ¥199.', '网店卖 199。'], null, ['In stores it is ¥229.', '门店卖 229。'], 18000, '2026-12-08', '2026-12-10', ['Lin Xiao and Wu Di', '林晓、吴迪'], ['', ''],
    ['The online discount had no end date. Both sell at ¥229 since December 10.', '网店的折扣忘了设结束日期。12 月 10 日起都卖 229。']],
];

const BRIEFS = [
  { key: 'br-dec-14', day: TODAY, status: 'draft', open: 5, money: 2782420, title: ['Monday, December 14', '12 月 14 日 周一'],
    body: ['Stores and shop took **¥950,000** yesterday, about the same as last Sunday. Cash is ¥18,600,000. **Complaints are up to 46**, past the line of 40, and most of the rise is one coffee table.\n\n**Only you can decide**\n1. Cloud sofa: 420 in stock, ads about to sell 1,500. Another sofa, or move the ads to January 6?\n2. Ads: judge them by money received from now on?\n3. Coffee table: stop the 1,200 on order until the paint is changed? The factory starts on Wednesday.\n\n**Being sorted out**\n- 12 orders signed, 8 deposits in. Two pay on Wednesday, one is found, one contract never reached Finance.\n- Payroll has 13 people too many. Finance corrects it today; salaries go out tomorrow.\n\n**Not reported:** the warehouse’s parcels.',
      '昨天门店加网店一共卖了 **95 万**，和上周日差不多。账上现金 1,860 万。**客诉涨到 46 起**，过了 40 的线，多出来的大半是同一款茶几。\n\n**只有您能定的**\n1. 云朵沙发：现货 420 套，广告要卖 1,500 套。换一款主推，还是广告推到 1 月 6 日？\n2. 广告好不好，以后按到账算，行不行？\n3. 掉漆的茶几，在路上的 1,200 张先停？工厂周三就开始上漆。\n\n**已经在处理的**\n- 签了 12 单，到了 8 笔订金：两家周三付，一家找到了，还有一份合同没发给财务。\n- 工资表多了 13 个人，财务今天改，明天发工资。\n\n**没报数的：**仓库的发货量。'] },
  { key: 'br-dec-13', day: '2026-12-13', status: 'sent', open: 1, money: 530000, title: ['Sunday, December 13', '12 月 13 日 周日'],
    body: ['Stores and shop took **¥1,027,000** on Saturday, the best day this month. Complaints 41.\n\n**New:** ads claim ¥1,240,000 of sales this month; Finance has received ¥710,000.', '周六门店加网店卖了 **102.7 万**，这个月最好的一天。客诉 41 起。\n\n**新发现：**广告说这个月带来 124 万销售，财务到账只有 71 万。'] },
];

/** The sample rows in one language. */
export function demoRecordsFor(locale) {
  const at = locale === 'zh-CN' ? 1 : 0;
  const x = (pair) => pair[at];
  const put = (fields, slug, value) => { if (value !== '' && value != null) fields[slug] = value; };
  const dayBack = (count) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - count * 86400000).toISOString().slice(0, 10);
  const format = new Intl.NumberFormat('en-US');
  const numbers = [], reports = [];
  const word = (key) => (COUNTED[key] ? { 'counted-in': x(COUNTED[key]) } : {});
  for (const [key, name, department, meaning, unit, value, compare, what, better, alarm, daily, source, history, note, reported = TODAY] of NUMBERS) {
    const fields = { name: x(name), department: x(D[department]), meaning: x(meaning), unit, ...word(key), value, better, 'reported-on': reported, 'every-day': daily };
    put(fields, 'compare', compare); if (what) fields['compare-what'] = x(what); put(fields, 'alarm', alarm); if (note) fields.note = x(note);
    numbers.push({ key, fields });
    const series = history || [value];
    series.forEach((reading, index) => {
      const day = history ? dayBack(series.length - 1 - index) : reported;
      reports.push({ key: `${key.replace('nb-', 'rp-')}-${day.slice(5)}`, fields: { title: `${x(name)}${at ? '：' : ': '}${unit === 'money' ? '¥' : ''}${format.format(reading)}`, number: key, 'reported-on': day, value: reading, 'written-by': x(BOT[department]), writer: 'agent', source: x(source) } });
    });
  }
  const conflicts = CONFLICTS.map(([key, title, kind, status, left, leftSays, right, rightSays, money, found, settle, who, question, why]) => {
    const fields = { title: x(title), kind, status, 'left-says': x(leftSays), 'right-says': x(rightSays), money, 'found-on': found, 'settle-by': settle, who: x(who), why: x(why) };
    put(fields, 'left', left); put(fields, 'right', right); put(fields, 'question', x(question));
    return { key, fields };
  });
  const briefs = BRIEFS.map((brief) => ({ key: brief.key, fields: { title: x(brief.title), status: brief.status, day: brief.day, 'open-conflicts': brief.open, money: brief.money, 'written-by': x(CHECKER), body: x(brief.body) } }));
  return { numbers, reports, conflicts, briefs };
}

/** What a fresh install opens on. */
export const demoRecords = demoRecordsFor('zh-CN');
