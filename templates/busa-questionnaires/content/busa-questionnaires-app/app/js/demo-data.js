// Sample rows for one fictional company: Pebblecoast Home (砾岸家居), a
// home-goods maker that sells to retail chains abroad and to hotel groups at
// home, on the morning of Monday 2026-12-28. Every company, person, answer and
// certificate number here is fictional; ISO 9001, BSCI and FSC are named only
// as kinds of certificate. Money is in yuan.
//
// Every text is written twice, [English, 中文]. A fresh install opens on the
// Chinese rows (`demoRecords`, which scripts/sync-content.mjs writes into
// content/<base>/records.ndjson); `?demo=1` shows the language of the page.
//
// A question's answer and file are copied from the library answer it cites, so
// the sample cannot quote something nobody approved. Each questionnaire's
// counts are counted from its question rows.

const P = {
  he: ['He Jing', '何静'], liang: ['Liang Zhiyuan', '梁志远'], shen: ['Shen Tao', '沈涛'], jiang: ['Jiang Min', '蒋敏'],
  du: ['Du Ruo', '杜若'], fang: ['Fang Hao', '方浩'], xu: ['Xu Lan', '徐岚'],
};
const AS_OF = '2026-12-28';
const AGENT = ['Questionnaire agent', '问卷 Agent'];

// [key, topic, answer, owner, approved on, review by, evidence, expires, status, note]
const ANSWERS = [
  ['an-iso', ['Quality management certificate', '质量管理体系证书'], ['Yes. Our Foshan plant holds an ISO 9001 certificate, valid to August 14, 2027. It covers the design and production of wooden home furniture.', '有。佛山工厂持有 ISO 9001 证书，有效期到 2027年8月14日，范围是木制家居产品的设计和生产。'], 'he', '2026-08-20', '2027-08-01', ['ISO 9001 certificate, Foshan.pdf', 'ISO 9001 证书-佛山.pdf'], '2027-08-14'],
  ['an-bsci', ['Social audit report', '社会责任审核报告'], ['Yes. The Foshan plant has a BSCI audit report with an overall rating of B.', '有。佛山工厂有 BSCI 审核报告，总评 B 级。'], 'jiang', '2026-01-08', '2027-01-08', ['BSCI audit report, Foshan.pdf', 'BSCI 审核报告-佛山.pdf'], '2026-12-20', 'approved', ['The report expired on December 20. The new audit is booked for January 12. Until its report arrives, do not say we hold one.', '报告 12月20日已过期，新一轮审核已约在 1月12日。新报告出来之前，不能说我们有。']],
  ['an-fsc', ['Certified wood', '木材认证'], ['Yes. The Foshan plant holds FSC chain-of-custody certification. Certified wood can be supplied when the order asks for it; it is not used in every product.', '有。佛山工厂持有 FSC 产销监管链认证。订单有要求时可以用认证木材，不是所有产品都用。'], 'he', '2026-02-02', '2027-02-01', ['FSC chain-of-custody certificate.pdf', 'FSC 产销监管链证书.pdf'], '2027-01-18', 'approved', ['Renewal papers were filed on December 11.', '12月11日已提交续证材料。']],
  ['an-hours', ['Working hours and rest days', '工时和休息日'], ['Everyone has at least one day off in seven. Overtime is voluntary, recorded by the attendance system and paid at the legal rate.', '每七天至少休息一天。加班自愿，由考勤系统记录，按法定标准付加班费。'], 'jiang', '2026-06-15', '2027-06-15', ['Attendance and overtime policy.pdf', '考勤与加班制度.pdf'], null],
  ['an-age', ['Age checks when hiring', '招工年龄核验'], ['We hire nobody under 18. Identity cards are checked in person and by card reader before the first day, and a copy is kept in the personnel file.', '不招 18 岁以下员工。入职前当面核对身份证并用读卡器验证，复印件存入员工档案。'], 'jiang', '2026-06-15', '2027-06-15', ['Recruitment procedure.pdf', '招聘管理办法.pdf'], null],
  ['an-fire', ['Fire drills and escape routes', '消防演练和逃生通道'], ['A full evacuation drill is held twice a year, most recently on October 22, 2026. Escape routes are checked every shift.', '每年两次全员疏散演练，最近一次是 2026年10月22日。逃生通道每班检查。'], 'liang', '2026-10-26', '2027-04-30', ['Fire drill record, October 2026.pdf', '2026年10月消防演练记录.pdf'], null],
  ['an-incoming', ['Incoming material inspection', '来料检验'], ['Every batch of boards and hardware is sampled before it enters the warehouse. A failed batch is set aside and returned.', '每批板材和五金入库前抽检，不合格的整批隔离退货。'], 'he', '2026-05-11', '2027-05-11', ['Incoming inspection procedure.pdf', '来料检验作业指导书.pdf'], null],
  ['an-final', ['Final inspection before shipping', '出货前终检'], ['Finished goods are sampled at AQL 2.5 for major defects before every shipment. Customers may send their own inspector.', '每次出货前按 AQL 2.5（主要缺陷）抽检成品，客户可以派人驻厂验货。'], 'he', '2026-05-11', '2027-05-11', ['Final inspection procedure.pdf', '成品检验作业指导书.pdf'], null],
  ['an-trace', ['Tracing a product back', '产品追溯'], ['Every carton carries a batch number that leads to the production date, the line and the board supplier. Records are kept for five years.', '每箱都有批次号，能查到生产日期、产线和板材供应商，记录保存五年。'], 'he', '2026-05-11', '2027-05-11', ['Batch record sample.pdf', '批次记录样例.pdf'], null],
  ['an-profile', ['Company size and sites', '公司规模和工厂'], ['Pebblecoast Home has 620 employees and one plant of its own, in Foshan.', '砾岸家居有 620 名员工，自有工厂一家，在佛山。'], 'du', '2026-09-01', '2027-03-01', ['Business licence.pdf', '营业执照.pdf'], null],
  ['an-insurance', ['Product liability insurance', '产品责任险'], ['Yes, with cover of ¥10 million per year, valid to June 30, 2027.', '有，每年保额 1000 万元，有效期到 2027年6月30日。'], 'du', '2026-07-06', '2027-06-30', ['Product liability policy.pdf', '产品责任险保单.pdf'], '2027-06-30'],
  ['an-restricted', ['Formaldehyde in boards', '板材甲醛'], ['Boards are bought to class E1 and each supplier’s batch is tested by an outside laboratory twice a year.', '板材按 E1 级采购，每家供应商每年两次送第三方检测。'], 'he', '2026-07-20', '2027-07-20', ['Formaldehyde test reports, 2026.pdf', '2026年甲醛检测报告.pdf'], null],
  ['an-permit', ['Discharge permit', '排污许可'], ['Yes. The Foshan plant holds a discharge permit, valid to March 9, 2028.', '有。佛山工厂持有排污许可证，有效期到 2028年3月9日。'], 'liang', '2026-03-16', '2027-03-16', ['Discharge permit, Foshan.pdf', '排污许可证-佛山.pdf'], '2028-03-09'],
  ['an-packaging', ['Packaging materials', '包装材料'], ['Cartons are recyclable corrugated board. Corner protectors are moulded pulp on export orders; some domestic orders still use foam.', '纸箱是可回收瓦楞纸。出口订单的护角用纸浆模塑，部分国内订单还在用泡沫。'], 'liang', '2026-04-08', '2027-04-08', ['Packaging specification.pdf', '包装规格书.pdf'], null],
  ['an-access', ['Accounts and sign-in', '账号和登录'], ['Every employee has a named account. The order system and email both require a second factor to sign in.', '每人一个实名账号，订单系统和邮箱登录都要二次验证。'], 'shen', '2026-09-14', '2027-03-14', ['Account management policy.pdf', '账号管理制度.pdf'], null],
  ['an-leavers', ['Accounts of people who leave', '离职人员账号'], ['Accounts are closed on the last working day, and IT signs the handover form.', '账号在最后工作日关闭，由 IT 在交接单上签字。'], 'shen', '2026-09-14', '2027-03-14', ['Handover form.pdf', '离职交接单.pdf'], null],
  ['an-backup', ['Backups', '数据备份'], ['Order data is backed up every night and kept for 30 days. A restore is tested every quarter.', '订单数据每晚备份，保留 30 天，每季度做一次恢复测试。'], 'shen', '2026-10-12', '2027-04-12', ['Restore test record, Q4 2026.pdf', '2026年四季度恢复测试记录.pdf'], null],
  ['an-hosting', ['Where data is kept', '数据存放地点'], ['Order data is kept with a cloud provider in its Shenzhen region. It is not copied outside mainland China.', '订单数据存在云服务商的深圳机房，不会传到境外。'], 'shen', '2026-10-12', '2027-04-12', ['Cloud service contract, page 2.pdf', '云服务合同第2页.pdf'], null],
  ['an-encrypt', ['Encryption in transit', '传输加密'], ['All traffic to the order system uses HTTPS with TLS 1.2 or later.', '访问订单系统全程走 HTTPS，TLS 1.2 及以上。'], 'shen', '2026-10-12', '2027-04-12', ['Order system security settings.pdf', '订单系统安全配置.pdf'], null],
  ['an-personal', ['Personal data we keep', '保存哪些个人信息'], ['For hotel customers we keep the name, phone number and email of the purchasing contact. We keep no guest data.', '酒店客户只保存采购联系人的姓名、电话和邮箱，不保存住客信息。'], 'du', '2025-12-15', '2026-12-15', ['Personal data register.pdf', '个人信息登记表.pdf'], null, 'approved', ['Review was due on December 15. The new after-sales form also asks for a delivery address, so the wording may have to change.', '12月15日就该复核。新的售后表单多收了收货地址，这段话可能要改。']],
  ['an-carbon', ['Energy use and carbon', '能耗和碳排放'], ['Draft: electricity use at the Foshan plant in 2025, from the monthly bills. Carbon has not been calculated.', '草稿：佛山工厂 2025年用电量，按每月电费单汇总。碳排放还没算过。'], 'liang', null, null, null, null, 'draft', ['Liang Zhiyuan is checking the figures. Not to be quoted until approved.', '梁志远在核对数字，批准前不能引用。']],
];

// [key, title, customer, kind, status, due, owner, order value, questions in all, sent on, note]
const QUESTIONNAIRES = [
  ['qn-yunqi', ['Yunqi Hotel Group · information security', '云栖酒店集团 · 信息安全问卷'], ['Yunqi Hotel Group', '云栖酒店集团'], 'security', 'answering', '2026-12-30', 'fang', 980000, 9, null, ['Their purchasing system will connect to our order system, so their IT department has to approve us first.', '他们的采购系统要接我们的订单系统，得先过他们 IT 部门这一关。']],
  ['qn-nordhaven', ['Nordhaven Retail · factory audit', 'Nordhaven 零售 · 验厂自评表'], ['Nordhaven Retail', 'Nordhaven 零售'], 'factory-audit', 'answering', '2026-12-31', 'xu', 3200000, 12, null, ['Self-assessment before their auditor visits in January. The spring order is placed only after it.', '1月审核员来之前要先交的自评表，春季订单要等这一步过了才下。']],
  ['qn-wattle', ['Wattle Home · ESG', 'Wattle Home · ESG 问卷'], ['Wattle Home', 'Wattle Home'], 'esg', 'answering', '2027-01-04', 'xu', 640000, 7, null, null],
  ['qn-maple', ['Maple & Pine Stores · supplier onboarding', 'Maple & Pine 商店 · 供应商准入表'], ['Maple & Pine Stores', 'Maple & Pine 商店'], 'onboarding', 'answering', '2027-01-08', 'xu', 1850000, 10, null, null],
  ['qn-chengpin', ['Chengpin Living Malls · supplier onboarding', '城品生活广场 · 供应商准入表'], ['Chengpin Living Malls', '城品生活广场'], 'onboarding', 'new', '2027-01-20', 'fang', 1200000, 24, null, ['Arrived on Friday as a spreadsheet of 24 questions; not in the system yet.', '上周五收到，一份 24 题的表格，还没录入系统。']],
  ['qn-harbor', ['Harbor Lane Living · factory audit', 'Harbor Lane · 验厂自评表'], ['Harbor Lane Living', 'Harbor Lane'], 'factory-audit', 'sent', '2026-12-18', 'xu', 1460000, 31, '2026-12-16', null],
  ['qn-haitang', ['Haitang Bay Resort · information security', '海棠湾度假酒店 · 信息安全问卷'], ['Haitang Bay Resort', '海棠湾度假酒店'], 'security', 'sent', '2026-12-04', 'fang', 420000, 16, '2026-12-03', null],
];

const S = {
  quality: ['Quality', '质量'], labour: ['People', '用工'], safety: ['Safety', '安全'], env: ['Environment', '环境'], company: ['Company', '公司'], product: ['Product', '产品'], comply: ['Compliance', '合规'],
  access: ['Access', '访问权限'], data: ['Data', '数据'], incident: ['Incidents and certificates', '事故和认证'], supply: ['Materials', '材料'],
};
const C = 'confirmed', D = 'drafted', N = 'no-basis';
// [questionnaire, entered on, [section, question, status, library answer | null, owner when there is none, what is needed]…]
const QUESTIONS = [
  ['qn-yunqi', '2026-12-17', [
    ['access', ['Does each user have a personal account with two-factor sign-in?', '是否一人一账号，登录要二次验证？'], C, 'an-access'],
    ['access', ['Has an outside party run a penetration test in the last 12 months?', '近 12 个月有没有请第三方做过渗透测试？'], N, null, 'shen', ['The library has nothing on this. Shen Tao to say whether one was done and, if so, give the report.', '答案库里没有。请沈涛确认做没做过，做过就给报告。']],
    ['access', ['How soon are the accounts of people who leave closed?', '员工离职后账号多久关闭？'], C, 'an-leavers'],
    ['data', ['Which personal data of our staff or guests will you keep?', '会保存我方员工或住客的哪些个人信息？'], D, 'an-personal'],
    ['data', ['How often is data backed up, and is restoring tested?', '数据多久备份一次，有没有做恢复测试？'], C, 'an-backup'],
    ['data', ['Where is our data stored?', '我方数据存放在哪里？'], C, 'an-hosting'],
    ['data', ['Is data encrypted in transit?', '传输过程是否加密？'], D, 'an-encrypt'],
    ['incident', ['Within how many hours will you tell us about a data incident?', '发生数据事故，多少小时内通知我方？'], N, null, 'du', ['This is a commitment, so the agent does not draft it. Du Ruo to set the number of hours.', '这是对外承诺，Agent 不起草。请杜若定几小时。']],
    ['incident', ['Do you hold an ISO 27001 certificate?', '是否持有 ISO 27001 证书？'], N, null, 'shen', ['No such certificate is on file. Shen Tao to write what to answer; do not say we hold one.', '档案里没有这张证书。请沈涛写怎么答，不能说有。']],
  ]],
  ['qn-nordhaven', '2026-12-18', [
    ['quality', ['Is the plant’s quality system certified?', '工厂的质量体系有没有认证？'], C, 'an-iso'],
    ['quality', ['How are incoming materials inspected?', '来料怎么检验？'], C, 'an-incoming'],
    ['quality', ['What sampling level is used before shipping?', '出货前按什么标准抽检？'], C, 'an-final'],
    ['quality', ['Can a finished product be traced to its materials?', '成品能不能追溯到原材料？'], D, 'an-trace'],
    ['labour', ['Do you have a valid social audit report?', '有没有在有效期内的社会责任审核报告？'], D, 'an-bsci'],
    ['labour', ['How do you check the age of new workers?', '新员工的年龄怎么核验？'], C, 'an-age'],
    ['labour', ['How are working hours and rest days controlled?', '工时和休息日怎么管？'], D, 'an-hours'],
    ['labour', ['Which subcontractors have signed your code of conduct?', '哪些外协厂签了行为准则？'], N, null, 'jiang', ['The library covers our own plant only. Jiang Min to list the subcontractors that have signed.', '答案库只讲自己工厂。请蒋敏列出已经签了的外协厂。']],
    ['safety', ['When was the last fire drill?', '最近一次消防演练是什么时候？'], C, 'an-fire'],
    ['safety', ['Has the dust explosion risk in the woodworking shop been assessed?', '木工车间的粉尘爆炸风险评估过吗？'], N, null, 'liang', ['No assessment on file. Liang Zhiyuan to give the report and its date, or say it has not been done.', '档案里没有评估报告。请梁志远给报告和日期，没做过就写没做过。']],
    ['env', ['Do you hold a discharge permit?', '有没有排污许可证？'], D, 'an-permit'],
    ['env', ['What were the paint line’s emission readings this year?', '今年喷漆线的废气检测数值是多少？'], N, null, 'liang', ['Liang Zhiyuan to give this year’s test report for the paint line.', '请梁志远给今年喷漆线的检测报告。']],
  ]],
  ['qn-wattle', '2026-12-14', [
    ['env', ['Do you hold the discharge permits the law requires?', '是否持有法律要求的排污许可？'], C, 'an-permit'],
    ['env', ['What is your packaging made of?', '包装用什么材料？'], C, 'an-packaging'],
    ['supply', ['Can you supply certified wood?', '能不能提供认证木材？'], C, 'an-fsc'],
    ['supply', ['How do you control formaldehyde in boards?', '板材甲醛怎么控制？'], C, 'an-restricted'],
    ['labour', ['How do you make sure nobody under age is hired?', '怎么保证不招未成年人？'], C, 'an-age'],
    ['labour', ['Is overtime voluntary and paid?', '加班是否自愿、有没有加班费？'], C, 'an-hours'],
    ['safety', ['How often are evacuation drills held?', '多久做一次疏散演练？'], C, 'an-fire'],
  ]],
  ['qn-maple', '2026-12-10', [
    ['company', ['How many employees and plants do you have?', '有多少员工、几家工厂？'], C, 'an-profile'],
    ['company', ['Do you carry product liability insurance?', '有没有买产品责任险？'], C, 'an-insurance'],
    ['company', ['Do you hold a quality management certificate?', '有没有质量管理体系证书？'], C, 'an-iso'],
    ['product', ['How is formaldehyde in boards tested?', '板材甲醛怎么检测？'], C, 'an-restricted'],
    ['product', ['How are goods inspected before shipping?', '出货前怎么验货？'], C, 'an-final'],
    ['product', ['Is your wood certified?', '木材有没有认证？'], D, 'an-fsc'],
    ['product', ['Do your boards meet TSCA Title VI?', '板材是否符合 TSCA Title VI？'], N, null, 'he', ['The library has E1 test reports only, which are not the same test. He Jing to say whether any supplier has this one.', '答案库里只有 E1 检测报告，不是同一项。请何静确认有没有供应商做过这项。']],
    ['comply', ['Attach your latest social audit report.', '请附上最近的社会责任审核报告。'], C, 'an-bsci'],
    ['comply', ['Is your packaging recyclable?', '包装能不能回收？'], D, 'an-packaging'],
    ['comply', ['What is your minimum hiring age?', '最低招工年龄是多少？'], D, 'an-age'],
  ]],
];

const REVIEWS = [
  { key: 'rv-12-28', day: '2026-12-28', status: 'draft', open: 5, value: 7870000, noBasis: 7, title: ['Monday, December 28', '12月28日 周一'],
    body: [
      '**5 questionnaires** are open, with orders worth **¥7,870,000** waiting on them.\n\n**May miss their date**\n- Yunqi Hotel Group, due December 30: 5 of 9 not confirmed.\n- Nordhaven Retail, due December 31: 7 of 12 not confirmed.\n\n**Proof**\n- The BSCI report expired on December 20. Nordhaven and Maple & Pine both cite it; the new audit is booked for January 12. (Jiang Min)\n- FSC expires on January 18; the renewal is filed. (He Jing)\n- The personal data answer was due for review on December 15. (Du Ruo)\n\n**Can go out now**\n- Wattle Home: all 7 confirmed. (Xu Lan)\n\n**Just arrived**\n- Chengpin Living Malls: 24 questions, not entered yet.',
      '还有 **5 份**问卷没交，关系到 **¥7,870,000** 订单。\n\n**可能来不及**\n- 云栖酒店集团，12月30日交：9 题还有 5 题没确认。\n- Nordhaven 零售，12月31日交：12 题还有 7 题没确认。\n\n**证明文件**\n- BSCI 报告 12月20日已过期，Nordhaven 和 Maple & Pine 都引用了，新审核已约在 1月12日。（蒋敏）\n- FSC 1月18日到期，续证材料已交。（何静）\n- 个人信息那条答案 12月15日就该复核。（杜若）\n\n**现在就能交**\n- Wattle Home：7 题全部确认。（徐岚）\n\n**刚收到**\n- 城品生活广场：24 题，还没录入。',
    ] },
  { key: 'rv-12-21', day: '2026-12-21', status: 'final', open: 4, value: 6670000, noBasis: 7, title: ['Monday, December 21', '12月21日 周一'],
    body: ['**4 questionnaires** are open, with orders worth **¥6,670,000** waiting. Harbor Lane Living went out on December 16, two days early.\n\nThe BSCI report expired yesterday. Seven questions have no basis: Liang Zhiyuan and Shen Tao have two each.', '还有 **4 份**问卷没交，关系到 **¥6,670,000** 订单。Harbor Lane 12月16日已交，早了两天。\n\nBSCI 报告昨天过期。7 题没依据，梁志远和沈涛手上各 2 题。'] },
  { key: 'rv-12-14', day: '2026-12-14', status: 'final', open: 3, value: 3950000, noBasis: 1, title: ['Monday, December 14', '12月14日 周一'],
    body: ['**3 questionnaires** are open: Harbor Lane Living, Maple & Pine Stores and Wattle Home, with orders worth **¥3,950,000** waiting.\n\nThe BSCI report expires on December 20 and the new audit is not until January 12.', '还有 **3 份**问卷没交：Harbor Lane、Maple & Pine 商店、Wattle Home，关系到 **¥3,950,000** 订单。\n\nBSCI 报告 12月20日到期，新审核要到 1月12日。'] },
];

/** The sample rows in one language. */
export function demoRecordsFor(locale) {
  const at = locale === 'zh-CN' ? 1 : 0;
  const x = (pair) => pair[at];
  const put = (fields, slug, value) => { if (value !== '' && value != null) fields[slug] = value; };
  const library = new Map(ANSWERS.map((row) => [row[0], row]));
  const answers = ANSWERS.map(([key, topic, answer, person, approved, review, evidence, expires, status = 'approved', note]) => {
    const fields = { title: x(topic), status, answer: x(answer), owner: x(P[person]) };
    put(fields, 'approved-on', approved); put(fields, 'review-by', review); put(fields, 'evidence', evidence && x(evidence)); put(fields, 'evidence-expires', expires); put(fields, 'note', note && x(note));
    return { key, fields };
  });
  const questions = QUESTIONS.flatMap(([questionnaire, on, list]) => list.map(([section, question, status, basis, person, needs], index) => {
    const source = basis && library.get(basis);
    const fields = { title: x(question), questionnaire, number: index + 1, section: x(S[section]), status, owner: x(P[person || source[3]]), 'asked-on': on };
    if (source) { fields['draft-answer'] = x(source[2]); fields.basis = basis; put(fields, 'evidence', source[6] && x(source[6])); }
    put(fields, 'needs', needs && x(needs));
    return { key: `${questionnaire.replace('qn-', 'qs-')}-${String(index + 1).padStart(2, '0')}`, fields };
  }));
  const questionnaires = QUESTIONNAIRES.map(([key, title, customer, kind, status, due, person, value, total, sent, note]) => {
    const mine = status === 'sent' ? [] : questions.filter((row) => row.fields.questionnaire === key);
    const outdated = (row) => { const source = library.get(row.fields.basis); return Boolean(source) && ((source[7] && source[7] < AS_OF) || source[5] < AS_OF); };
    const count = (state) => (status === 'sent' ? (state === C ? total : 0) : mine.filter((row) => row.fields.status === state && !outdated(row)).length);
    const fields = { title: x(title), customer: x(customer), kind, status, 'due-on': due, owner: x(P[person]), 'order-value': value, questions: total, confirmed: count(C), drafted: count(D), 'no-basis': count(N), blocked: mine.filter(outdated).length };
    put(fields, 'sent-on', sent); put(fields, 'note', note && x(note));
    return { key, fields };
  });
  const reviews = REVIEWS.map((row) => ({ key: row.key, fields: { title: x(row.title), status: row.status, day: row.day, 'open-count': row.open, 'order-value': row.value, 'no-basis': row.noBasis, 'written-by': x(AGENT), body: x(row.body) } }));
  return { questionnaires, questions, answers, reviews };
}

/** What a fresh install opens on. */
export const demoRecords = demoRecordsFor('zh-CN');
