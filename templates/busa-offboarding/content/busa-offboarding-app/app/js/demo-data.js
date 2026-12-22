// Sample rows for one fictional company: Pebblecoast Home (砾岸家居), a
// home-goods company with a cross-border shop, 36 stores and a wholesale arm,
// 620 people, on Monday 2026-12-21. Every name and number is fictional.
// Money is in yuan.
//
// Every text is written twice, [English, 中文]. A fresh install opens on the
// Chinese rows (`demoRecords`, which scripts/sync-content.mjs writes into
// content/<base>/records.ndjson); `?demo=1` shows the language of the page.
//
// Relation values name another row's `key`. No row records why anyone left,
// what they earned or how they performed.

const TODAY = '2026-12-21';
const P = {
  xuLan: ['Xu Lan', '徐岚'], wuQian: ['Wu Qian', '吴倩'], fengBo: ['Feng Bo', '冯博'], pool: ['Wholesale team pool', '批发部公共客户池'],
  zhouMin: ['Zhou Min', '周敏'], geXin: ['Ge Xin', '葛新'], wuDi: ['Wu Di', '吴迪'], fangZhe: ['Fang Zhe', '方哲'], itDesk: ['IT desk', 'IT 部'],
  chenRui: ['Chen Rui', '陈锐'], huangShan: ['Huang Shan', '黄珊'], finance: ['Finance', '财务部'], linXiao: ['Lin Xiao', '林晓'], dengYu: ['Deng Yu', '邓宇'],
  meiTing: ['Mei Ting', '梅婷'], suKe: ['Su Ke', '苏可'],
};
const AGENT = ['Hand-over agent', '交接 Agent'];
const IT_AGENT = ['IT agent', 'IT Agent'];

// [key, name, department, role, manager, notice, last day, status, customers, note]
const LEAVERS = [
  ['lv-zhao', ['Zhao Hong', '赵宏'], ['Wholesale', '批发部'], ['Key account manager', '大客户经理'], P.xuLan, '2026-12-01', '2026-12-25', 'handing-over', 9,
    ['Looks after nine distributors in the south. Four small accounts go to the team pool; the five large ones each need a named person.', '负责华南 9 家经销商。4 家小客户进公共池，5 家大客户每家都要落到具体的人。']],
  ['lv-qian', ['Qian Min', '钱敏'], ['Purchasing', '采购部'], ['Buyer', '采购专员'], P.zhouMin, '2026-11-20', '2026-12-18', 'left', 0,
    ['Work and files were handed over before the last day. Two purchasing accounts are still open.', '工作和文件在最后工作日前都已交接。还有两个采购账号开着。']],
  ['lv-sun', ['Sun Lei', '孙磊'], ['IT', 'IT 部'], ['Systems administrator', '系统管理员'], P.wuDi, '2026-12-07', '2026-12-31', 'handing-over', 0,
    ['Holds the admin passwords for the servers and the company domain. Fang Zhe takes over the systems.', '服务器管理员密码和公司域名都在他手上。系统由方哲接。']],
  ['lv-li', ['Li Jing', '李静'], ['Finance', '财务部'], ['Accountant', '会计'], P.chenRui, '2026-11-25', '2026-12-11', 'closed', 0,
    ['Everything handed over and checked.', '全部交接完，离职后检查也做了。']],
  ['lv-zhou', ['Zhou Qi', '周琪'], ['Stores', '门店运营部'], ['Store manager, Coastal City', '海岸城店店长'], P.linXiao, '2026-12-14', '2027-01-08', 'notice', 0,
    ['Deputy manager Deng Yu takes over the store.', '副店长邓宇接店。']],
  ['lv-he', ['He Chang', '何畅'], ['Online shop', '电商部'], ['Shop operations', '店铺运营'], P.meiTing, '2026-12-02', '2026-12-16', 'left', 0,
    ['The New Year promotion went to Su Ke. The ad accounts are still open.', '元旦活动已交给苏可。广告账户还开着。']],
];

// [key, leaver, kind, what, taken by, due, handed, confirmed, system, closed, money, note]
const ITEMS = [
  ['it-zhao-haichuan', 'lv-zhao', 'customer', ['Haichuan Home, Guangzhou', '海川家居（广州经销商）'], P.wuQian, '2026-12-18', '2026-12-17', 'yes', null, null, 2400000, ['Introduced in person on December 17.', '12 月 17 日当面介绍过。']],
  ['it-zhao-chenghai', 'lv-zhao', 'customer', ['Chenghai distributor', '澄海经销商'], P.wuQian, '2026-12-18', '2026-12-18', 'no', null, null, 1850000, ['Wu Qian has not met the buyer yet.', '吴倩还没见过对方采购。']],
  ['it-zhao-yongju', 'lv-zhao', 'customer', ['Yongju, Ningbo distributor', '甬居（宁波经销商）'], null, '2026-12-22', null, null, null, null, 1320000],
  ['it-zhao-xiangjia', 'lv-zhao', 'customer', ['Xiangjia, Changsha distributor', '湘家（长沙经销商）'], null, '2026-12-22', null, null, null, null, 960000],
  ['it-zhao-ludao', 'lv-zhao', 'customer', ['Ludao hotel supplies', '鹭岛酒店用品（厦门）'], P.fengBo, '2026-12-23', null, null, null, null, 780000],
  ['it-zhao-small', 'lv-zhao', 'customer', ['Four small accounts', '4 家小客户，每家一年不到 10 万'], P.pool, '2026-12-18', '2026-12-15', 'yes', null, null, 260000],
  ['it-zhao-contract', 'lv-zhao', 'work', ['Haichuan 2027 contract (in talks)', '海川 2027 年度合同（谈判中）'], P.wuQian, '2026-12-20', '2026-12-19', 'yes', null, null, 2600000],
  ['it-zhao-quote', 'lv-zhao', 'work', ['Ludao quote: 120 hotel rooms', '给鹭岛的报价：120 间客房家具'], null, '2026-12-19', null, null, null, null, 420000, ['The customer expects it this week.', '客户等着这周要。']],
  ['it-zhao-crm', 'lv-zhao', 'access', ['CRM account', 'CRM 账号'], null, '2026-12-25', null, null, ['CRM', 'CRM 客户管理'], null, null],
  ['it-zhao-wecom', 'lv-zhao', 'access', ['WeCom: 37 customer groups move to Wu Qian, then the account is closed', '企业微信：37 个客户群转给吴倩后关号'], P.wuQian, '2026-12-25', null, null, ['WeCom', '企业微信'], null, null],
  ['it-zhao-files', 'lv-zhao', 'files', ['Price lists and contracts of all nine customers', '9 家客户的价格表和合同'], P.wuQian, '2026-12-22', '2026-12-21', 'no', null, null, null],
  ['it-zhao-laptop', 'lv-zhao', 'equipment', ['Laptop', '笔记本电脑'], P.itDesk, '2026-12-25', null, null, null, null, null],
  ['it-zhao-advance', 'lv-zhao', 'money', ['Travel advance', '差旅借款'], P.finance, '2026-12-25', null, null, null, null, 8000],

  ['it-qian-table', 'lv-qian', 'work', ['Oak coffee table re-order with the new paint', '橡木茶几换漆后重新下单'], P.zhouMin, '2026-12-16', '2026-12-15', 'yes', null, null, 504000],
  ['it-qian-prices', 'lv-qian', 'work', ['2027 price talks with three suppliers', '与 3 家供应商的 2027 年价格谈判'], P.geXin, '2026-12-17', '2026-12-17', 'yes', null, null, 1900000],
  ['it-qian-erp', 'lv-qian', 'access', ['ERP purchasing account', 'ERP 采购账号'], null, '2026-12-18', null, null, ['ERP', 'ERP'], null, null],
  ['it-qian-1688', 'lv-qian', 'access', ['Company buyer account on 1688', '公司 1688 采购账号'], null, '2026-12-18', null, null, ['1688', '1688'], null, null, ['Bound to a personal phone number. Move it to a company number first, then change the password.', '绑定的是个人手机号，需先换绑到公司号码，再改密码。']],
  ['it-qian-mail', 'lv-qian', 'access', ['Email', '企业邮箱'], null, '2026-12-18', null, null, ['Email', '企业邮箱'], '2026-12-18', null],
  ['it-qian-files', 'lv-qian', 'files', ['Supplier contracts and price records', '供应商合同和历史报价'], P.geXin, '2026-12-17', '2026-12-17', 'yes', null, null, null],
  ['it-qian-laptop', 'lv-qian', 'equipment', ['Laptop and badge', '笔记本电脑和工牌'], P.itDesk, '2026-12-18', '2026-12-18', 'yes', null, null, null],

  ['it-sun-servers', 'lv-sun', 'access', ['Server admin accounts', '服务器管理员账号'], P.fangZhe, '2026-12-28', null, null, ['Cloud servers', '云服务器'], null, null, ['Passwords move into the company password vault; personal keys are removed.', '密码移进公司密码库，删掉他个人的密钥。']],
  ['it-sun-domain', 'lv-sun', 'access', ['Domain account for pebblecoast.cn', 'pebblecoast.cn 域名账号'], P.fangZhe, '2026-12-24', null, null, ['Domain registrar', '域名注册商'], null, null, ['Registered under a personal ID. Moving it to the company takes about five working days.', '注册在个人身份证名下，转到公司名下约需 5 个工作日。']],
  ['it-sun-vpn', 'lv-sun', 'access', ['VPN and email', 'VPN 和企业邮箱'], null, '2026-12-31', null, null, ['VPN', 'VPN'], null, null],
  ['it-sun-tills', 'lv-sun', 'work', ['Till system upgrade in 36 stores', '36 家门店收银系统升级'], P.fangZhe, '2026-12-23', null, null, null, null, null],
  ['it-sun-warehouse', 'lv-sun', 'work', ['Follow-up of the warehouse system update', '仓库系统升级的后续问题'], P.fangZhe, '2026-12-18', '2026-12-18', 'no', null, null, null],
  ['it-sun-map', 'lv-sun', 'files', ['Network map and list of every system with its admin', '网络拓扑图和各系统管理员清单'], P.fangZhe, '2026-12-18', null, null, null, null, null],
  ['it-sun-laptop', 'lv-sun', 'equipment', ['Laptop and two test phones', '笔记本电脑和 2 台测试手机'], P.itDesk, '2026-12-31', null, null, null, null, null],

  ['it-li-close', 'lv-li', 'work', ['Month-end close for the stores', '门店月结'], P.huangShan, '2026-12-09', '2026-12-08', 'yes', null, null, null],
  ['it-li-bank', 'lv-li', 'access', ['Online banking key', '网银 U 盾'], null, '2026-12-11', null, null, ['Bank', '银行'], '2026-12-11', null],
  ['it-li-tax', 'lv-li', 'access', ['Tax filing login', '电子税务局登录'], null, '2026-12-11', null, null, ['Tax bureau', '电子税务局'], '2026-12-10', null],
  ['it-li-files', 'lv-li', 'files', ['Index of 2026 vouchers', '2026 年凭证目录'], P.huangShan, '2026-12-10', '2026-12-09', 'yes', null, null, null],
  ['it-li-laptop', 'lv-li', 'equipment', ['Laptop', '笔记本电脑'], P.itDesk, '2026-12-11', '2026-12-11', 'yes', null, null, null],
  ['it-li-cash', 'lv-li', 'money', ['Petty cash, counted together', '备用金（当面点清）'], P.huangShan, '2026-12-11', '2026-12-11', 'yes', null, null, 5000],

  ['it-zhou-count', 'lv-zhou', 'work', ['January stock count, Coastal City store', '海岸城店 1 月盘点'], P.dengYu, '2027-01-05', null, null, null, null, null],
  ['it-zhou-till', 'lv-zhou', 'access', ['Store manager login on the tills', '收银系统店长账号'], null, '2027-01-08', null, null, ['Till system', '收银系统'], null, null],
  ['it-zhou-keys', 'lv-zhou', 'equipment', ['Store keys and safe code', '门店钥匙和保险柜密码'], P.dengYu, '2027-01-08', null, null, null, null, null],
  ['it-zhou-cash', 'lv-zhou', 'money', ['Store petty cash', '门店备用金'], P.dengYu, '2027-01-08', null, null, null, null, 3000],

  ['it-he-promo', 'lv-he', 'work', ['New Year promotion on Tmall', '天猫元旦活动'], P.suKe, '2026-12-15', '2026-12-15', 'yes', null, null, null],
  ['it-he-tmall', 'lv-he', 'access', ['Tmall shop back office', '天猫店铺后台'], null, '2026-12-16', null, null, ['Tmall', '天猫'], '2026-12-16', null],
  ['it-he-ads', 'lv-he', 'access', ['Ad accounts', '广告账户'], null, '2026-12-16', null, null, ['Ad platforms', '广告平台'], null, null, ['Two campaigns under this account are still spending.', '这个账户下还有两个计划在花钱。']],
  ['it-he-douyin', 'lv-he', 'access', ['Douyin shop sub-account', '抖店子账号'], null, '2026-12-16', null, null, ['Douyin shop', '抖店'], '2026-12-17', null],
  ['it-he-photos', 'lv-he', 'files', ['Product photo library', '商品图库'], P.suKe, '2026-12-16', '2026-12-16', 'no', null, null, null],
  ['it-he-laptop', 'lv-he', 'equipment', ['Laptop and camera', '笔记本电脑和相机'], P.itDesk, '2026-12-16', '2026-12-16', 'yes', null, null, null],
  ['it-he-advance', 'lv-he', 'money', ['Ad top-up advance not settled', '广告充值借款未结清'], P.finance, '2026-12-16', null, null, null, null, 2000],
];

// [key, leaver, check, on, result, by, found]
const CHECKS = [
  ['ck-qian-erp', 'lv-qian', ['Logins on old accounts after the last day', '最后工作日后旧账号有没有登录'], '2026-12-20', 'problem', IT_AGENT,
    ['The ERP account logged in twice on December 19 from the office network. Find out who logged in, then close the account.', 'ERP 账号 12 月 19 日在公司网络有两次登录记录。需确认是谁登录的，并关闭账号。']],
  ['ck-qian-orders', 'lv-qian', ['Open purchase orders have a new owner', '未完成采购单已换负责人'], '2026-12-19', 'ok', AGENT, ['All 23 open orders now show Ge Xin.', '23 张未完成采购单都已改到葛新名下。']],
  ['ck-qian-suppliers', 'lv-qian', ['Suppliers know whom to contact', '供应商知道以后找谁'], '2026-12-19', 'ok', AGENT, ['Eleven suppliers had a message from Ge Xin on December 18.', '12 月 18 日葛新给 11 家供应商都发了消息。']],
  ['ck-he-spend', 'lv-he', ['Money still spent under the leaver’s name', '挂在离职人名下还在花钱的'], '2026-12-19', 'problem', IT_AGENT,
    ['The ad account spent ¥3,260 between December 17 and 19. Find out which campaigns are still running and stop them.', '广告账户 12 月 17 日至 19 日又扣了 ¥3,260。需查是哪些计划还在跑，并停掉。']],
  ['ck-he-logins', 'lv-he', ['Logins on old accounts after the last day', '最后工作日后旧账号有没有登录'], '2026-12-19', 'ok', IT_AGENT, ['No logins on the shop back offices.', '店铺后台没有登录记录。']],
  ['ck-li-bank', 'lv-li', ['Bank keys and tax login changed', '网银和税务登录已更换'], '2026-12-14', 'ok', IT_AGENT, ['The old key is cancelled; Huang Shan holds the new one.', '旧 U 盾已注销，新的在黄珊手上。']],
  ['ck-li-invoices', 'lv-li', ['Open invoices reassigned', '未处理发票已转交'], '2026-12-14', 'ok', AGENT, ['Nothing left under her name.', '她名下没有遗留。']],
];

const REVIEWS = [
  { key: 'rv-dec-21', end: TODAY, status: 'draft', active: 5, open: 26, access: 3, money: 2280000, title: ['Week to December 21', '12月21日这一周'],
    body: ['**Accounts still open after leaving: 3.**\n- Qian Min (Purchasing, left December 18): the ERP account logged in twice on December 19. Find out who, then close it. The 1688 account is bound to a personal phone number and must be moved to a company number first.\n- He Chang (Online shop, left December 16): the ad account spent ¥3,260 after the last day. Find out which campaigns are still running and stop them.\n\n**Customers with nobody: ¥2,280,000 a year.** Zhao Hong’s last day is Friday. Yongju (¥1,320,000) and Xiangjia (¥960,000) need a named person.\n\n**Handing over**\n- Zhao Hong (Wholesale), 4 days left: 10 of 13 items open. The Ludao quote was due December 19.\n- Sun Lei (IT), 10 days left: 7 items open. The domain is registered under a personal ID; moving it takes five working days.\n- Zhou Qi (Stores), last day January 8: on plan.\n\n**Closed:** Li Jing (Finance).',
      '**离开后还开着的账号：3 个。**\n- 钱敏（采购部，12月18日离开）：ERP 账号 12月19日还有两次登录记录，需确认是谁，并关闭。1688 账号绑定的是个人手机号，需先换绑到公司号码。\n- 何畅（电商部，12月16日离开）：广告账户在最后工作日之后又扣了 ¥3,260，需查是哪些计划还在跑，并停掉。\n\n**没人接的客户：一年 ¥2,280,000。**赵宏周五最后一天，甬居（¥1,320,000）和湘家（¥960,000）还要定具体接手人。\n\n**交接中**\n- 赵宏（批发部）还剩 4 天：13 项里 10 项没完。给鹭岛的报价原定 12月19日。\n- 孙磊（IT 部）还剩 10 天：7 项没完。域名注册在个人身份证名下，转到公司名下约需 5 个工作日。\n- 周琪（门店运营部）1月8日最后一天：按计划进行。\n\n**已办结：**李静（财务部）。'] },
  { key: 'rv-dec-14', end: '2026-12-14', status: 'final', active: 6, open: 31, access: 0, money: 3160000, title: ['Week to December 14', '12月14日这一周'],
    body: ['Six people handing over, 31 items open. No accounts still open after leaving. Zhao Hong’s nine customers, ¥3,160,000 a year, have no one named yet.', '6 人在交接，31 项没完。没有离开后还开着的账号。赵宏名下 9 家客户一年 ¥3,160,000，还没定接手人。'] },
];

/** The sample rows in one language. */
export function demoRecordsFor(locale) {
  const at = locale === 'zh-CN' ? 1 : 0;
  const x = (pair) => (pair ? pair[at] : pair);
  const put = (fields, slug, value) => { if (value !== '' && value != null) fields[slug] = value; };
  const leavers = LEAVERS.map(([key, name, department, role, manager, notice, last, status, customers, note]) => {
    const fields = { name: x(name), department: x(department), role: x(role), manager: x(manager), 'notice-on': notice, 'last-day': last, status };
    put(fields, 'customers', customers || null); put(fields, 'note', x(note));
    return { key, fields };
  });
  const items = ITEMS.map(([key, leaver, kind, what, to, due, handed, confirmed, system, revoked, value, note]) => {
    const fields = { what: x(what), leaver, kind };
    put(fields, 'to', x(to)); put(fields, 'due-on', due); put(fields, 'handed-on', handed); put(fields, 'confirmed', confirmed);
    put(fields, 'system', x(system)); put(fields, 'revoked-on', revoked); put(fields, 'value', value); put(fields, 'note', x(note));
    return { key, fields };
  });
  const checks = CHECKS.map(([key, leaver, check, on, result, by, found]) => ({ key, fields: { check: x(check), leaver, on, result, by: x(by), found: x(found) } }));
  const reviews = REVIEWS.map((review) => ({ key: review.key, fields: { title: x(review.title), status: review.status, 'week-end': review.end, 'handing-over': review.active, 'open-items': review.open, 'open-access': review.access, 'money-at-risk': review.money, 'written-by': x(AGENT), body: x(review.body) } }));
  return { leavers, items, checks, reviews };
}

/** What a fresh install opens on. */
export const demoRecords = demoRecordsFor('zh-CN');
