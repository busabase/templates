// Sample rows for one fictional company: Pebblecoast Home (砾岸家居), a
// home-goods maker whose wholesale arm sells on credit to distributors, hotel
// groups and fit-out contractors, on the morning of Monday 2026-12-21. Every
// company, person and number is fictional. Money is in yuan.
//
// Every text is written twice, [English, 中文]. A fresh install opens on the
// Chinese rows (`demoRecords`, which scripts/sync-content.mjs writes into
// content/<base>/records.ndjson); `?demo=1` shows the language of the page.
//
// Relation values name another row's `key`. Each customer's owed, past-terms
// and oldest-late numbers are what its invoices add up to; the unit test checks it.

const P = {
  xu: ['Xu Lan', '徐岚'], fang: ['Fang Hao', '方浩'], luo: ['Luo Bin', '罗斌'], song: ['Song Jia', '宋佳'],
};
const AGENT = ['Collections agent', '回款 Agent'];

// [key, name, short name, salesperson, terms, credit limit, owed, past terms, oldest late, shipping, note]
const CUSTOMERS = [
  ['cu-chenghai', ['Chenghai Home Mall (Shantou) Co., Ltd.', '澄海家居城（汕头）有限公司'], ['Chenghai Home Mall', '澄海家居城'], 'xu', 60, 800000, 780000, 512000, 55, 'watch', ['Distributor for eastern Guangdong since 2021. Has paid late every month since September and has broken two promises.', '粤东经销商，2021年开始合作。9月起每个月都晚付，已经两次答应了没做到。']],
  ['cu-yunqi', ['Yunqi Hotel Management Group', '云栖酒店管理集团'], ['Yunqi Hotel Group', '云栖酒店集团'], 'fang', 90, 1500000, 1620000, 980000, 33, 'watch', ['Phase three of the guest-room furniture is still being delivered. With it the group owes more than its limit.', '客房家具三期还在送货，加上这批已经超过额度。']],
  ['cu-beichen', ['Beichen Decoration Engineering Co., Ltd.', '北辰装饰工程有限公司'], ['Beichen Decoration', '北辰装饰'], 'luo', 60, 500000, 280000, 280000, 134, 'stop', ['Shipping stopped on November 10 by Luo Bin and Chen Rui. Says its own client has not paid for the hotel job.', '11月10日罗斌和陈锐决定停发货。对方说他们的甲方酒店项目还没结算。']],
  ['cu-yijujia', ['Yijujia Furniture Stores', '宜居佳家具连锁'], ['Yijujia Furniture', '宜居佳家具'], 'xu', 45, 600000, 390000, 214000, 12, 'normal', ['', '']],
  ['cu-haitang', ['Haitang Bay Resort', '海棠湾度假酒店'], ['Haitang Bay Resort', '海棠湾度假酒店'], 'fang', 60, 400000, 200000, 200000, 71, 'normal', ['', '']],
  ['cu-qinghe', ['Qinghe Apartment Operations Co., Ltd.', '青禾公寓运营有限公司'], ['Qinghe Apartments', '青禾公寓'], 'song', 30, 300000, 128000, 128000, 11, 'normal', ['', '']],
  ['cu-jincheng', ['Jincheng Trading (Yiwu) Co., Ltd.', '锦程商贸（义乌）有限公司'], ['Jincheng Trading', '锦程商贸'], 'luo', 30, 400000, 308000, 308000, 42, 'normal', ['Buys for export. Says its own overseas buyers pay slowly in December.', '做外贸，说海外客户 12月回款慢。']],
  ['cu-nanling', ['Nanling Home Co., Ltd.', '南岭家居有限公司'], ['Nanling Home', '南岭家居'], 'song', 60, 350000, 156000, 0, 0, 'normal', ['', '']],
  ['cu-xingyu', ['Xingyu Boutique Hotels', '星屿精品酒店'], ['Xingyu Boutique Hotels', '星屿精品酒店'], 'fang', 60, 250000, 88000, 88000, 99, 'watch', ['', '']],
  ['cu-donghu', ['Donghu Interiors Studio', '东湖软装设计工作室'], ['Donghu Interiors', '东湖软装'], 'xu', 30, 150000, 46000, 0, 0, 'normal', ['', '']],
  ['cu-hengxin', ['Hengxin Construction Group', '恒信建设集团'], ['Hengxin Construction', '恒信建设'], 'luo', 90, 1200000, 1130000, 0, 0, 'normal', ['Staff-apartment project for a city government client. Pays when its own client releases funds.', '给市里做人才公寓，甲方拨款到了才付。']],
  ['cu-xiaoman', ['Xiaoman Living Home Stores', '小满生活家居'], ['Xiaoman Living', '小满生活'], 'song', 30, 200000, 64000, 0, 0, 'normal', ['', '']],
];

// [key, customer, what, amount, issued, due, paid, status, promised on, promised amount, dispute]
const INVOICES = [
  ['in-chenghai-09', 'cu-chenghai', ['September goods', '9月货款'], 286000, '2026-08-28', '2026-10-27', 86000, 'part-paid', '2026-12-15', 200000],
  ['in-chenghai-10', 'cu-chenghai', ['October goods', '10月货款'], 312000, '2026-09-30', '2026-11-29', 0, 'open'],
  ['in-chenghai-11', 'cu-chenghai', ['November goods', '11月货款'], 268000, '2026-11-02', '2027-01-01', 0, 'open'],
  ['in-yunqi-2', 'cu-yunqi', ['Rooms, phase 2', '客房家具二期'], 980000, '2026-08-20', '2026-11-18', 0, 'open', '2026-12-28', 980000],
  ['in-yunqi-3', 'cu-yunqi', ['Rooms, phase 3', '客房家具三期'], 640000, '2026-10-15', '2027-01-13', 0, 'open'],
  ['in-beichen-show', 'cu-beichen', ['Show-flat furniture', '样板间家具'], 186000, '2026-06-10', '2026-08-09', 0, 'open'],
  ['in-beichen-lobby', 'cu-beichen', ['Hotel lobby chairs', '酒店大堂座椅'], 94000, '2026-08-01', '2026-09-30', 0, 'disputed', null, null, ['Says the legs of 12 chairs are loose and wants ¥18,000 off. Our installer has not been back to look.', '说 12 把椅子腿松，要扣 1.8 万。我们的安装师傅还没回去看过。']],
  ['in-beichen-2025', 'cu-beichen', ['2025 balance', '2025年尾款'], 23000, '2025-11-20', '2026-01-19', 0, 'written-off'],
  ['in-yijujia-10', 'cu-yijujia', ['October goods', '10月货款'], 198000, '2026-09-20', '2026-11-04', 198000, 'paid'],
  ['in-yijujia-11', 'cu-yijujia', ['November goods', '11月货款'], 214000, '2026-10-25', '2026-12-09', 0, 'open', '2026-12-23', 214000],
  ['in-yijujia-12', 'cu-yijujia', ['December goods', '12月货款'], 176000, '2026-12-05', '2027-01-19', 0, 'open'],
  ['in-haitang', 'cu-haitang', ['Guest-room refit', '客房改造'], 352000, '2026-08-12', '2026-10-11', 152000, 'part-paid', '2026-12-18', 200000],
  ['in-qinghe-09', 'cu-qinghe', ['September goods', '9月货款'], 96000, '2026-09-08', '2026-10-08', 96000, 'paid'],
  ['in-qinghe-11', 'cu-qinghe', ['Apartment furniture', '公寓家具'], 128000, '2026-11-10', '2026-12-10', 0, 'open', '2026-12-25', 128000],
  ['in-jincheng-10', 'cu-jincheng', ['Export order', '外贸单'], 165000, '2026-10-10', '2026-11-09', 0, 'open', '2026-12-05', 165000],
  ['in-jincheng-11', 'cu-jincheng', ['November goods', '11月货款'], 143000, '2026-11-20', '2026-12-20', 0, 'open'],
  ['in-nanling-09', 'cu-nanling', ['September goods', '9月货款'], 132000, '2026-08-25', '2026-10-24', 132000, 'paid'],
  ['in-nanling-11', 'cu-nanling', ['November goods', '11月货款'], 156000, '2026-11-16', '2027-01-15', 0, 'open'],
  ['in-xingyu', 'cu-xingyu', ['Boutique rooms', '精品房家具'], 118000, '2026-07-15', '2026-09-13', 30000, 'part-paid', '2026-12-10', 88000],
  ['in-donghu-10', 'cu-donghu', ['October order', '10月软装单'], 38000, '2026-10-12', '2026-11-11', 38000, 'paid'],
  ['in-donghu-11', 'cu-donghu', ['November order', '11月软装单'], 46000, '2026-11-28', '2026-12-28', 0, 'open'],
  ['in-hengxin-1', 'cu-hengxin', ['Apartments, block 1', '人才公寓一期'], 720000, '2026-10-01', '2026-12-30', 0, 'open', '2027-01-15', 720000],
  ['in-hengxin-2', 'cu-hengxin', ['Apartments, block 2', '人才公寓二期'], 410000, '2026-11-25', '2027-02-23', 0, 'open'],
  ['in-xiaoman-11', 'cu-xiaoman', ['November goods', '11月货款'], 58000, '2026-10-28', '2026-11-27', 58000, 'paid'],
  ['in-xiaoman-12', 'cu-xiaoman', ['December goods', '12月货款'], 64000, '2026-12-08', '2027-01-07', 0, 'open'],
];

// [key, customer, invoice, status, on, by, channel, said, message, promised on, promised amount, kept, next step]
const CHASES = [
  ['ch-chenghai-1', 'cu-chenghai', 'in-chenghai-09', 'done', '2026-11-24', P.xu, 'phone', ['Cash is tight after the Double 11 stock-up. Will pay ¥100,000 by the end of the month.', '双十一备货压了钱，月底前先付 10 万。'], null, '2026-11-30', 100000, 'partly', ['Paid ¥86,000 on December 2. Ask for the rest.', '12月2日到了 8.6 万，剩下的继续要。']],
  ['ch-chenghai-2', 'cu-chenghai', 'in-chenghai-09', 'done', '2026-12-08', P.xu, 'visit', ['The owner says the September balance will be paid in full by December 15.', '老板当面说 9月的余款 12月15日前付清。'], null, '2026-12-15', 200000, 'broken', ['Nothing arrived. Second promise not kept; for the weekly review.', '没到账。第二次没兑现，写进周报。']],
  ['ch-yunqi-1', 'cu-yunqi', 'in-yunqi-2', 'done', '2026-12-14', P.fang, 'email', ['Their finance team says phase two goes into the payment run on December 28.', '对方财务说二期排进 12月28日的付款批次。'], null, '2026-12-28', 980000, null, ['Phase three is still shipping while they are over the limit. Needs a decision.', '三期还在发货，已超额度，要人拍板。']],
  ['ch-beichen-1', 'cu-beichen', 'in-beichen-lobby', 'done', '2026-10-20', P.luo, 'phone', ['Says the legs of 12 lobby chairs are loose and will not pay for those chairs until they are fixed or ¥18,000 is taken off.', '说大堂 12 把椅子腿松，不修好或不扣 1.8 万，这批就不付。'], null, null, null, null, ['Send the installer to check.', '派安装师傅去看。']],
  ['ch-beichen-2', 'cu-beichen', 'in-beichen-show', 'done', '2026-11-05', P.luo, 'visit', ['Their client has not settled the hotel job, so they have no money to pay us.', '他们的甲方酒店项目还没结算，暂时没钱付。'], null, null, null, null, ['Stop shipping; send a formal reminder letter.', '停发货，发正式催款函。']],
  ['ch-beichen-3', 'cu-beichen', 'in-beichen-show', 'done', '2026-12-02', P.luo, 'letter', ['No reply.', '没有回复。'], ['Formal reminder: ¥186,000 for the show-flat furniture, due August 9, is unpaid. Please pay or tell us a date by December 16.', '正式催款：样板间家具 186,000 元，8月9日到期，至今未付。请于 12月16日前付款或告知付款日期。'], null, null, null, ['Ask whether to pass it to Legal.', '问一下要不要转法务。']],
  ['ch-yijujia-1', 'cu-yijujia', 'in-yijujia-11', 'done', '2026-12-15', P.xu, 'wechat', ['Will pay the November goods on December 23, together with the next order.', '11月货款 12月23日和下一单一起付。'], null, '2026-12-23', 214000, null, ['Check on December 24.', '12月24日查到账。']],
  ['ch-haitang-1', 'cu-haitang', 'in-haitang', 'done', '2026-12-11', P.fang, 'visit', ['The general manager agreed to pay the remaining ¥200,000 by December 18.', '总经理答应 12月18日前付剩下的 20 万。'], null, '2026-12-18', 200000, 'broken', ['Nothing arrived.', '没到账。']],
  ['ch-haitang-2', 'cu-haitang', 'in-haitang', 'draft', '2026-12-21', AGENT, 'wechat', null, ['Hello Manager Zhao, about the guest-room refit: ¥200,000 is still open, 71 days after it fell due, and the payment you mentioned for December 18 has not reached us. Could you tell me which day it will be paid? Thank you. — Fang Hao', '赵总您好，客房改造这笔还有 20 万没付，已经过了到期日 71 天；您说的 12月18日那笔我们这边还没收到。麻烦告诉我哪天能付？谢谢。—— 方浩'], null, null, null, ['For Fang Hao to send.', '等方浩发出。']],
  ['ch-qinghe-1', 'cu-qinghe', 'in-qinghe-11', 'done', '2026-12-16', P.song, 'phone', ['The invoice was waiting for their manager’s signature. Payment on December 25.', '单子在等他们经理签字，12月25日付。'], null, '2026-12-25', 128000, null, ['', '']],
  ['ch-jincheng-1', 'cu-jincheng', 'in-jincheng-10', 'done', '2026-11-25', P.luo, 'phone', ['Their overseas buyer pays at the start of December; they will pay us on December 5.', '海外客户 12月初回款，12月5日付我们。'], null, '2026-12-05', 165000, 'broken', ['Nothing arrived.', '没到账。']],
  ['ch-jincheng-2', 'cu-jincheng', 'in-jincheng-10', 'draft', '2026-12-21', AGENT, 'wechat', null, ['Hello Mr Wu, the export order of ¥165,000 is now 42 days past due, and the November goods of ¥143,000 fell due yesterday. The payment for December 5 has not arrived. Could you let me know when both will be paid? — Luo Bin', '吴总您好，外贸单 16.5 万已经过了到期日 42 天，11月货款 14.3 万昨天也到期了；12月5日那笔我们还没收到。两笔大概哪天能付？—— 罗斌'], null, null, null, ['For Luo Bin to send.', '等罗斌发出。']],
  ['ch-xingyu-1', 'cu-xingyu', 'in-xingyu', 'done', '2026-11-20', P.fang, 'phone', ['Will pay ¥30,000 now and the rest after the hotel’s December takings.', '先付 3 万，剩下的等 12月营收。'], null, '2026-11-30', 30000, 'kept', ['', '']],
  ['ch-xingyu-2', 'cu-xingyu', 'in-xingyu', 'done', '2026-12-03', P.fang, 'phone', ['The rest, ¥88,000, on December 10.', '剩下的 8.8 万 12月10日付。'], null, '2026-12-10', 88000, 'broken', ['Nothing arrived; they stopped answering the phone.', '没到账，电话也不接了。']],
  ['ch-hengxin-1', 'cu-hengxin', 'in-hengxin-1', 'done', '2026-12-10', P.luo, 'phone', ['The city releases the block-one funds in mid-January; they pay us the day it arrives.', '市里一期拨款 1月中旬到，到了当天付我们。'], null, '2027-01-15', 720000, null, ['', '']],
];

const REVIEWS = [
  { key: 'rv-12-21', day: '2026-12-21', status: 'draft', owed: 5190000, overdue: 2710000, over90: 274000, collected: 418000, title: ['Monday, December 21', '12月21日 周一'],
    body: [
      'Collected **¥418,000** last week. Customers owe **¥5,190,000**; **¥2,710,000** is past its terms and **¥274,000** is more than 90 days late.\n\n**By age**\n- Not yet due: ¥2,480,000 (8 invoices)\n- 1–30 days late: ¥797,000 (4)\n- 31–60 days: ¥1,345,000 (3)\n- 61–90 days: ¥294,000 (2)\n- Over 90 days: ¥274,000 (2)\n\n**Promised and not paid**\n- Chenghai Home Mall: ¥200,000 by December 15. The second promise not kept; on November 30 they paid ¥86,000 of ¥100,000.\n- Haitang Bay Resort: ¥200,000 by December 18.\n- Jincheng Trading: ¥165,000 by December 5.\n- Xingyu Boutique Hotels: ¥88,000 by December 10; no longer answering.\n\n**To decide**\n- Yunqi Hotel Group owes ¥1,620,000 against a limit of ¥1,500,000, and phase three is still shipping. Hold it? (Fang Hao)\n- Haitang Bay is 71 days late and still shipped to. (Fang Hao)\n- Beichen Decoration: ¥186,000 is 134 days late, shipping stopped, letter sent with no reply. Pass it to Legal? (Luo Bin)\n\n**Disputed**\n- Beichen Decoration, ¥94,000: says 12 chairs have loose legs and wants ¥18,000 off. Nobody has been to look.',
      '上周收回 **41.8 万**。客户一共欠 **519 万**，过了账期的 **271 万**，超过 90 天的 **27.4 万**。\n\n**按账龄**\n- 未到期：248 万（8 张）\n- 逾期 1–30 天：79.7 万（4 张）\n- 31–60 天：134.5 万（3 张）\n- 61–90 天：29.4 万（2 张）\n- 90 天以上：27.4 万（2 张）\n\n**答应了没付**\n- 澄海家居城：答应 12月15日付 20 万。这是第二次没做到，11月30日那次答应 10 万只付了 8.6 万。\n- 海棠湾度假酒店：答应 12月18日付 20 万。\n- 锦程商贸：答应 12月5日付 16.5 万。\n- 星屿精品酒店：答应 12月10日付 8.8 万，现在电话不接。\n\n**要人拍板**\n- 云栖酒店集团欠 162 万，额度 150 万，三期还在发货。要不要先停？（方浩）\n- 海棠湾逾期 71 天，还在正常发货。（方浩）\n- 北辰装饰 18.6 万逾期 134 天，已停发货，催款函发了没回音。要不要转法务？（罗斌）\n\n**有争议**\n- 北辰装饰 9.4 万：说 12 把椅子腿松，要扣 1.8 万。还没人去看过。',
    ] },
  { key: 'rv-12-14', day: '2026-12-14', status: 'final', owed: 5312000, overdue: 2436000, over90: 186000, collected: 365000, title: ['Monday, December 14', '12月14日 周一'],
    body: ['Collected **¥365,000** last week. Customers owe **¥5,312,000**; **¥2,436,000** is past its terms.\n\n**Promised and not paid:** Jincheng Trading, ¥165,000 by December 5; Xingyu Boutique Hotels, ¥88,000 by December 10.\n\n**To decide:** Yunqi Hotel Group is about to pass its limit with phase three.', '上周收回 **36.5 万**。客户一共欠 **531.2 万**，过了账期的 **243.6 万**。\n\n**答应了没付：**锦程商贸 12月5日的 16.5 万；星屿精品酒店 12月10日的 8.8 万。\n\n**要人拍板：**云栖酒店集团三期发完就要超额度。'] },
  { key: 'rv-12-07', day: '2026-12-07', status: 'final', owed: 5048000, overdue: 2215000, over90: 186000, collected: 520000, title: ['Monday, December 7', '12月7日 周一'],
    body: ['Collected **¥520,000** last week. Customers owe **¥5,048,000**; **¥2,215,000** is past its terms.\n\nChenghai Home Mall paid ¥86,000 of the ¥100,000 promised for November 30.', '上周收回 **52 万**。客户一共欠 **504.8 万**，过了账期的 **221.5 万**。\n\n澄海家居城答应 11月30日付 10 万，12月2日到了 8.6 万。'] },
];

/** The sample rows in one language. */
export function demoRecordsFor(locale) {
  const at = locale === 'zh-CN' ? 1 : 0;
  const x = (pair) => pair[at];
  const put = (fields, slug, value) => { if (value !== '' && value != null) fields[slug] = value; };
  const short = Object.fromEntries(CUSTOMERS.map((row) => [row[0], x(row[2])]));
  const customers = CUSTOMERS.map(([key, name, , person, terms, limit, owed, overdue, oldest, shipping, note]) => {
    const fields = { name: x(name), salesperson: x(P[person]), 'terms-days': terms, 'credit-limit': limit, owed, overdue, 'oldest-days': oldest, 'credit-status': shipping };
    put(fields, 'note', x(note));
    return { key, fields };
  });
  const invoices = INVOICES.map(([key, customer, what, amount, issued, due, paid, status, promisedOn, promisedAmount, dispute]) => {
    const fields = { title: `${short[customer]} · ${x(what)}`, customer, amount, 'issued-on': issued, 'due-on': due, paid, status };
    put(fields, 'promised-on', promisedOn); put(fields, 'promised-amount', promisedAmount); if (dispute) fields.dispute = x(dispute);
    return { key, fields };
  });
  const channel = { phone: ['phone', '电话'], wechat: ['WeChat', '微信'], email: ['email', '邮件'], visit: ['visit', '上门'], letter: ['letter', '催款函'] };
  const day = (iso) => (at ? `${Number(iso.slice(5, 7))}月${Number(iso.slice(8))}日` : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)));
  const chases = CHASES.map(([key, customer, invoice, status, on, by, how, said, message, promisedOn, promisedAmount, kept, next]) => {
    const fields = { title: `${day(on)} · ${x(channel[how])} · ${short[customer]}`, customer, invoice, status, on, by: x(by), channel: how };
    if (said) fields.said = x(said); if (message) fields.message = x(message);
    put(fields, 'promised-on', promisedOn); put(fields, 'promised-amount', promisedAmount); put(fields, 'kept', kept); put(fields, 'next-step', x(next));
    return { key, fields };
  });
  const reviews = REVIEWS.map((row) => ({ key: row.key, fields: { title: x(row.title), status: row.status, day: row.day, owed: row.owed, overdue: row.overdue, 'over-90': row.over90, collected: row.collected, 'written-by': x(AGENT), body: x(row.body) } }));
  return { customers, invoices, chases, reviews };
}

/** What a fresh install opens on. */
export const demoRecords = demoRecordsFor('zh-CN');
