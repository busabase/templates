// Sample rows for one fictional company: Pebblecoast Home (砾岸家居), a
// home-goods company that also furnishes hotels, schools and offices and wins
// that work by tender, on Monday 2026-12-21. Every buyer, competitor, name
// and number is fictional. Money is in yuan.
//
// Every text is written twice, [English, 中文]. A fresh install opens on the
// Chinese rows (`demoRecords`, which scripts/sync-content.mjs writes into
// content/<base>/records.ndjson); `?demo=1` shows the language of the page.
//
// Relation values name another row's `key`. The unit tests check that the
// weekly review agrees with the board.

const P = {
  xu: ['Xu Lan', '徐岚'], luo: ['Luo Bin', '罗斌'], mei: ['Mei Ting', '梅婷'], chen: ['Chen Rui', '陈锐'],
  lin: ['Lin Xiao', '林晓'], zhou: ['Zhou Min', '周敏'], wu: ['Wu Di', '吴迪'],
};
const AGENT = ['the tender agent · Claude Code', '投标 Agent · Claude Code'];

// [key, title, short name, buyer, kind, stage, owner, budget, our price, deadline, opening, bond, bond paid, bond back,
//  winner, winning price, lost on, why bid or not, note]
const TENDERS = [
  ['tn-shoreline', ['Shoreline Hotel: 320 guest rooms refurnished', '希岸酒店 320 间客房家具更新'], ['Shoreline Hotel', '希岸酒店'], ['Shoreline Hotels Ltd.', '希岸酒店管理有限公司'], 'open', 'preparing', 'xu', 4800000, 4520000, '2026-12-24', '2026-12-24', 90000, '2026-12-10', '',
    null, null, '', ['Rooms like the ones we did at Nan’ao; the budget leaves room at our usual margin.', '和南澳度假村做过的客房一样，预算在我们平常的利润线以上。'], ['The ISO 14001 certificate ran out on December 20. The renewal audit was on December 15; the new certificate has not arrived.', 'ISO 14001 证书 12月20日到期。12月15日已做复审，新证还没下来。']],
  ['tn-chenghai', ['Chenghai Vocational College: 1,200 dormitory sets', '澄海职业技术学院 1,200 套宿舍家具'], ['Chenghai dorms', '澄海宿舍'], ['Chenghai Vocational College', '澄海职业技术学院'], 'open', 'preparing', 'luo', 3600000, null, '2026-12-28', '2026-12-28', 72000, '2026-12-15', '',
    null, null, '', ['Government procurement, paid on delivery. Two school projects in three years are required; we have one.', '政府采购，到货付款。要求近三年 2 个学校项目，我们只有 1 个。'], ''],
  ['tn-huichuan', ['Huichuan Tech: new office building', '汇川科技新办公楼家具'], ['Huichuan office', '汇川办公楼'], ['Huichuan Technology', '汇川科技'], 'invited', 'preparing', 'mei', 2200000, null, '2027-01-08', '2027-01-08', 40000, '', '',
    null, null, '', ['Invited after the showroom visit in November.', '11 月来看过展厅后发的邀请。'], ['The bond is due with the bid.', '保证金随标书一起交。']],
  ['tn-library', ['Haibin District Library: reading tables and chairs', '海滨区图书馆阅览桌椅'], ['District library', '区图书馆'], ['Haibin District Library', '海滨区图书馆'], 'open', 'submitted', 'luo', 960000, 905000, '2026-12-16', '2026-12-23', 19200, '2026-12-09', '',
    null, null, '', ['Small, but public libraries are a reference for school work.', '金额不大，但图书馆项目能当学校类业绩。'], ''],
  ['tn-service-centre', ['City Service Centre: 900 office chairs', '市政务服务中心 900 把办公椅'], ['Service centre', '政务中心'], ['City Government Service Centre', '市政务服务中心'], 'open', 'deciding', 'chen', 680000, null, '2027-01-15', '2027-01-15', 13600, '', '',
    null, null, '', ['Asks for the China Environmental Label, which we do not hold. Applying takes about three months.', '要求中国环境标志认证，我们没有，申请大约要三个月。'], ''],
  ['tn-qiwan', ['Qiwan Apartments phase 2: soft furnishing', '栖湾公寓二期软装'], ['Qiwan apartments', '栖湾公寓'], ['Qiwan Rental Apartments', '栖湾长租公寓'], 'negotiation', 'found', 'lin', 1500000, null, '2027-01-20', '2027-01-20', 0, '', '',
    null, null, '', '', ['Found on the buyer’s website on December 18.', '12月18日在对方官网上看到。']],
  ['tn-nanao', ['Nan’ao Bay Resort: 40 villas', '南澳湾度假村 40 栋别墅家具'], ['Nan’ao resort', '南澳度假村'], ['Nan’ao Bay Resort', '南澳湾度假村'], 'open', 'won', 'xu', 5200000, 4860000, '2026-09-11', '2026-09-18', 100000, '2026-09-01', '2026-10-10',
    ['Pebblecoast Home', '砾岸家居'], 4860000, '', '', ''],
  ['tn-hospital', ['Second People’s Hospital: staff dormitory', '市第二人民医院职工宿舍'], ['Hospital dormitory', '市二院宿舍'], ['Second People’s Hospital', '市第二人民医院'], 'open', 'lost', 'luo', 2400000, 2310000, '2026-10-15', '2026-10-22', 48000, '2026-10-08', '',
    ['Senbang Furniture', '森邦家具'], 2050000, 'price', '', ['Their price was 11% under ours.', '对方报价比我们低 11%。']],
  ['tn-yunqi', ['Yunqi Coworking: three sites', '云栖联合办公 3 个网点'], ['Yunqi coworking', '云栖办公'], ['Yunqi Coworking', '云栖联合办公'], 'invited', 'lost', 'mei', 1100000, 1020000, '2026-11-05', '2026-11-12', 22000, '2026-10-30', '',
    ['Muyu Home', '木与家居'], 1060000, 'delivery', '', ['We offered 45 days; the winner offered 25.', '我们承诺 45 天交货，中标方 25 天。']],
  ['tn-canteen', ['City Experimental Middle School: canteen', '市实验中学食堂桌椅'], ['School canteen', '实验中学食堂'], ['City Experimental Middle School', '市实验中学'], 'open', 'won', 'luo', 820000, 768000, '2026-11-19', '2026-11-26', 16000, '2026-11-12', '2026-12-08',
    ['Pebblecoast Home', '砾岸家居'], 768000, '', '', ''],
  ['tn-tushe', ['Tushe Hotels: six hotels in South China', '途舍酒店华南 6 店'], ['Tushe hotels', '途舍酒店'], ['Tushe Hotel Group', '途舍酒店集团'], 'invited', 'lost', 'xu', 3900000, 3720000, '2026-07-08', '2026-07-15', 78000, '2026-07-01', '2026-08-20',
    ['Huayue Home', '华岳家居'], 3480000, 'price', '', ''],
  ['tn-bank', ['Coastal Rural Commercial Bank: 28 branches', '滨海农商银行 28 个网点家具'], ['Bank branches', '农商银行网点'], ['Coastal Rural Commercial Bank', '滨海农商银行'], 'open', 'dropped', 'chen', 2600000, null, '2026-12-09', '2026-12-09', 0, '', '',
    null, null, '', ['Not bid: the China Environmental Label is a pass-or-fail condition and we do not hold it.', '没投：中国环境标志认证是硬性条件，我们没有。'], ''],
  ['tn-sunny', ['Sunny Kindergarten Group: classrooms', '向阳幼教集团教室家具'], ['Kindergarten classrooms', '向阳幼教'], ['Sunny Kindergarten Group', '向阳幼教集团'], 'inquiry', 'lost', 'lin', 450000, 432000, '2026-12-03', '2026-12-10', 9000, '2026-11-28', '',
    ['Tongqu Furniture', '童趣家具'], 398000, 'price', '', ''],
  ['tn-smile', ['Smile Dental: 12 waiting rooms', '微笑口腔 12 家诊所候诊区'], ['Dental waiting rooms', '微笑口腔'], ['Smile Dental Clinics', '微笑口腔'], 'inquiry', 'won', 'lin', 620000, 588000, '2026-05-13', '2026-05-20', 12000, '2026-05-08', '2026-06-12',
    ['Pebblecoast Home', '砾岸家居'], 588000, '', '', ''],
  ['tn-airport', ['City Airport: VIP lounge', '市机场贵宾厅家具'], ['Airport lounge', '机场贵宾厅'], ['City Airport Group', '市机场集团'], 'open', 'lost', 'xu', 2800000, 2650000, '2026-03-04', '2026-03-11', 56000, '2026-02-26', '2026-04-02',
    ['Hongtu Furniture', '宏图家具'], 2700000, 'past-projects', '', ['Three airport or lounge projects were required for full marks; we had none.', '机场或贵宾厅业绩 3 个才能拿满分，我们一个都没有。']],
];

// [key, tender, requirement, kind, have, valid until, who, note]
const REQUIREMENTS = [
  ['rq-sh-licence', 'tn-shoreline', ['Business licence', '营业执照'], 'licence', 'yes', '', 'wu', ''],
  ['rq-sh-iso14001', 'tn-shoreline', ['ISO 14001', 'ISO 14001 认证'], 'certificate', 'yes', '2026-12-20', 'wu', ['Renewal audit done December 15; waiting for the new certificate.', '12月15日已复审，等新证。']],
  ['rq-sh-hotels', 'tn-shoreline', ['Two hotel projects', '近三年 2 个酒店项目'], 'past-project', 'yes', '', 'xu', ['Nan’ao Bay Resort (2026) and Seaview Inn (2024).', '南澳湾度假村（2026）、海景客栈（2024）。']],
  ['rq-sh-e0', 'tn-shoreline', ['E0 test report', 'E0 级检测报告'], 'certificate', 'yes', '2027-06-30', 'zhou', ''],
  ['rq-sh-bank', 'tn-shoreline', ['Bank credit letter', '银行资信证明'], 'financial', 'yes', '2027-01-31', 'chen', ''],
  ['rq-ch-schools', 'tn-chenghai', ['Two school projects', '近三年 2 个学校项目'], 'past-project', 'partly', '', 'luo', ['Only the Experimental Middle School canteen (2026). The district library opens on December 23.', '只有市实验中学食堂（2026）一个。区图书馆 12月23日开标。']],
  ['rq-ch-iso9001', 'tn-chenghai', ['ISO 9001', 'ISO 9001 认证'], 'certificate', 'yes', '2027-08-31', 'wu', ''],
  ['rq-ch-capital', 'tn-chenghai', ['¥10M registered capital', '注册资金 1,000 万'], 'financial', 'yes', '', 'chen', ''],
  ['rq-ch-social', 'tn-chenghai', ['Six months’ social insurance', '6 个月社保证明'], 'financial', 'yes', '', 'chen', ''],
  ['rq-ch-pm', 'tn-chenghai', ['Certified project manager', '持证项目经理'], 'staff', 'yes', '2028-03-31', 'luo', ''],
  ['rq-hc-test', 'tn-huichuan', ['Product test reports', '产品检测报告'], 'certificate', 'yes', '2027-03-31', 'zhou', ''],
  ['rq-hc-iso9001', 'tn-huichuan', ['ISO 9001', 'ISO 9001 认证'], 'certificate', 'yes', '2027-08-31', 'wu', ''],
  ['rq-li-licence', 'tn-library', ['Business licence', '营业执照'], 'licence', 'yes', '', 'wu', ''],
  ['rq-li-test', 'tn-library', ['Product test reports', '产品检测报告'], 'certificate', 'yes', '2027-03-31', 'zhou', ''],
  ['rq-sc-label', 'tn-service-centre', ['China Environmental Label', '中国环境标志认证'], 'certificate', 'no', '', 'wu', ['Applying takes about three months.', '申请大约要三个月。']],
  ['rq-sc-iso9001', 'tn-service-centre', ['ISO 9001', 'ISO 9001 认证'], 'certificate', 'yes', '2027-08-31', 'wu', ''],
  ['rq-qw-apartments', 'tn-qiwan', ['One apartment project', '近三年 1 个公寓项目'], 'past-project', 'yes', '', 'lin', ''],
  ['rq-bk-label', 'tn-bank', ['China Environmental Label', '中国环境标志认证'], 'certificate', 'no', '', 'wu', ''],
];

// [key, tender, section, status, writer, due, note]
const SECTIONS = [
  ['sc-sh-commercial', 'tn-shoreline', ['Commercial', '商务部分'], 'done', 'xu', '2026-12-18', ''],
  ['sc-sh-technical', 'tn-shoreline', ['Technical proposal', '技术方案'], 'review', 'zhou', '2026-12-22', ''],
  ['sc-sh-price', 'tn-shoreline', ['Price schedule', '报价单'], 'drafting', 'chen', '2026-12-23', ['Waiting for two factory quotes on the headboards.', '床头板还在等两家工厂报价。']],
  ['sc-sh-files', 'tn-shoreline', ['Qualification files', '资质文件'], 'drafting', 'wu', '2026-12-20', ['Held up by the ISO 14001 certificate.', '卡在 ISO 14001 证书上。']],
  ['sc-ch-commercial', 'tn-chenghai', ['Commercial', '商务部分'], 'done', 'luo', '2026-12-21', ''],
  ['sc-ch-technical', 'tn-chenghai', ['Technical proposal', '技术方案'], 'drafting', 'zhou', '2026-12-24', ''],
  ['sc-ch-price', 'tn-chenghai', ['Price schedule', '报价单'], 'not-started', 'chen', '2026-12-25', ''],
  ['sc-ch-files', 'tn-chenghai', ['Qualification files', '资质文件'], 'drafting', 'wu', '2026-12-24', ''],
  ['sc-hc-commercial', 'tn-huichuan', ['Commercial', '商务部分'], 'drafting', 'mei', '2027-01-04', ''],
  ['sc-hc-technical', 'tn-huichuan', ['Technical proposal', '技术方案'], 'not-started', 'zhou', '2027-01-05', ''],
  ['sc-hc-price', 'tn-huichuan', ['Price schedule', '报价单'], 'not-started', 'chen', '2027-01-06', ''],
  ['sc-li-commercial', 'tn-library', ['Commercial', '商务部分'], 'done', 'luo', '2026-12-12', ''],
  ['sc-li-technical', 'tn-library', ['Technical proposal', '技术方案'], 'done', 'zhou', '2026-12-13', ''],
  ['sc-li-price', 'tn-library', ['Price schedule', '报价单'], 'done', 'chen', '2026-12-14', ''],
  ['sc-li-files', 'tn-library', ['Qualification files', '资质文件'], 'done', 'wu', '2026-12-14', ''],
];

const REVIEWS = [
  { key: 'rv-dec-20', status: 'draft', weekEnd: '2026-12-20', inHand: 6, bondsOut: 260200, title: ['Week ending December 20', '12月20日这一周'],
    body: ['**6 tenders in hand**, budgets of ¥13,740,000 between them.\n\n**Due this week and next**\n1. Shoreline Hotel, due December 24. The technical proposal is in review; the price schedule and the qualification files are not finished. The ISO 14001 certificate ran out on December 20; ask the buyer in writing whether the renewal audit report is accepted until the new certificate arrives.\n2. Chenghai dormitories, due December 28. They want two school projects in three years and we have one. The price schedule has not been started.\n\n**Opening:** District library on December 23; we bid ¥905,000.\n\n**Bonds:** ¥260,200 still out. Hospital dormitory ¥48,000 and Yunqi coworking ¥22,000 have been out more than 30 days since the opening; Finance to ask for them.\n\n**Last 12 months:** 8 results, 3 won. Of the 5 lost, 3 were lost on price.',
      '**在跟 6 个标**，预算合计 ¥13,740,000。\n\n**这两周要交的**\n1. 希岸酒店，12月24日截止。技术方案在审，报价单和资质文件还没完成。ISO 14001 证书 12月20日已到期，书面问招标方：新证下来前，复审报告认不认。\n2. 澄海宿舍，12月28日截止。要求近三年 2 个学校项目，我们只有 1 个。报价单还没开始。\n\n**开标：**区图书馆 12月23日开标，我们报 ¥905,000。\n\n**保证金：**还有 ¥260,200 在外面。市二院宿舍 ¥48,000 和云栖办公 ¥22,000，开标超过 30 天还没退，由财务催回。\n\n**近 12 个月：**开标 8 个，中了 3 个。没中的 5 个里，3 个输在价格。'] },
  { key: 'rv-dec-13', status: 'final', weekEnd: '2026-12-13', inHand: 5, bondsOut: 188200, title: ['Week ending December 13', '12月13日这一周'],
    body: ['**5 tenders in hand.** The district library is ready to submit on December 16.\n\n**Results:** Sunny Kindergarten lost on price; the winner bid ¥398,000 against our ¥432,000.\n\n**Not bid:** Coastal Rural Commercial Bank, because the China Environmental Label is required and we do not hold it.',
      '**在跟 5 个标。**区图书馆 12月16日可以递交。\n\n**结果：**向阳幼教没中，输在价格：对方 ¥398,000，我们 ¥432,000。\n\n**没投：**滨海农商银行，要求中国环境标志认证，我们没有。'] },
];

/** The sample rows in one language. */
export function demoRecordsFor(locale) {
  const at = locale === 'zh-CN' ? 1 : 0;
  const x = (pair) => (Array.isArray(pair) ? pair[at] : pair);
  const put = (fields, slug, value) => { if (value !== '' && value != null) fields[slug] = value; };
  const short = Object.fromEntries(TENDERS.map((row) => [row[0], x(row[2])]));
  const tenders = TENDERS.map(([key, title, shortName, buyer, kind, stage, owner, budget, price, deadline, opening, bond, paid, back, winner, winning, lostOn, why, note]) => {
    const fields = { title: x(title), short: x(shortName), buyer: x(buyer), kind, stage, owner: x(P[owner]), budget };
    put(fields, 'our-price', price); put(fields, 'deadline', deadline); put(fields, 'opening-on', opening); put(fields, 'bond', bond || null);
    put(fields, 'bond-paid-on', paid); put(fields, 'bond-back-on', back); if (winner) fields.winner = x(winner); put(fields, 'winning-price', winning);
    put(fields, 'lost-reason', lostOn); put(fields, 'go-reason', x(why)); put(fields, 'note', x(note));
    return { key, fields };
  });
  const requirements = REQUIREMENTS.map(([key, tender, requirement, kind, have, until, who, note]) => {
    const fields = { requirement: `${x(requirement)}\u00a0·\u00a0${short[tender]}`, tender, kind, have, who: x(P[who]) };
    put(fields, 'expires-on', until); put(fields, 'note', x(note));
    return { key, fields };
  });
  const sections = SECTIONS.map(([key, tender, section, status, writer, due, note]) => {
    const fields = { section: `${x(section)}\u00a0·\u00a0${short[tender]}`, tender, status, owner: x(P[writer]), 'due-on': due };
    put(fields, 'note', x(note));
    return { key, fields };
  });
  const reviews = REVIEWS.map((review) => ({ key: review.key, fields: { title: x(review.title), status: review.status, 'week-end': review.weekEnd, 'in-hand': review.inHand, 'bonds-out': review.bondsOut, 'written-by': x(AGENT), body: x(review.body) } }));
  return { tenders, requirements, sections, reviews };
}

/** What a fresh install opens on. */
export const demoRecords = demoRecordsFor('zh-CN');
