// Sample rows for one fictional company: Pebblecoast Home (砾岸家居), a
// home-goods maker whose wholesale arm quotes furniture to distributors, hotel
// groups and apartment operators, on the morning of Monday 2026-12-28. Every
// company, person and number is fictional. Money is in yuan.
//
// Every text is written twice, [English, 中文]. A fresh install opens on the
// Chinese rows (`demoRecords`, which scripts/sync-content.mjs writes into
// content/<base>/records.ndjson); `?demo=1` shows the language of the page.
//
// Relation values name another row's `key`. A quote's total, cost, discount,
// margin, lines below floor and approver are added up from its lines here; the
// unit test works them out again with the app's own rules.

const P = {
  xu: ['Xu Lan', '徐岚'], fang: ['Fang Hao', '方浩'], luo: ['Luo Bin', '罗斌'], song: ['Song Jia', '宋佳'],
  chen: ['Chen Rui', '陈锐'], shen: ['Shen Guodong', '沈国栋'],
};
const AGENT = ['Quote agent', '报价 Agent'];

// [key, name, SKU, list, cost now, floor, cost before, changed on, status, note]
const PRODUCTS = [
  ['pr-wardrobe', ['Two-door wardrobe', '双门衣柜'], 'WD-201', 3680, 2160, 2850, 1980, '2026-12-18', 'selling', ['Board went up on December 18. The floor price has not been looked at since.', '板材 12月18日涨价，底价还没重新看过。']],
  ['pr-sofa', ['Three-seat fabric sofa', '三人布艺沙发'], 'SF-310', 4680, 2750, 3650, 2560, '2026-12-15', 'selling', ['New fabric supplier from December 15.', '12月15日起换了面料供应商。']],
  ['pr-bed', ['Bed frame, 1.8 m', '1.8米床架'], 'BD-180', 3280, 1890, 2500, null, '', 'selling', ['', '']],
  ['pr-mattress', ['Spring mattress, 1.8 m', '1.8米弹簧床垫'], 'MT-180', 2180, 1180, 1580, null, '', 'selling', ['', '']],
  ['pr-table', ['Dining table, 1.6 m', '1.6米餐桌'], 'DT-160', 2980, 1720, 2280, null, '', 'selling', ['', '']],
  ['pr-lobby', ['Lobby armchair', '大堂单人椅'], 'LC-120', 1980, 1150, 1520, null, '', 'selling', ['', '']],
  ['pr-desk', ['Writing desk, 1.2 m', '1.2米书桌'], 'WK-120', 1280, 720, 960, null, '', 'selling', ['', '']],
  ['pr-chair', ['Oak dining chair', '橡木餐椅'], 'CH-045', 680, 380, 510, null, '', 'selling', ['', '']],
  ['pr-night', ['Nightstand', '床头柜'], 'NS-050', 560, 300, 410, null, '', 'selling', ['', '']],
  ['pr-lamp', ['Floor lamp', '落地灯'], 'LP-150', 460, 230, 320, null, '', 'selling', ['', '']],
];

// [key, customer, what, salesperson, version, status, quoted on, valid until, lines [product, qty, price], extra]
// extra: why, by, on, decision, closed, outcome
const QUOTES = [
  ['qu-yunqi-4', ['Yunqi Hotel Group', '云栖酒店集团'], ['Rooms, phase 4', '客房家具四期'], 'fang', 2, 'waiting', '2026-12-24', '2027-01-23', [['bed', 150, 2420], ['night', 300, 430], ['desk', 150, 990], ['wardrobe', 150, 2780]], {
    why: ['They hold a written offer from another maker that is 8% lower, and want an answer before January 5. Version 1 was ¥1,134,000; they said no.', '他们手上有另一家工厂的书面报价，低 8%，1月5日前要答复。第一版报 113.4 万，对方没接受。'] }],
  ['qu-chenghai-ny', ['Chenghai Home Mall', '澄海家居城'], ['New Year restock', '年前补货'], 'xu', 1, 'waiting', '2026-12-23', '2027-01-22', [['sofa', 50, 3980], ['chair', 240, 560], ['table', 60, 2480]], {
    why: ['More than twice the chairs of September. They asked for ¥3,900 on the sofa; I held at ¥3,980.', '餐椅数量是 9月的两倍多。对方要沙发做到 3900，我守在 3980。'] }],
  ['qu-xingyu', ['Xingyu Boutique Hotels', '星屿精品酒店'], ['Room refresh', '客房翻新'], 'fang', 1, 'waiting', '2026-12-26', '2027-01-25', [['mattress', 90, 1540], ['night', 90, 440]], {
    why: ['First order for the new Xiamen hotel. They say two more hotels follow in spring; nothing in writing.', '厦门新店的第一单。对方说开春还有两家店，没有书面的东西。'] }],
  ['qu-jincheng', ['Jincheng Trading', '锦程商贸'], ['Export samples', '外贸样品单'], 'luo', 1, 'draft', '2026-12-27', '2027-01-26', [['chair', 80, 640], ['lamp', 60, 430]], {}],
  ['qu-yijujia-sp', ['Yijujia Furniture', '宜居佳家具'], ['Spring store displays', '春季门店陈列'], 'xu', 1, 'draft', '2026-12-27', '2027-01-26', [['chair', 180, 580], ['sofa', 20, 4350]], {}],
  ['qu-hengxin-2', ['Hengxin Construction', '恒信建设'], ['Staff apartments, block 2', '人才公寓二期'], 'luo', 1, 'approved', '2026-12-10', '2027-01-31', [['bed', 260, 2580], ['wardrobe', 260, 3050], ['mattress', 260, 1690]], {
    why: ['Same prices as block 1. They signed that one in nine days.', '和一期一样的价，一期九天就签了。'], by: 'chen', on: '2026-12-14', decision: ['Yes, at block 1 prices and not lower. Send it once the delivery dates are agreed.', '同意，按一期的价，不能再低。交货期谈定了再发。'] }],
  ['qu-xiaoman', ['Xiaoman Living', '小满生活'], ['New store opening', '新店开业'], 'song', 1, 'approved', '2026-12-20', '2027-01-19', [['chair', 100, 590], ['table', 24, 2600]], {
    why: ['Opening order for their eighth store. They pay 30% on signing.', '第八家店的开业单，签约先付三成。'], by: 'chen', on: '2026-12-23', decision: ['Yes, because of the 30% on signing.', '同意，因为签约先付三成。'] }],
  ['qu-qinghe', ['Qinghe Apartments', '青禾公寓'], ['Apartment refit', '公寓翻新'], 'song', 1, 'sent', '2026-12-21', '2027-01-20', [['bed', 80, 2480], ['mattress', 80, 1560]], {
    why: ['Sent the same evening because their purchasing meeting was on December 22.', '对方 12月22日开采购会，当晚就发过去了。'] }],
  ['qu-nanling', ['Nanling Home', '南岭家居'], ['Spring range', '春季新款'], 'song', 1, 'sent', '2026-12-08', '2027-01-07', [['sofa', 30, 4250], ['table', 30, 2760]], {}],
  ['qu-haitang', ['Haitang Bay Resort', '海棠湾度假酒店'], ['Villa lounge', '别墅休息区'], 'fang', 1, 'sent', '2026-12-02', '2026-12-22', [['lobby', 60, 1720]], {
    why: ['They want the lounge open by Lunar New Year.', '对方想春节前把休息区开出来。'], by: 'chen', on: '2026-12-01', decision: ['Yes, valid for 20 days.', '同意，有效期 20 天。'] }],
  ['qu-yijujia-dec', ['Yijujia Furniture', '宜居佳家具'], ['December stores', '12月门店补货'], 'xu', 1, 'won', '2026-12-12', '2027-01-11', [['chair', 160, 630], ['table', 40, 2780]], { closed: '2026-12-22', outcome: ['Signed without asking for a lower price.', '没还价，直接签了。'] }],
  ['qu-linjiang', ['Linjiang Hotel', '临江酒店'], ['Lobby chairs', '大堂座椅'], 'luo', 1, 'lost', '2026-12-03', '2027-01-02', [['lobby', 100, 1680]], {
    why: ['100 pieces, first order.', '100 把，第一单。'], by: 'chen', on: '2026-12-04', decision: ['Yes.', '同意。'], closed: '2026-12-23', outcome: ['Bought elsewhere. They said delivery was 45 days with us and 20 with the other maker; price was not the reason.', '买了别家的。对方说我们交货要 45 天，另一家 20 天，不是价格的原因。'] }],
  ['qu-hengxin-1', ['Hengxin Construction', '恒信建设'], ['Staff apartments, block 1', '人才公寓一期'], 'luo', 1, 'won', '2026-10-12', '2026-11-11', [['bed', 200, 2580], ['wardrobe', 200, 3050], ['mattress', 200, 1690]], {
    why: ['600 pieces, and block 2 follows if this one goes well.', '一共 600 件，做得好还有二期。'], by: 'chen', on: '2026-10-13', decision: ['Yes.', '同意。'], closed: '2026-10-21', outcome: ['Signed in nine days.', '九天就签了。'] }],
  ['qu-yunqi-exec', ['Yunqi Hotel Group', '云栖酒店集团'], ['Executive floor', '行政楼层'], 'fang', 2, 'won', '2026-09-28', '2026-10-28', [['bed', 120, 2720], ['night', 240, 460]], {
    why: ['They asked for 20% off; I held at 17%.', '对方要打八折，我守在八三折。'], by: 'chen', on: '2026-09-29', decision: ['Yes.', '同意。'], closed: '2026-10-09', outcome: ['Signed after one more call.', '又通了一次电话就签了。'] }],
  ['qu-chenghai-sep', ['Chenghai Home Mall', '澄海家居城'], ['Autumn restock', '秋季补货'], 'xu', 1, 'won', '2026-09-10', '2026-10-10', [['sofa', 40, 4080], ['chair', 100, 598]], {
    why: ['Regular customer, third order this year.', '老客户，今年第三单。'], by: 'chen', on: '2026-09-11', decision: ['Yes.', '同意。'], closed: '2026-09-18', outcome: ['Signed.', '签了。'] }],
];

const REVIEWS = [
  { key: 'rv-12-28', day: '2026-12-28', status: 'draft', open: 4647600, margin: 29.6, waiting: 3, won: 212000, lost: 168000, title: ['Monday, December 28', '12月28日 周一'], body: ['Ten quotes are open, worth **¥4,647,600** at a **29.6%** margin. Last week we won **¥212,000** and lost **¥168,000**.\n\n**Waiting for a decision**\n- Yunqi Hotel Group, ¥1,057,500: 24.7% under list, two lines below floor. The bed is ¥300 less than they paid in September. (Owner)\n- Xingyu Boutique Hotels, ¥178,200: 27.7% under list, mattress below floor. (Owner)\n- Chenghai Home Mall, ¥482,200: 16.3% under list. (Sales head)\n\n**Sent without approval**\n- Qinghe Apartments, ¥323,200: 26.0% under list, both lines below floor, sent December 21. It needed the owner.\n\n**Price it again**\n- Hengxin block 2, not sent yet: the wardrobe costs ¥180 more since December 18. Margin 31.0% → 28.6%.\n- Nanling Home: the sofa costs ¥190 more. Margin 38.9% → 36.2%.\n- Haitang Bay Resort: ran out on December 22, no answer.\n\n**Lost**\n- Linjiang Hotel: we deliver in 45 days, the other maker in 20. Not the price.', '进行中的报价有 10 份，共 **464.8 万**，毛利率 **29.6%**。上周成交 **21.2 万**，丢单 **16.8 万**。\n\n**等人拍板**\n- 云栖酒店集团 105.8 万：比目录价低 24.7%，两行低于底价。床架比他们 9月的成交价低 300 元。（老板）\n- 星屿精品酒店 17.8 万：低 27.7%，床垫低于底价。（老板）\n- 澄海家居城 48.2 万：低 16.3%。（销售总监）\n\n**该批没批就发了**\n- 青禾公寓 32.3 万：低 26.0%，两行都低于底价，12月21日已发给客户。这份该老板批。\n\n**要重新算价**\n- 恒信二期，还没发：衣柜 12月18日起成本涨 180 元，毛利率从 31.0% 降到 28.6%。\n- 南岭家居：沙发成本涨 190 元，毛利率从 38.9% 降到 36.2%。\n- 海棠湾度假酒店：12月22日过了有效期，还没回音。\n\n**丢单**\n- 临江酒店：我们交货 45 天，另一家 20 天。不是价格的原因。'] },
  { key: 'rv-12-21', day: '2026-12-21', status: 'final', open: 3041300, margin: 31.6, waiting: 1, won: 0, lost: 0, title: ['Monday, December 21', '12月21日 周一'], body: ['Seven quotes are open, worth **¥3,041,300** at a **31.6%** margin. Nothing was won or lost last week.\n\n**Waiting for a decision:** Xiaoman Living, ¥121,400, 13.0% under list. (Sales head)\n\n**Costs:** the sofa went up on December 15 and the wardrobe on December 18.', '进行中的报价有 7 份，共 **304.1 万**，毛利率 **31.6%**。上周没有成交，也没有丢单。\n\n**等人拍板：**小满生活 12.1 万，比目录价低 13.0%。（销售总监）\n\n**成本：**沙发 12月15日涨价，衣柜 12月18日涨价。'] },
];

const round1 = (value) => Math.round(value * 10) / 10;
const costOn = ([, , , , now, , before, changed], day) => (before && day < changed ? before : now);

/** The sample rows in one language. */
export function demoRecordsFor(locale) {
  const at = locale === 'zh-CN' ? 1 : 0;
  const x = (pair) => pair[at];
  const put = (fields, slug, value) => { if (value !== '' && value != null) fields[slug] = value; };
  const byKey = new Map(PRODUCTS.map((row) => [row[0], row]));
  const products = PRODUCTS.map(([key, name, sku, list, cost, floor, before, changed, status, note]) => {
    const fields = { name: x(name), sku, 'list-price': list, 'unit-cost': cost, 'floor-price': floor, status };
    put(fields, 'previous-cost', before); put(fields, 'cost-changed-on', changed); put(fields, 'note', x(note));
    return { key, fields };
  });
  const lines = [];
  const quotes = QUOTES.map(([key, customer, what, person, version, status, on, until, items, extra]) => {
    let total = 0, cost = 0, list = 0, below = 0;
    for (const [short, qty, price] of items) {
      const product = byKey.get(`pr-${short}`), unit = costOn(product, on);
      total += qty * price; cost += qty * unit; list += qty * product[3]; if (price < product[5]) below += 1;
      lines.push({ key: `li-${key.slice(3)}-${short}`, fields: { title: `${x(customer)} · ${x(product[1])}`, quote: key, product: product[0], qty, price, 'list-price': product[3], 'unit-cost': unit, 'quoted-on': on } });
    }
    const discount = round1((1 - total / list) * 100), margin = round1((1 - cost / total) * 100);
    const approver = discount <= 10 && margin >= 30 && !below ? 'salesperson' : discount <= 20 && margin >= 22 ? 'sales-head' : 'owner';
    const fields = { title: `${x(customer)} · ${x(what)}`, customer: x(customer), salesperson: x(P[person]), version, status, 'quoted-on': on, 'valid-until': until, total, cost, discount, margin, 'below-floor': below, approver };
    if (extra.why) fields['reason-asked'] = x(extra.why);
    if (extra.by) { fields['decided-by'] = x(P[extra.by]); fields['decided-on'] = extra.on; fields.decision = x(extra.decision); }
    if (extra.closed) { fields['closed-on'] = extra.closed; fields.outcome = x(extra.outcome); }
    return { key, fields };
  });
  const reviews = REVIEWS.map((row) => ({ key: row.key, fields: { title: x(row.title), status: row.status, day: row.day, 'open-total': row.open, margin: row.margin, waiting: row.waiting, won: row.won, lost: row.lost, 'written-by': x(AGENT), body: x(row.body) } }));
  return { products, quotes, lines, reviews };
}

/** What a fresh install opens on. */
export const demoRecords = demoRecordsFor('zh-CN');
