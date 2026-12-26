// Sample rows for one fictional company: Pebblecoast Home (砾岸家居), a
// home-goods maker, on Monday 2026-12-28. Every company, person and number is
// fictional.
//
// Every text is written twice, [English, 中文]. A fresh install opens on the
// Chinese rows (`demoRecords`, which scripts/sync-content.mjs writes into
// content/<base>/records.ndjson); `?demo=1` shows the language of the page.
//
// Relation values name another row's `key`.

const P = {
  wuQian: ['Wu Qian', '吴倩'], fengBo: ['Feng Bo', '冯博'], geXin: ['Ge Xin', '葛新'], shenYi: ['Shen Yi', '沈屹'], suKe: ['Su Ke', '苏可'],
};
const RECORDING = ['Recording, transcribed', '录音转文字'];
const HAND = ['Typed notes', '手写笔记'];
const CALL = ['Call summary', '电话纪要'];

// [key, name, kind, city, owner, about, updated]
const COMPANIES = [
  ['co-haichuan', ['Haichuan Home', '海川家居'], 'customer', ['Guangzhou', '广州'], P.wuQian, ['Distributor with 14 stores in the south. Our largest wholesale customer.', '华南经销商，14 家门店，我们最大的批发客户。'], '2026-12-17'],
  ['co-beichen', ['Beichen Hotels', '北辰酒店'], 'customer', ['Beijing', '北京'], P.fengBo, ['Mid-range hotel chain. Plans to refit 12 hotels in 2027.', '中端连锁酒店，2027 年计划翻新 12 家。'], '2026-12-03'],
  ['co-mulin', ['Mulin Boards', '沐林板材'], 'supplier', ['Linyi', '临沂'], P.geXin, ['Supplies about 60% of our oak boards.', '我们约六成的橡木板从这里买。'], '2026-12-10'],
  ['co-yunfan', ['Yunfan Freight', '云帆物流'], 'supplier', ['Foshan', '佛山'], P.suKe, ['Delivers large items for the online shop.', '线上店的大件配送。'], '2026-11-12'],
  ['co-qingshan', ['Qingshan Capital', '青杉资本'], 'investor', ['Shanghai', '上海'], P.shenYi, ['Invests in consumer brands. Has followed us for a year.', '投消费品牌，关注我们一年了。'], '2026-11-20'],
  ['co-lanxi', ['Lanxi Studio', '兰溪设计'], 'partner', ['Hangzhou', '杭州'], P.suKe, ['Design studio for the joint spring range.', '春季联名系列的设计工作室。'], '2026-12-08'],
];

// [key, name, company, role, met, cares about, updated]
const PEOPLE = [
  ['pe-zhang', ['Zhang Qiming', '张启明'], 'co-haichuan', ['General manager', '总经理'], 'yes', ['On-time delivery matters more to him than price. He dislikes plans that change at the last minute.', '准时交货比价格更重要。不喜欢临时改方案。'], '2026-12-17'],
  ['pe-heli', ['He Li', '何丽'], 'co-haichuan', ['Purchasing manager', '采购经理'], 'yes', ['Checks every line of a quote. Wants payment terms in writing.', '报价会逐行核对。付款条件要写进合同。'], '2026-11-18'],
  ['pe-luo', ['Luo Yan', '罗岩'], 'co-beichen', ['Head of purchasing', '采购总监'], 'yes', ['Needs fire-safety reports before anything else.', '先看防火检测报告，再谈别的。'], '2026-12-03'],
  ['pe-tang', ['Tang Ning', '唐宁'], 'co-beichen', ['Project manager', '工程经理'], 'yes', ['Wants one contact for all fitting problems.', '安装出问题，希望只找一个人。'], '2026-12-03'],
  ['pe-wei', ['Wei Lai', '魏来'], 'co-beichen', ['VP operations, new in January', '运营副总，1 月上任'], 'no', null, '2026-12-22'],
  ['pe-mu', ['Mu Jianguo', '穆建国'], 'co-mulin', ['Owner', '老板'], 'yes', ['Gives better prices for a steady monthly volume.', '每月订量稳定，价格就好谈。'], '2026-12-10'],
  ['pe-cheng', ['Cheng Yue', '程越'], 'co-yunfan', ['Account manager', '客户经理'], 'yes', ['Asks for photos within 24 hours of any damage.', '破损要在 24 小时内给照片。'], '2026-11-12'],
  ['pe-gu', ['Gu Qing', '顾清'], 'co-qingshan', ['Partner', '合伙人'], 'yes', ['Looks at repeat purchases first, then growth.', '先看复购，再看增长。'], '2026-11-20'],
  ['pe-lan', ['Lan Yu', '蓝雨'], 'co-lanxi', ['Founder', '主理人'], 'yes', ['Will not change wood colours after sampling.', '打样后不接受再改木色。'], '2026-12-08'],
];

// [key, title, on, status, company, people, ours, source, notes]
const MEETINGS = [
  ['mt-hc-1', ['Haichuan: 2027 contract, first talk', '海川：2027 年合同第一次谈'], '2026-10-14', 'done', 'co-haichuan', ['pe-zhang', 'pe-heli'], P.wuQian, RECORDING,
    ['Zhang Qiming wants one price for all 14 stores. We offered 10% off and asked for a 30% deposit.\n\n- Flat 10% off for 2027\n- Deposit 30%', '张启明希望 14 家店统一价。我们给到 9 折，定金要 30%。\n\n- 2027 年统一 9 折\n- 定金 30%']],
  ['mt-hc-2', ['Haichuan: price and delivery', '海川：谈价格和交期'], '2026-11-18', 'done', 'co-haichuan', ['pe-zhang', 'pe-heli'], P.wuQian, RECORDING,
    ['Volume is likely to pass ¥2 million, so the flat discount became a tiered one. Peak-season delivery is fixed at 25 days.\n\n- 12% off from ¥2 million a year, 10% below that\n- 25 days in peak season, 0.5% off for each day late\n- We re-send 40 chairs with scratched legs', '全年采购可能超过 200 万，统一折扣改成阶梯价。旺季交期定为 25 天。\n\n- 全年满 200 万 8.8 折，不满 9 折\n- 旺季 25 天交货，晚一天减 0.5%\n- 40 把椅腿划伤的椅子，我们补发']],
  ['mt-hc-3', ['Haichuan: visit to the Guangzhou store', '海川：拜访广州门店'], '2026-12-17', 'done', 'co-haichuan', ['pe-zhang'], P.wuQian, HAND,
    ['Zhang Qiming is opening three stores and cash is tight until spring. The deposit goes down to 20%. He asked for exclusivity in Guangzhou; we did not answer.\n\n- Deposit 20%, balance before shipping\n- We bring the new coffee table sample by December 25\n- We send the contract with tiered prices by December 29\n- He confirms the opening dates of the three stores by December 26', '张启明要开 3 家新店，开春前资金紧，定金降到 20%。对方提出要广州独家，我们没有答复。\n\n- 定金 20%，发货前付清余款\n- 12 月 25 日前把新茶几样品送到\n- 12 月 29 日前把阶梯价版合同发过去\n- 对方 12 月 26 日前确认 3 家新店的开业日期']],
  ['mt-bc-1', ['Beichen: first meeting', '北辰：第一次见面'], '2026-10-28', 'done', 'co-beichen', ['pe-luo', 'pe-tang'], P.fengBo, RECORDING,
    ['They will test one hotel before signing for twelve. The sample rooms were planned for before New Year.\n\n- One sample hotel first, then the contract for 12\n- Sample rooms ready by December 31', '对方要先试一家，再签 12 家。样板间原定元旦前做好。\n\n- 先做 1 家样板店，通过再签 12 家\n- 样板间 12 月 31 日前交付']],
  ['mt-bc-2', ['Beichen: sample rooms', '北辰：样板间进度'], '2026-12-03', 'done', 'co-beichen', ['pe-luo', 'pe-tang'], P.fengBo, RECORDING,
    ['The building permit is late, so the sample rooms move to January 15. Luo Yan asked again for the fire-safety report.\n\n- Sample rooms ready by January 15\n- We send the fire-safety report by December 20\n- Tang Ning sends the final room plans by December 30\n- Luo Yan raised 60-day payment', '施工许可晚了，样板间改到 1 月 15 日。罗岩又问了一次防火检测报告。\n\n- 样板间 1 月 15 日交付\n- 12 月 20 日前我们给防火检测报告\n- 唐宁 12 月 30 日前给最终房型图\n- 罗岩提出 60 天账期']],
  ['mt-ml-1', ['Mulin: oak price', '沐林：橡木板价格'], '2026-11-05', 'done', 'co-mulin', ['pe-mu'], P.geXin, CALL, ['Oak price stays the same until the end of the year.', '橡木板价格年底前不变。']],
  ['mt-ml-2', ['Mulin: 2027 supply', '沐林：2027 年供货'], '2026-12-10', 'done', 'co-mulin', ['pe-mu'], P.geXin, HAND,
    ['Oak goes up 4% from January and is then fixed until June.\n\n- Up 4%, fixed until June 30\n- They send the new emission test report by December 18\n- We send the January volume forecast by January 5', '1 月起橡木板涨 4%，之后锁到 6 月。\n\n- 涨 4%，锁价到 6 月 30 日\n- 对方 12 月 18 日前寄新的环保检测报告\n- 我们 1 月 5 日前给 1 月订量预测']],
  ['mt-yf-1', ['Yunfan: damaged deliveries', '云帆：大件破损'], '2026-11-12', 'done', 'co-yunfan', ['pe-cheng'], P.suKe, CALL,
    ['Damage reached 1.6% in October. Above 1%, Yunfan pays in full.', '10 月破损率到了 1.6%。超过 1% 的部分由云帆全赔。']],
  ['mt-qs-1', ['Qingshan: autumn update', '青杉：秋季沟通'], '2026-09-22', 'done', 'co-qingshan', ['pe-gu'], P.shenYi, HAND, ['We are not raising money this year. A short update every quarter.', '今年不融资，每季度更新一次情况。']],
  ['mt-qs-2', ['Qingshan: lunch in Shanghai', '青杉：上海午餐'], '2026-11-20', 'done', 'co-qingshan', ['pe-gu'], P.shenYi, HAND,
    ['Gu Qing thinks spring is a better window.\n\n- Talk about a round in March 2027\n- We send the fourth-quarter numbers by January 10\n- Gu Qing introduces two hotel chains by December 31', '顾清认为开春时机更好。\n\n- 2027 年 3 月再谈融资\n- 我们 1 月 10 日前发四季度经营数据\n- 顾清 12 月 31 日前介绍 2 家连锁酒店']],
  ['mt-lx-1', ['Lanxi: spring range', '兰溪：春季联名'], '2026-12-08', 'done', 'co-lanxi', ['pe-lan'], P.suKe, RECORDING,
    ['Six pieces, on sale in March.\n\n- Six pieces for the first drop, in March\n- We send wood colour samples by December 22\n- Lan Yu sends the first drawings by January 15', '先做 6 款，3 月上线。\n\n- 首批 6 款，3 月上线\n- 我们 12 月 22 日前寄木料色板\n- 蓝雨 1 月 15 日前给第一版图纸']],
  ['mt-hc-next', ['Haichuan: sign the 2027 contract', '海川：签 2027 年合同'], '2026-12-29', 'planned', 'co-haichuan', ['pe-zhang', 'pe-heli'], P.wuQian, null, null],
  ['mt-bc-next', ['Beichen: check the sample rooms', '北辰：看样板间'], '2027-01-06', 'planned', 'co-beichen', ['pe-luo', 'pe-wei'], P.fengBo, null, null],
  ['mt-ml-next', ['Mulin: January order', '沐林：1 月订单'], '2027-01-08', 'planned', 'co-mulin', ['pe-mu'], P.geXin, null, null],
  ['mt-qs-next', ['Qingshan: fourth-quarter update', '青杉：四季度更新'], '2027-01-12', 'planned', 'co-qingshan', ['pe-gu'], P.shenYi, null, null],
];

// [key, statement, kind, status, company, meeting, quote, who, due, replaced by, recorded]
const FACTS = [
  ['fa-hc-price-1', ['Flat 10% off for 2027', '2027 年统一 9 折'], 'decision', 'replaced', 'co-haichuan', 'mt-hc-1', ['“Ten percent off for every store, all year.”', '「每家店都 9 折，全年一样。」'], null, null, 'fa-hc-price-2', '2026-10-14'],
  ['fa-hc-price-2', ['12% off from ¥2 million a year, 10% below that', '全年满 200 万 8.8 折，不满 9 折'], 'decision', 'current', 'co-haichuan', 'mt-hc-2', ['“If we pass two million, make it twelve percent.”', '「过了 200 万，就给我 8.8 折。」'], null, null, null, '2026-11-18'],
  ['fa-hc-deposit-1', ['Deposit 30%', '定金 30%'], 'decision', 'replaced', 'co-haichuan', 'mt-hc-1', ['“Thirty percent when we order.”', '「下单付三成。」'], null, null, 'fa-hc-deposit-2', '2026-10-14'],
  ['fa-hc-deposit-2', ['Deposit 20%, balance before shipping', '定金 20%，发货前付清余款'], 'decision', 'current', 'co-haichuan', 'mt-hc-3', ['“Three new stores. Twenty percent is what I can do until spring.”', '「我要开三家新店，开春前最多付两成。」'], null, null, null, '2026-12-17'],
  ['fa-hc-lead', ['25-day delivery in peak season, 0.5% off per day late', '旺季 25 天交货，晚一天减 0.5%'], 'decision', 'current', 'co-haichuan', 'mt-hc-2', ['“Twenty-five days. Every day late costs you half a percent.”', '「25 天。晚一天，减 0.5%。」'], null, null, null, '2026-11-18'],
  ['fa-hc-sample', ['Bring the new coffee table sample', '把新茶几样品送到'], 'we-promised', 'current', 'co-haichuan', 'mt-hc-3', ['“You will have the sample by Christmas Day.”', '「25 号之前样品送到您店里。」'], P.wuQian, '2026-12-25', null, '2026-12-17'],
  ['fa-hc-contract', ['Send the contract with tiered prices', '发阶梯价版合同'], 'we-promised', 'current', 'co-haichuan', 'mt-hc-3', ['“We will send the new contract before we meet.”', '「见面前把新合同发给您。」'], P.wuQian, '2026-12-29', null, '2026-12-17'],
  ['fa-hc-stores', ['Confirm the opening dates of three new stores', '确认 3 家新店的开业日期'], 'they-promised', 'current', 'co-haichuan', 'mt-hc-3', ['“I will give you the dates by the 26th.”', '「26 号前把日子给你们。」'], ['Zhang Qiming', '张启明'], '2026-12-26', null, '2026-12-17'],
  ['fa-hc-chairs', ['Re-send 40 chairs with scratched legs', '补发 40 把划伤的椅子'], 'we-promised', 'done', 'co-haichuan', 'mt-hc-2', ['“Forty chairs, we will replace them.”', '「40 把椅子我们换新的。」'], P.wuQian, '2026-11-30', null, '2026-11-18'],
  ['fa-hc-exclusive', ['Haichuan wants to be the only distributor in Guangzhou', '海川要广州独家'], 'decision', 'proposed', 'co-haichuan', 'mt-hc-3', ['“In Guangzhou it should be just us.”', '「广州就我们一家做吧。」'], null, null, null, '2026-12-17'],

  ['fa-bc-pilot', ['One sample hotel first, then the contract for 12', '先做 1 家样板店，通过再签 12 家'], 'decision', 'current', 'co-beichen', 'mt-bc-1', ['“One hotel. If guests like it, twelve.”', '「先做一家，客人满意就做 12 家。」'], null, null, null, '2026-10-28'],
  ['fa-bc-rooms-1', ['Sample rooms ready by December 31', '样板间 12 月 31 日前交付'], 'decision', 'replaced', 'co-beichen', 'mt-bc-1', ['“Before New Year.”', '「元旦前。」'], null, null, 'fa-bc-rooms-2', '2026-10-28'],
  ['fa-bc-rooms-2', ['Sample rooms ready by January 15', '样板间 1 月 15 日交付'], 'decision', 'current', 'co-beichen', 'mt-bc-2', ['“The permit is late. January 15.”', '「许可证晚了，改 1 月 15 日。」'], null, null, null, '2026-12-03'],
  ['fa-bc-fire', ['Send the fire-safety report', '给防火检测报告'], 'we-promised', 'current', 'co-beichen', 'mt-bc-2', ['“You will get the report by the 20th.”', '「20 号前报告给您。」'], P.fengBo, '2026-12-20', null, '2026-12-03'],
  ['fa-bc-plans', ['Send the final room plans', '给最终房型图'], 'they-promised', 'current', 'co-beichen', 'mt-bc-2', ['“Final plans by the 30th.”', '「30 号前给最终版。」'], ['Tang Ning', '唐宁'], '2026-12-30', null, '2026-12-03'],
  ['fa-bc-terms', ['Beichen wants 60 days to pay', '北辰想要 60 天账期'], 'decision', 'proposed', 'co-beichen', 'mt-bc-2', ['“Sixty days is our normal term.”', '「我们一般是 60 天账期。」'], null, null, null, '2026-12-03'],

  ['fa-ml-price-1', ['Oak price fixed until the end of 2026', '橡木板价格锁到 2026 年底'], 'decision', 'replaced', 'co-mulin', 'mt-ml-1', ['“No change this year.”', '「今年不动价。」'], null, null, 'fa-ml-price-2', '2026-11-05'],
  ['fa-ml-price-2', ['Oak up 4%, fixed until June 30', '橡木板涨 4%，锁价到 6 月 30 日'], 'decision', 'current', 'co-mulin', 'mt-ml-2', ['“Four percent, then nothing until June.”', '「涨 4 个点，6 月前不再动。」'], null, null, null, '2026-12-10'],
  ['fa-ml-report', ['Send the new emission test report', '寄新的环保检测报告'], 'they-promised', 'current', 'co-mulin', 'mt-ml-2', ['“The report goes out next week.”', '「报告下周就寄。」'], ['Mu Jianguo', '穆建国'], '2026-12-18', null, '2026-12-10'],
  ['fa-ml-forecast', ['Send the January volume forecast', '给 1 月订量预测'], 'we-promised', 'current', 'co-mulin', 'mt-ml-2', ['“You will have our January numbers by the 5th.”', '「5 号前给您 1 月的量。」'], P.geXin, '2027-01-05', null, '2026-12-10'],

  ['fa-yf-damage', ['Yunfan pays in full when damage passes 1%', '破损超过 1%，云帆全赔'], 'decision', 'current', 'co-yunfan', 'mt-yf-1', ['“Above one percent, it is on us.”', '「超过一个点算我们的。」'], null, null, null, '2026-11-12'],

  ['fa-qs-round-1', ['No fundraising this year', '今年不融资'], 'decision', 'replaced', 'co-qingshan', 'mt-qs-1', ['“Not this year.”', '「今年先不谈。」'], null, null, 'fa-qs-round-2', '2026-09-22'],
  ['fa-qs-round-2', ['Talk about a round in March 2027', '2027 年 3 月再谈融资'], 'decision', 'current', 'co-qingshan', 'mt-qs-2', ['“Come back to me in March.”', '「3 月我们再坐下来谈。」'], null, null, null, '2026-11-20'],
  ['fa-qs-numbers', ['Send the fourth-quarter numbers', '发四季度经营数据'], 'we-promised', 'current', 'co-qingshan', 'mt-qs-2', ['“You will have Q4 by January 10.”', '「1 月 10 号前发您。」'], P.shenYi, '2027-01-10', null, '2026-11-20'],
  ['fa-qs-intros', ['Introduce two hotel chains', '介绍 2 家连锁酒店'], 'they-promised', 'current', 'co-qingshan', 'mt-qs-2', ['“I know two chains you should meet.”', '「有两家连锁我介绍你们认识。」'], ['Gu Qing', '顾清'], '2026-12-31', null, '2026-11-20'],

  ['fa-lx-range', ['Six pieces in the first drop, on sale in March', '首批 6 款，3 月上线'], 'decision', 'current', 'co-lanxi', 'mt-lx-1', ['“Six is enough for a first drop.”', '「第一批 6 款够了。」'], null, null, null, '2026-12-08'],
  ['fa-lx-colours', ['Send wood colour samples', '寄木料色板'], 'we-promised', 'done', 'co-lanxi', 'mt-lx-1', ['“The samples go out before the 22nd.”', '「22 号前寄出。」'], P.suKe, '2026-12-22', null, '2026-12-08'],
  ['fa-lx-drawings', ['Send the first drawings', '给第一版图纸'], 'they-promised', 'current', 'co-lanxi', 'mt-lx-1', ['“First drawings mid-January.”', '「1 月中给第一版。」'], ['Lan Yu', '蓝雨'], '2027-01-15', null, '2026-12-08'],
  ['fa-lx-share', ['Lanxi takes 8% of sales', '兰溪拿销售额的 8%'], 'decision', 'proposed', 'co-lanxi', null, null, null, null, null, '2026-12-20'],
];

/** The sample rows in one language. */
export function demoRecordsFor(locale) {
  const at = locale === 'zh-CN' ? 1 : 0;
  const x = (pair) => (pair ? pair[at] : pair);
  const row = (key, entries) => ({ key, fields: Object.fromEntries(entries.filter(([, value]) => value !== '' && value != null)) });
  return {
    companies: COMPANIES.map(([key, name, kind, city, owner, about, updated]) => row(key, [['name', x(name)], ['kind', kind], ['city', x(city)], ['owner', x(owner)], ['about', x(about)], ['updated-on', updated]])),
    people: PEOPLE.map(([key, name, company, role, met, cares, updated]) => row(key, [['name', x(name)], ['company', company], ['role', x(role)], ['met', met], ['cares-about', x(cares)], ['updated-on', updated]])),
    meetings: MEETINGS.map(([key, title, on, status, company, people, ours, source, notes]) => row(key, [['title', x(title)], ['on', on], ['status', status], ['company', company], ['people', people], ['ours', x(ours)], ['source', x(source)], ['notes', x(notes)]])),
    facts: FACTS.map(([key, statement, kind, status, company, meeting, quote, owner, due, replacedBy, recorded]) => row(key, [['statement', x(statement)], ['kind', kind], ['status', status], ['company', company], ['meeting', meeting], ['quote', x(quote)], ['owner', x(owner)], ['due-on', due], ['replaced-by', replacedBy], ['recorded-on', recorded]])),
  };
}

/** What a fresh install opens on. */
export const demoRecords = demoRecordsFor('zh-CN');
