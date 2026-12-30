// Sample rows for one fictional company: Pebblecoast Home (砾岸家居), a
// home-goods maker whose sales team sells to distributors, stores, hotels and
// apartment operators, on Monday 2026-12-28: November is being settled and
// December is still running. Every company, person and number is fictional.
// Money is in yuan.
//
// Every text is written twice, [English, 中文]. A fresh install opens on the
// Chinese rows (`demoRecords`, which scripts/sync-content.mjs writes into
// content/<base>/records.ndjson); `?demo=1` shows the language of the page.
//
// Relation values name another row's `key`. Commissions and statement totals
// are written out here; the unit test works every one of them out again.

const P = {
  xu: ['Xu Lan', '徐岚'], fang: ['Fang Hao', '方浩'], luo: ['Luo Bin', '罗斌'],
  song: ['Song Jia', '宋佳'], he: ['He Jing', '何静'], zhou: ['Zhou Kai', '周恺'],
};
const HEAD = ['Chen Rui, sales head', '陈锐（销售主管）'];
const AGENT = ['Commission agent', '提成 Agent'];
const ARRIVES = ['The customer’s money reaches the bank', '客户的钱到账'];

// [key, name, covers, rate %, monthly threshold, rate above it %, from]
const PLANS = [
  ['pl-wholesale', ['Distributor sales', '经销批发'], ['Repeat orders from distributors and trading companies.', '经销商、贸易公司的常规订单。'], 1.5, 800000, 2.2, '2026-01-01'],
  ['pl-project', ['Hotel and apartment projects', '酒店公寓项目'], ['Furniture for hotels, apartments and offices, paid by phase.', '酒店、公寓、办公空间的家具项目，按期付款。'], 2, 1000000, 2.8, '2026-01-01'],
  ['pl-stores', ['Store chains', '连锁门店'], ['Orders from home stores and supermarkets, including showroom fit-outs.', '家居店、商超的订单，包括展厅布置。'], 1.8, null, null, '2026-01-01'],
  ['pl-new', ['First order from a new customer', '新客户首单'], ['The first order only. The next one falls under the rule for that kind of customer.', '只算第一单，第二单起按客户类型走对应规则。'], 3, null, null, '2026-01-01'],
  ['pl-clear', ['Clearance stock', '清仓品'], ['Anything sold from the clearance list, to any customer.', '清仓名单上的货，不管卖给谁。'], 0.8, null, null, '2026-07-01'],
];

// [key, person, month, status, earned, taken back, to pay, not settled, held, sent on, confirmed by, note]
const STATEMENTS = [
  ['st-11-xu', 'xu', '2026-11-01', 'confirmed', 18768, 390, 18378, 0, 7680, '2026-12-17', HEAD, null],
  ['st-11-fang', 'fang', '2026-11-01', 'questioned', 29520, 0, 29520, 2688, 36400, '2026-12-17', null, ['Asks whether Xingyu counts as a new customer.', '问星屿算不算新客户。']],
  ['st-11-luo', 'luo', '2026-11-01', 'questioned', 19840, 0, 19840, 1040, 8340, '2026-12-17', null, ['Disagrees with the Hengxin bed frames being taken back.', '不同意扣回恒信那批床架。']],
  ['st-11-song', 'song', '2026-11-01', 'checking', 11736, 0, 11736, 0, 4900, '2026-12-18', null, ['No reply yet.', '还没回复。']],
  ['st-11-he', 'he', '2026-11-01', 'checking', 14120, 0, 14120, 2592, 0, '2026-12-18', null, ['Shiguang Coffee is not in the total yet: no rule covers it.', '拾光咖啡还没算进来，没有适用的规则。']],
  ['st-11-zhou', 'zhou', '2026-11-01', 'checking', 11844, 612, 11232, 2160, 3690, '2026-12-18', null, ['The Rongcheng split with He Jing has to be settled first.', '蓉城家居和何静怎么分，要先定下来。']],
  ['st-12-xu', 'xu', '2026-12-01', 'draft', 1290, 0, 1290, 0, 0, null, null, null],
  ['st-12-fang', 'fang', '2026-12-01', 'draft', 7900, 0, 7900, 0, 0, null, null, null],
  ['st-12-luo', 'luo', '2026-12-01', 'draft', 8200, 0, 8200, 0, 0, null, null, null],
  ['st-12-song', 'song', '2026-12-01', 'draft', 1728, 0, 1728, 0, 0, null, null, null],
  ['st-12-he', 'he', '2026-12-01', 'draft', 4500, 0, 4500, 0, 0, null, null, null],
  ['st-12-zhou', 'zhou', '2026-12-01', 'draft', 2376, 0, 2376, 0, 0, null, null, null],
];

const C = {
  yijujia: ['Yijujia Furniture', '宜居佳家具'], chenghai: ['Chenghai Home Mall', '澄海家居城'], donghu: ['Donghu Interiors', '东湖软装'], minjiang: ['Minjiang Apartments', '岷江公寓'],
  haitang: ['Haitang Bay Resort', '海棠湾度假酒店'], yunqi: ['Yunqi Hotel Group', '云栖酒店集团'], xingyu: ['Xingyu Boutique Hotels', '星屿精品酒店'], shanglan: ['Shanglan Hotel', '尚岚酒店'],
  hengxin: ['Hengxin Construction', '恒信建设'], jincheng: ['Jincheng Trading', '锦程商贸'], beichen: ['Beichen Decoration', '北辰装饰'],
  qinghe: ['Qinghe Apartments', '青禾公寓'], nanling: ['Nanling Home', '南岭家居'], xiaoman: ['Xiaoman Living', '小满生活'],
  lanwan: ['Lanwan Homestays', '蓝湾民宿'], qiming: ['Qiming Coworking', '启明联合办公'], shiguang: ['Shiguang Coffee', '拾光咖啡'], rongcheng: ['Rongcheng Home', '蓉城家居'],
  wanhe: ['Wanhe Stores', '万和商超'], mumian: ['Mumian Living', '木棉生活馆'],
};

// [key, statement, rule, state, customer, what, order, date, money, commission, { share, above, question, answer, basis }]
// The date is the day the money arrived (payable), the goods were delivered (held) or came back (negative money).
const ENTRIES = [
  ['en-xu-1', 'st-11-xu', 'pl-wholesale', 'payable', 'yijujia', ['October goods', '10月货款'], 'PH-2610-014', '2026-11-06', 420000, 6300],
  ['en-xu-2', 'st-11-xu', 'pl-wholesale', 'payable', 'chenghai', ['August goods', '8月货款'], 'PH-2608-022', '2026-11-12', 310000, 4650],
  ['en-xu-3', 'st-11-xu', 'pl-wholesale', 'payable', 'donghu', ['Autumn range', '秋季新品'], 'PH-2610-031', '2026-11-20', 214000, 4218, { above: 144000,
    question: ['I brought in ¥944,000 this month. Why isn’t all of it at 2.2%?', '我这个月到账 94.4 万，为什么不是全部按 2.2% 算？'],
    answer: ['The higher rate covers only the part above ¥800,000. The first ¥800,000 is at 1.5%, and the ¥144,000 above it is at 2.2%.', '高一档只算超过 80 万的部分。前 80 万按 1.5%，超出的 14.4 万按 2.2%。'] }],
  ['en-xu-4', 'st-11-xu', 'pl-project', 'payable', 'minjiang', ['Phase 1', '一期'], 'PH-2609-018', '2026-11-14', 360000, 3600, { share: 50 }],
  ['en-xu-5', 'st-11-xu', 'pl-wholesale', 'held', 'chenghai', ['September goods', '9月货款'], 'PH-2609-003', '2026-08-28', 200000, 3000],
  ['en-xu-6', 'st-11-xu', 'pl-wholesale', 'held', 'chenghai', ['October goods', '10月货款'], 'PH-2610-002', '2026-09-30', 312000, 4680],
  ['en-xu-7', 'st-11-xu', 'pl-wholesale', 'clawback', 'yijujia', ['Two sofas returned', '退回两张沙发'], 'PH-2609-011', '2026-11-24', -26000, -390],

  ['en-fang-1', 'st-11-fang', 'pl-project', 'payable', 'haitang', ['Villas, final payment', '别墅区尾款'], 'PH-2607-009', '2026-11-05', 480000, 9600],
  ['en-fang-2', 'st-11-fang', 'pl-project', 'payable', 'yunqi', ['Rooms, phase 1', '客房家具一期'], 'PH-2606-015', '2026-11-18', 860000, 19920, { above: 340000 }],
  ['en-fang-3', 'st-11-fang', 'pl-project', 'unsettled', 'xingyu', ['Lobby furniture', '大堂家具'], 'PH-2610-027', '2026-11-26', 96000, 2688, { above: 96000,
    question: ['This was the first order from Xingyu’s new Suzhou branch. It should be the new-customer rate, 3%.', '这是星屿苏州新店的第一单，应该按新客户首单 3% 算。'] }],
  ['en-fang-4', 'st-11-fang', 'pl-project', 'held', 'yunqi', ['Rooms, phase 2', '客房家具二期'], 'PH-2608-019', '2026-08-20', 980000, 19600],
  ['en-fang-5', 'st-11-fang', 'pl-project', 'held', 'yunqi', ['Rooms, phase 3', '客房家具三期'], 'PH-2610-008', '2026-10-15', 640000, 12800],
  ['en-fang-6', 'st-11-fang', 'pl-project', 'held', 'haitang', ['Outdoor furniture', '户外家具'], 'PH-2608-012', '2026-08-12', 200000, 4000],

  ['en-luo-1', 'st-11-luo', 'pl-project', 'payable', 'hengxin', ['Staff flats, phase 1', '人才公寓一期'], 'PH-2608-006', '2026-11-10', 620000, 12400],
  ['en-luo-2', 'st-11-luo', 'pl-project', 'payable', 'minjiang', ['Phase 1', '一期'], 'PH-2609-018', '2026-11-14', 360000, 3600, { share: 50 }],
  ['en-luo-3', 'st-11-luo', 'pl-wholesale', 'payable', 'jincheng', ['September goods', '9月货款'], 'PH-2609-024', '2026-11-21', 256000, 3840],
  ['en-luo-4', 'st-11-luo', 'pl-project', 'held', 'beichen', ['Show-flat furniture', '样板间家具'], 'PH-2606-004', '2026-06-10', 186000, 3720],
  ['en-luo-5', 'st-11-luo', 'pl-wholesale', 'held', 'jincheng', ['October goods', '10月货款'], 'PH-2610-010', '2026-10-10', 308000, 4620],
  ['en-luo-6', 'st-11-luo', 'pl-project', 'unsettled', 'hengxin', ['40 bed frames returned', '退回 40 个床架'], 'PH-2608-006', '2026-11-27', -52000, -1040, {
    question: ['The frames were swapped for a stronger model. Hengxin did not get any money back.', '床架是换成加固款，不是退货，恒信没有拿回一分钱。'] }],

  ['en-song-1', 'st-11-song', 'pl-new', 'payable', 'qinghe', ['First order', '首单'], 'PH-2609-030', '2026-11-07', 168000, 5040],
  ['en-song-2', 'st-11-song', 'pl-wholesale', 'payable', 'nanling', ['September goods', '9月货款'], 'PH-2609-016', '2026-11-13', 236000, 3540],
  ['en-song-3', 'st-11-song', 'pl-stores', 'payable', 'xiaoman', ['Autumn restock', '秋季补货'], 'PH-2610-020', '2026-11-19', 142000, 2556],
  ['en-song-4', 'st-11-song', 'pl-clear', 'payable', 'xiaoman', ['Clearance lamps', '清仓灯具'], 'PH-2611-005', '2026-11-24', 75000, 600],
  ['en-song-5', 'st-11-song', 'pl-project', 'held', 'qinghe', ['Second building', '二号楼'], 'PH-2611-007', '2026-11-10', 128000, 2560],
  ['en-song-6', 'st-11-song', 'pl-wholesale', 'held', 'nanling', ['November goods', '11月货款'], 'PH-2611-012', '2026-11-16', 156000, 2340],

  ['en-he-1', 'st-11-he', 'pl-new', 'payable', 'lanwan', ['First order', '首单'], 'PH-2610-033', '2026-11-09', 264000, 7920],
  ['en-he-2', 'st-11-he', 'pl-project', 'payable', 'qiming', ['Office floor 1', '办公区一层'], 'PH-2609-021', '2026-11-17', 310000, 6200],
  ['en-he-3', 'st-11-he', null, 'unsettled', 'shiguang', ['Counters made to order', '定制吧台'], 'PH-2610-036', '2026-11-25', 88000, null],
  ['en-he-4', 'st-11-he', 'pl-stores', 'unsettled', 'rongcheng', ['Showroom', '展厅'], 'PH-2610-017', '2026-11-23', 240000, 2592, { share: 60 }],

  ['en-zhou-1', 'st-11-zhou', 'pl-stores', 'payable', 'wanhe', ['Autumn restock', '秋季补货'], 'PH-2609-028', '2026-11-11', 540000, 9720],
  ['en-zhou-2', 'st-11-zhou', 'pl-stores', 'payable', 'mumian', ['October goods', '10月货款'], 'PH-2610-025', '2026-11-20', 118000, 2124],
  ['en-zhou-3', 'st-11-zhou', 'pl-stores', 'unsettled', 'rongcheng', ['Showroom', '展厅'], 'PH-2610-017', '2026-11-23', 240000, 2160, { share: 50 }],
  ['en-zhou-4', 'st-11-zhou', 'pl-stores', 'held', 'wanhe', ['Winter range', '冬季新品'], 'PH-2611-016', '2026-11-22', 205000, 3690],
  ['en-zhou-5', 'st-11-zhou', 'pl-stores', 'clawback', 'wanhe', ['Shelving returned', '退回一批货架'], 'PH-2609-028', '2026-11-28', -34000, -612],

  ['en-xu-12', 'st-12-xu', 'pl-wholesale', 'payable', 'chenghai', ['September goods, part', '9月货款（部分）'], 'PH-2609-003', '2026-12-02', 86000, 1290],
  ['en-fang-12', 'st-12-fang', 'pl-project', 'payable', 'shanglan', ['Rooms, phase 1', '客房家具一期'], 'PH-2609-034', '2026-12-09', 395000, 7900],
  ['en-luo-12', 'st-12-luo', 'pl-project', 'payable', 'hengxin', ['Staff flats, phase 2', '人才公寓二期'], 'PH-2609-037', '2026-12-11', 410000, 8200],
  ['en-song-12', 'st-12-song', 'pl-stores', 'payable', 'xiaoman', ['November goods', '11月货款'], 'PH-2611-009', '2026-12-08', 96000, 1728],
  ['en-he-12', 'st-12-he', 'pl-project', 'payable', 'qiming', ['Office floor 2', '办公区二层'], 'PH-2610-040', '2026-12-16', 225000, 4500],
  ['en-zhou-12', 'st-12-zhou', 'pl-stores', 'payable', 'mumian', ['November goods', '11月货款'], 'PH-2611-018', '2026-12-15', 132000, 2376],
];

const REVIEWS = [
  { key: 'rv-11', month: '2026-11-01', status: 'draft', toPay: 104826, unsettled: 8480, held: 61010, back: 1002, title: ['November 2026', '2026年11月'],
    body: [
      'To pay: **¥104,826** for six salespeople. Not settled: **¥8,480**. Held until customers pay: **¥61,010**. Taken back for returns: **¥1,002**.\n\nFive statements of six are not confirmed, 3 days past December 25. Finance pays on December 31.\n\n**To decide before paying**\n- Fang Hao, Xingyu lobby: is a new branch a new customer? ¥2,688 as it stands, ¥2,880 at the first-order rate. (Chen Rui)\n- Luo Bin, Hengxin bed frames: a swap, or a return? ¥1,040 depends on it. (Chen Rui)\n- He Jing, Shiguang Coffee: ¥88,000 of made-to-order counters, and no rule covers them. (Chen Rui)\n- Rongcheng showroom: He Jing 60% and Zhou Kai 50% make 110%; ¥4,752 waits on it. (He Jing, Zhou Kai)\n\n**Waiting for a reply:** Song Jia, since December 18.\n\n**Held longest:** Beichen show-flat, 201 days since delivery.',
      '六位销售本月应发 **¥104,826**，待核实 **¥8,480**，待回款 **¥61,010**，退货扣回 **¥1,002**。\n\n六张提成单还有五张没确认，比原定的 12月25日晚了 3 天。财务 12月31日发放。\n\n**发放前要定的**\n- 方浩，星屿大堂家具：老客户开新店算不算新客户？现在算 ¥2,688，按首单是 ¥2,880。（陈锐）\n- 罗斌，恒信床架：算换货还是退货？差 ¥1,040。（陈锐）\n- 何静，拾光咖啡：8.8 万的定制吧台，没有适用的规则。（陈锐）\n- 蓉城家居展厅：何静 60%、周恺 50%，加起来 110%，涉及 ¥4,752。（何静、周恺）\n\n**等回复：**宋佳，12月18日发出，还没回。\n\n**待回款最久：**北辰装饰样板间，发货 201 天了还没付。',
    ] },
  { key: 'rv-10', month: '2026-10-01', status: 'final', toPay: 96420, unsettled: 0, held: 58350, back: 1180, title: ['October 2026', '2026年10月'],
    body: ['Paid **¥96,420** on November 30. Held: **¥58,350**. Taken back: **¥1,180**.\n\nAll six statements were confirmed by November 24. One question, from Zhou Kai about clearance stock, was settled under the rule in force since July.', '11月30日发放 **¥96,420**，待回款 **¥58,350**，扣回 **¥1,180**。\n\n六张提成单 11月24日前全部确认。只有周恺问了一次清仓品的比例，按 7月起的规则算。'] },
  { key: 'rv-09', month: '2026-09-01', status: 'final', toPay: 104880, unsettled: 0, held: 49700, back: 0, title: ['September 2026', '2026年9月'],
    body: ['Paid **¥104,880** on October 31. Held: **¥49,700**. Nothing taken back.', '10月31日发放 **¥104,880**，待回款 **¥49,700**，没有扣回。'] },
];

/** The sample rows in one language. */
export function demoRecordsFor(locale) {
  const at = locale === 'zh-CN' ? 1 : 0;
  const x = (pair) => pair[at];
  const put = (fields, slug, value) => { if (value !== '' && value != null) fields[slug] = value; };
  const day = (iso) => (at ? `${Number(iso.slice(5, 7))}月${Number(iso.slice(8))}日` : new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)));
  const month = (iso) => (at ? `${Number(iso.slice(5, 7))}月` : new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)));
  const plan = new Map(PLANS.map((row) => [row[0], row]));
  const person = new Map(STATEMENTS.map((row) => [row[0], x(P[row[1]])]));
  const plans = PLANS.map(([key, name, covers, rate, threshold, higher, from]) => {
    const fields = { name: x(name), status: 'active', covers: x(covers), rate };
    put(fields, 'threshold', threshold); put(fields, 'higher-rate', higher);
    return { key, fields: { ...fields, released: x(ARRIVES), from, 'approved-by': x(HEAD) } };
  });
  const statements = STATEMENTS.map(([key, who, on, status, earned, back, toPay, unsettled, held, sent, confirmed, note]) => {
    const fields = { title: `${x(P[who])} · ${month(on)}`, salesperson: x(P[who]), month: on, status, earned, 'clawed-back': back, 'to-pay': toPay, unsettled, held };
    put(fields, 'sent-on', sent); if (confirmed) fields['confirmed-by'] = x(confirmed); if (note) fields.note = x(note);
    return { key, fields };
  });
  const basisOf = (row, name, share) => {
    const [, , , state, , , , on, money] = row;
    if (!name) return x([`The money arrived on ${day(on)}. No rule covers this kind of order, so nothing has been worked out.`, `${day(on)}到账。没有适用的规则，提成先不算。`]);
    const split = share === 100 ? ['', ''] : [` ${share}% of the order is ${person.get(row[1])}’s.`, `这单 ${share}% 算${person.get(row[1])}的。`];
    if (state === 'held') return x([`Delivered on ${day(on)}; the customer has not paid. Payable once the money arrives, under “${name}”.`, `${day(on)}发的货，客户还没付。钱到了按「${name}」发。`]);
    if (money < 0) return x([`Goods came back on ${day(on)}. Commission on them had been paid under “${name}”, so it is taken back at the same rate.`, `${day(on)}退回。这部分提成之前按「${name}」发过，按同样比例扣回。`]);
    return x([`The money arrived on ${day(on)}. Rule: “${name}”.${split[0]}`, `${day(on)}到账，按「${name}」算。${split[1]}`]);
  };
  const entries = ENTRIES.map((row) => {
    const [key, statement, rule, state, customer, what, order, on, money, commission, more = {}] = row;
    const share = more.share || 100;
    const fields = { title: `${x(C[customer])} · ${x(what)}${share === 100 ? '' : at ? `（${person.get(statement)} ${share}%）` : ` (${person.get(statement)} ${share}%)`}`, statement };
    put(fields, 'plan', rule);
    Object.assign(fields, { state, order, customer: x(C[customer]), on, money, share });
    if (rule) fields.rate = plan.get(rule)[3];
    put(fields, 'above', more.above); put(fields, 'commission', commission);
    fields.basis = basisOf(row, rule && x(plan.get(rule)[1]), share);
    if (more.question) fields.question = x(more.question); if (more.answer) fields.answer = x(more.answer);
    return { key, fields };
  });
  const reviews = REVIEWS.map((row) => ({ key: row.key, fields: { title: x(row.title), status: row.status, month: row.month, 'to-pay': row.toPay, unsettled: row.unsettled, held: row.held, 'clawed-back': row.back, 'written-by': x(AGENT), body: x(row.body) } }));
  return { plans, statements, entries, reviews };
}

/** What a fresh install opens on. */
export const demoRecords = demoRecordsFor('zh-CN');
