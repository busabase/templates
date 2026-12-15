// Sample rows for one fictional company: Pebblecoast Home (砾岸家居), a
// home-goods company with a cross-border shop, 36 stores and a wholesale arm,
// 620 people, on Monday 2026-12-14. Every name and number is fictional. Money
// is in yuan.
//
// Every text is written twice, [English, 中文]. A fresh install opens on the
// Chinese rows (`demoRecords`, which scripts/sync-content.mjs writes into
// content/<base>/records.ndjson); `?demo=1` shows the language of the page.
//
// Relation values name another row's `key`.

const D = {
  boss: ['Owner', '老板'], shop: ['Online shop', '电商部'], design: ['Design', '设计部'], service: ['Customer service', '客服部'], finance: ['Finance', '财务部'],
  marketing: ['Marketing', '市场部'], stores: ['Store operations', '门店运营部'], wholesale: ['Wholesale', '批发部'], hr: ['People', '人事部'], legal: ['Legal & admin', '法务行政部'], buying: ['Purchasing', '采购部'],
};
const P = {
  boss: ['Shen Guodong (owner)', '沈国栋（老板）'], lin: ['Lin Xiao', '林晓'], zhou: ['Zhou Min', '周敏'], chen: ['Chen Rui', '陈锐'], gao: ['Gao Yuan', '高远'], wu: ['Wu Di', '吴迪'],
  xu: ['Xu Lan', '徐岚'], fang: ['Fang Hao', '方浩'], tang: ['Tang Yue', '唐悦'], luo: ['Luo Bin', '罗斌'], mei: ['Mei Ting', '梅婷'],
};
const WHO = { boss: 'boss', lin: 'shop', zhou: 'service', chen: 'finance', gao: 'marketing', wu: 'stores', xu: 'wholesale', fang: 'design', tang: 'hr', luo: 'legal', mei: 'buying' };
const AGENT = ['Runner agent · Claude Code', '跑腿 Agent · Claude Code'];

// [key, title, kind, status, pushed by, money, started, promised by, done on, note, stops]
// stop: [what they have to do, who, need, received, passed on, brief, advice]
const JOBS = [
  ['jb-lease', ['Lease for the new Suzhou store', '苏州新店租约'], 'contract', 'moving', 'wu', 2400000, '2026-12-03', '2026-12-18', '', ['Five years in the Harbour Mall. The landlord holds the unit until Friday.', '海港城商场，五年。房东只把铺位留到周五。'], [
    [['Compare the lease with our standard', '对照公司范本看租约'], 'luo', 'work', '2026-12-03', '2026-12-04'],
    [['Say yes or no to the lease', '定这份租约签不签'], 'boss', 'decision', '2026-12-04', '', ['Rent rises 8% a year; our other stores pay 5%. Everything else matches our standard. The landlord gave way on this twice last year.', '租金每年涨 8%，别的店都是 5%，其余条款和范本一致。这个房东去年两次都让步了。'], 'ask'],
  ]],
  ['jb-sofa', ['Put the Cloud sofa on sale', '「云朵」沙发上新'], 'launch', 'moving', 'lin', 900000, '2026-12-01', '2026-12-16', '', ['The main item for New Year. Ads are booked from December 20.', '元旦主推款，广告 12 月 20 日就开始投。'], [
    [['Write the product page', '写商品页'], 'lin', 'work', '2026-12-01', '2026-12-02'],
    [['Make the photos', '做商品图'], 'fang', 'work', '2026-12-02', '2026-12-07'],
    [['Approve the product and its price', '定这款上不上、卖多少'], 'boss', 'decision', '2026-12-07', '', ['Price ¥1,199, margin 42%. The closest rival sells at ¥1,299. Samples scored 4.6 of 5 in three stores.', '定价 1,199 元，毛利 42%，最接近的竞品卖 1,299。样品在三家店试坐，评分 4.6。'], 'approve'],
  ]],
  ['jb-chenghai', ['Yearly quote for the Chenghai distributor', '澄海经销商年度报价'], 'quote', 'moving', 'xu', 640000, '2026-12-07', '2026-12-11', '', ['They ordered ¥580,000 last year and asked two other suppliers this time.', '去年拿了 58 万的货，今年同时问了另外两家。'], [
    [['Prepare the quote', '做报价单'], 'xu', 'work', '2026-12-07', '2026-12-08'],
    [['Approve a 7% discount', '批 7% 的折扣'], 'boss', 'decision', '2026-12-08', '', ['Margin stays at 31%. Paid on time for three years. Last year’s discount was 6%.', '打完折毛利还有 31%。三年没拖过款，去年给的是 6%。'], 'approve'],
  ]],
  ['jb-jinhe', ['Final payment to Jinhe Furniture', '锦禾家具尾款'], 'payment', 'moving', 'mei', 372000, '2026-12-08', '2026-12-12', '', ['They will not ship the January order until this is paid.', '这笔不付，一月的货他们不发。'], [
    [['Check the delivery against the invoice', '核对送货单和发票'], 'chen', 'work', '2026-12-08', '2026-12-09'],
    [['Approve the payment', '批这笔付款'], 'boss', 'decision', '2026-12-09', '', ['Three cartons short, worth ¥11,200. Purchasing has not agreed the deduction with them yet.', '少了 3 箱，值 11,200 元，采购还没和对方谈好扣款。'], 'ask'],
  ]],
  ['jb-nanning', ['Quote for the Nanning home store', '南宁家居卖场报价'], 'quote', 'moving', 'xu', 210000, '2026-12-09', '2026-12-15', '', ['First order from this customer.', '这家第一次下单。'], [
    [['Prepare the quote', '做报价单'], 'xu', 'work', '2026-12-09', '2026-12-10'],
    [['Approve a 5% discount', '批 5% 的折扣'], 'boss', 'decision', '2026-12-10', '', ['Margin stays at 33%. They pay half up front.', '打完折毛利还有 33%，对方先付一半。'], 'approve'],
  ]],
  ['jb-hotel', ['Furnish 220 rooms for the Dawnlight Hotel', '晨曦酒店 220 间客房软装'], 'order', 'moving', 'xu', 1860000, '2026-11-26', '2026-12-20', '', ['The hotel opens on January 18. Production needs 25 days.', '酒店 1 月 18 日开业，生产要 25 天。'], [
    [['Prepare the quote', '做报价单'], 'xu', 'work', '2026-11-26', '2026-11-27'],
    [['Approve a 9% discount', '批 9% 的折扣'], 'boss', 'decision', '2026-11-27', '2026-12-04', ['Largest order this quarter; margin 27%.', '本季度最大一单，毛利 27%。'], 'approve'],
    [['Confirm the deposit has arrived', '确认订金到账'], 'chen', 'work', '2026-12-08', ''],
  ]],
  ['jb-freight', ['Freight bill for November', '11 月物流月结'], 'payment', 'moving', 'mei', 118000, '2026-12-09', '2026-12-18', '', ['', ''], [
    [['Reconcile 214 shipments', '对 214 单运单'], 'chen', 'work', '2026-12-09', ''],
  ]],
  ['jb-clerk', ['Store manager for Shenzhen North', '深圳北店长'], 'hire', 'moving', 'wu', null, '2026-12-01', '2026-12-22', '', ['The current manager leaves on December 31.', '现任店长 12 月 31 日走。'], [
    [['Screen 46 résumés', '筛 46 份简历'], 'tang', 'work', '2026-12-01', '2026-12-03'],
    [['Give times to interview four people', '给出四个人的面试时间'], 'wu', 'information', '2026-12-03', ''],
  ]],
  ['jb-claim', ['Appeal a platform penalty', '平台扣款申诉'], 'other', 'moving', 'zhou', 86000, '2026-12-08', '2026-12-16', '', ['The platform closes the appeal on Wednesday night.', '平台周三晚上关闭申诉入口。'], [
    [['Write the appeal', '写申诉材料'], 'zhou', 'work', '2026-12-08', '2026-12-09'],
    [['Send the original supplier invoices', '提供供应商原始发票'], 'lin', 'information', '2026-12-09', ''],
  ]],
  ['jb-rattan', ['Put the rattan boxes on sale', '藤编收纳盒上新'], 'launch', 'moving', 'lin', 480000, '2026-12-10', '2026-12-24', '', ['', ''], [
    [['Write the product page', '写商品页'], 'lin', 'work', '2026-12-10', '2026-12-11'],
    [['Make the photos', '做商品图'], 'fang', 'work', '2026-12-11', ''],
  ]],
  ['jb-creator', ['Yearly deal with five creators', '五位达人年度合作'], 'contract', 'moving', 'gao', 300000, '2026-12-10', '2026-12-23', '', ['', ''], [
    [['Agree prices and posts', '谈好价格和条数'], 'gao', 'work', '2026-12-10', '2026-12-12'],
    [['Check the five contracts', '看五份合同'], 'luo', 'work', '2026-12-12', ''],
  ]],
  ['jb-overseas', ['Restock the overseas warehouse', '海外仓补货'], 'order', 'moving', 'lin', 760000, '2026-12-11', '2026-12-28', '', ['', ''], [
    [['List what is running out', '列出快断货的款'], 'lin', 'work', '2026-12-11', '2026-12-12'],
    [['Place the orders', '下采购单'], 'mei', 'work', '2026-12-12', ''],
  ]],
  ['jb-newyear', ['New Year promotion', '元旦促销'], 'other', 'moving', 'gao', 150000, '2026-12-07', '2026-12-20', '', ['', ''], [
    [['Write the plan', '写方案'], 'gao', 'work', '2026-12-07', '2026-12-10'],
    [['Set the budget', '定预算'], 'chen', 'work', '2026-12-10', '2026-12-12'],
    [['Confirm stock in 36 stores', '确认 36 家店的库存'], 'wu', 'information', '2026-12-12', ''],
  ]],
  ['jb-giftbox', ['Gift boxes for a company order', '企业团购礼盒'], 'order', 'moving', 'xu', 95000, '2026-12-13', '2026-12-26', '', ['', ''], [
    [['Prepare the quote', '做报价单'], 'xu', 'work', '2026-12-13', ''],
  ]],
  ['jb-wuhan', ['Quote for a Wuhan decorator', '武汉装修公司报价'], 'quote', 'done', 'xu', 88000, '2026-12-01', '2026-12-05', '2026-12-08', ['Signed after the price was approved on the sixth day.', '等了六天批下来才签。'], [
    [['Prepare the quote', '做报价单'], 'xu', 'work', '2026-12-01', '2026-12-01'],
    [['Approve a 4% discount', '批 4% 的折扣'], 'boss', 'decision', '2026-12-01', '2026-12-07'],
    [['Send and sign', '发出并签下'], 'xu', 'work', '2026-12-07', '2026-12-08'],
  ]],
  ['jb-lamp', ['Put the Harbour lamp on sale', '「港湾」台灯上新'], 'launch', 'done', 'lin', 260000, '2026-11-25', '2026-12-04', '2026-12-09', ['', ''], [
    [['Write the page and make photos', '写页面、做图'], 'fang', 'work', '2026-11-25', '2026-11-28'],
    [['Approve the product and its price', '定这款上不上、卖多少'], 'boss', 'decision', '2026-11-28', '2026-12-08'],
    [['Publish', '上架'], 'lin', 'work', '2026-12-08', '2026-12-09'],
  ]],
  ['jb-packaging', ['Pay the packaging supplier', '包材供应商付款'], 'payment', 'done', 'mei', 46000, '2026-12-03', '2026-12-08', '2026-12-09', ['', ''], [
    [['Check the delivery', '核对送货'], 'chen', 'work', '2026-12-03', '2026-12-04'],
    [['Approve the payment', '批这笔付款'], 'boss', 'decision', '2026-12-04', '2026-12-08'],
    [['Pay', '付款'], 'chen', 'work', '2026-12-08', '2026-12-09'],
  ]],
];

// [key, kind of decision, decides now, could decide, limit, asked, approved, wait, status, reason]
const LIMITS = [
  ['lm-discount', ['Wholesale discounts', '批发折扣'], 'boss', 'xu', ['Up to 8%', '8% 以内'], 148, 148, 4.1, 'suggested', ['Every one was approved. Two customers bought elsewhere while they waited.', '148 次全批了。等的时候有两个客户去了别家。']],
  ['lm-pay-small', ['Supplier payments that match the delivery', '已对上账的供应商付款'], 'boss', 'chen', ['Up to ¥50,000', '5 万以内'], 212, 212, 2.6, 'suggested', ['Finance has already matched delivery, invoice and order. Nothing was ever changed.', '财务已经把送货、发票、订单对上了，从来没改过一笔。']],
  ['lm-launch', ['New products', '新品上不上'], 'boss', 'lin', ['Margin over 40% and samples over 4 of 5', '毛利 40% 以上、样品 4 分以上'], 46, 45, 5.8, 'suggested', ['One was refused, and it scored 3.1.', '只否过一款，那款评分 3.1。']],
  ['lm-refund', ['Refunds that fit the rules', '符合规则的退款'], 'zhou', 'zhou', ['Up to ¥200', '200 元以内'], 1930, 1930, 0.1, 'handed-over', ['Handed to the customer service agent in October.', '十月起交给客服 Agent 直接处理。']],
  ['lm-pay-large', ['Payments over ¥50,000', '5 万以上的付款'], 'boss', '', ['', ''], 37, 33, 2.9, 'keep', ['Four were sent back with good reason.', '退回过 4 笔，都有道理。']],
  ['lm-lease', ['Store leases', '门店租约'], 'boss', '', ['', ''], 3, 2, 8.5, 'keep', ['Few, large and for five years.', '次数少、金额大、一签五年。']],
];

const WEEKS = [
  { key: 'wk-dec-06', status: 'final', end: '2026-12-06', finished: 5, stuck: 6, money: 3120000, title: ['Week to Dec 6', '截至 12 月 6 日'],
    body: ['**5 finished, 6 stuck, ¥3,120,000 held up.**\n\nThree of the six were waiting for you. The hotel order got its discount on Friday, seven days after it was asked.\n\n**One change:** let Xu Lan approve wholesale discounts up to 8%.', '**办完 5 件，卡住 6 件，压着 312 万。**\n\n六件里三件在等您。晨曦酒店的折扣周五才批，从提出来算过了七天。\n\n**改一处：**8% 以内的批发折扣让徐岚直接定。'] },
  { key: 'wk-dec-13', status: 'draft', end: '2026-12-13', finished: 3, stuck: 9, money: 6586000, title: ['Week to Dec 13', '截至 12 月 13 日'],
    body: ['**3 finished, 9 stuck, ¥6,586,000 held up.**\n\n**Five are waiting for you:** the Suzhou lease (10 days; the landlord holds it until Friday), the Cloud sofa, the Chenghai quote, the Jinhe payment, the Nanning quote. Briefs are ready; about ten minutes for all five.\n\n**The other four:** the hotel deposit and the freight bill are with Finance; the Shenzhen interviews with Wu Di; supplier invoices for the platform appeal with Lin Xiao, and that closes on Wednesday.\n\n**One change:** hand over wholesale discounts up to 8%. In 90 days you were asked 148 times and said yes 148 times; people waited four days each time.', '**办完 3 件，卡住 9 件，压着 658.6 万。**\n\n**五件在等您：**苏州租约（10 天了，房东只留到周五）、云朵沙发、澄海报价、锦禾尾款、南宁报价。要点都备好了，五件一共十分钟。\n\n**另外四件：**酒店订金和物流月结在财务；深圳面试时间在吴迪；平台申诉要的发票在林晓，周三就截止。\n\n**改一处：**8% 以内的批发折扣放出去。90 天问了您 148 次，您批了 148 次，每次大家等四天。'] },
];

/** The sample rows in one language. */
export function demoRecordsFor(locale) {
  const at = locale === 'zh-CN' ? 1 : 0;
  const x = (pair) => pair[at];
  const put = (fields, slug, value) => { if (value !== '' && value != null) fields[slug] = value; };
  const jobs = [], handoffs = [];
  for (const [key, title, kind, status, owner, value, started, due, done, note, stops] of JOBS) {
    const fields = { title: x(title), kind, status, owner: x(P[owner]), 'started-on': started, 'due-date': due };
    put(fields, 'value', value); put(fields, 'done-on', done); put(fields, 'note', x(note));
    jobs.push({ key, fields });
    stops.forEach(([what, who, need, received, passed, brief, advice], index) => {
      const stop = { title: x(what), job: key, department: x(D[WHO[who]]), person: x(P[who]), need, 'received-on': received, 'written-by': x(AGENT) };
      put(stop, 'finished-on', passed); if (brief) stop.brief = x(brief); put(stop, 'advice', advice);
      handoffs.push({ key: `${key.replace('jb-', 'ho-')}-${index + 1}`, fields: stop });
    });
  }
  const limits = LIMITS.map(([key, title, now, could, limit, asked, approved, wait, status, reason]) => {
    const fields = { title: x(title), 'decides-now': x(P[now]), asked, approved, 'wait-days': wait, status, 'counted-on': '2026-12-11', reason: x(reason) };
    if (could) fields['could-decide'] = x(P[could]);
    put(fields, 'limit', x(limit));
    return { key, fields };
  });
  const weeklies = WEEKS.map((week) => ({ key: week.key, fields: { title: x(week.title), status: week.status, 'week-end': week.end, finished: week.finished, stuck: week.stuck, 'money-stuck': week.money, 'written-by': x(AGENT), body: x(week.body) } }));
  return { jobs, handoffs, limits, weeklies };
}

/** What a fresh install opens on. */
export const demoRecords = demoRecordsFor('zh-CN');
