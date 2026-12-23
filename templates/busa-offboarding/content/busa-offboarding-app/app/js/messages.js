// Every visible string, in both languages. Screens look keys up here; none
// hard-code copy, so a third locale is one more block.
const common = {
  en: {
    views: 'Views', language: 'Language', guide: 'Help & settings', loading: 'Reading the latest page of each table…', refresh: 'Refresh', retry: 'Retry', close: 'Close', back: 'Back', open: 'Open navigation',
    openFull: 'Open full page', select: 'Select a row to see it here.', notLoaded: 'Not in the loaded rows', empty: 'Nothing here yet.', matches: 'No loaded rows match.', clear: 'Clear filters', more: 'Load more', all: 'All', allOwners: 'Everyone',
    search: 'Filter loaded rows', partial: 'Some tables could not be read; their numbers are missing, not zero.', stale: 'This data is more than 15 minutes old. Refresh to see the latest.',
    attention: 'Look at these first', needsYou: 'Look at these first', seeAll: (count) => `See all ${count}`, item: 'Item', table: 'Table', whyHere: 'Why it is here', owner: 'Owner', statusFilter: 'Status', ownerFilter: 'Owner',
    askTitle: 'What you can ask your agent', boundaryTitle: 'What this app does not do', runtimeTitle: 'Connection', guideTitle: 'How this works', loopTitle: 'In four steps', provider: 'Data source', runtime: 'Runtime',
    hintHosted: 'Running inside Busabase with your own session. Check that this folder was installed whole and that you can read it.', hintStandalone: 'Running standalone. Connect to Busabase from the setup screen, or open the app inside Busabase.',
    hintDevProxy: 'Running standalone with a server-side credential. Check its Space and permissions.', hintUnknown: 'Could not tell where this app is running. Reload, or open it from Busabase.',
    permission: 'This account cannot read this desk.', setup: 'This desk is not installed completely.', error: 'The data could not be read.',
  },
  'zh-CN': {
    views: '视图', language: '语言', guide: '帮助与设置', loading: '正在读取每张表最新的一页…', refresh: '刷新', retry: '重试', close: '关闭', back: '返回', open: '打开导航',
    openFull: '打开完整页面', select: '选择一行在这里查看。', notLoaded: '不在已加载的记录中', empty: '这里还没有内容。', matches: '已加载的记录中没有匹配项。', clear: '清除筛选', more: '加载更多', all: '全部', allOwners: '所有人',
    search: '筛选已加载的记录', partial: '部分表读取失败，相关数字是缺失而不是零。', stale: '数据已超过 15 分钟，刷新查看最新内容。',
    attention: '先看这几件', needsYou: '先看这几件', seeAll: (count) => `查看全部 ${count} 项`, item: '事项', table: '所在表', whyHere: '为什么在这里', owner: '负责人', statusFilter: '状态', ownerFilter: '负责人',
    askTitle: '你可以对 Agent 说', boundaryTitle: '这个应用不做什么', runtimeTitle: '连接', guideTitle: '这个怎么用', loopTitle: '四步', provider: '数据来源', runtime: '运行环境',
    hintHosted: '正在 Busabase 内以你的账号运行。请确认这个文件夹是完整安装的，并且你有读取权限。', hintStandalone: '正在独立运行。请在设置页连接 Busabase，或在 Busabase 里打开这个应用。',
    hintDevProxy: '正在独立运行并使用服务端凭据。请检查它的空间和权限。', hintUnknown: '无法判断应用运行在哪里。请刷新，或从 Busabase 中打开。',
    permission: '这个账号没有读取权限。', setup: '没有完整安装。', error: '数据读取失败。',
  },
};

export const messages = {
  en: {
    ...common.en,
    overview: 'Hand-overs', reasonSummary: 'Accounts still open after leaving, customers with nobody, late items', allOwners: 'All managers', ownerFilter: 'Manager', owner: 'Manager',
    heroContext: (date, count) => `${date} · ${count} people handing over`,
    hero: (active, open, access, gone, money, customers) => (active
      ? `${active} people are handing over, with <b>${open}</b> items still open. ${access ? `The ${gone} people who have already left still have <b>${access}</b> accounts open.` : 'Nobody who has left still has an account open.'} ${customers ? `Customers worth <b>${money}</b> a year have nobody to take them.` : ''}`
      : 'Nobody is handing over right now.'),
    tileActive: 'Handing over', closedThisMonth: (count) => `${count} more closed this month`, tileOpen: 'Items still open', ofItems: (count, people) => `of ${count}, for the ${people} people handing over`,
    tileAccess: 'Accounts still open after leaving', accessDetail: 'close these first', tileCustomers: 'Customers with nobody', customers: (count) => `${count} customers, a year of orders`,
    mainTitle: 'Who is handing over', daysLeft: (days) => `${days} ${days === 1 ? 'day' : 'days'} left`, lastDayToday: 'Last day today', leftAgo: (days) => `Left ${days} ${days === 1 ? 'day' : 'days'} ago`,
    doneOf: (done, total) => `${done} of ${total} done`, allDone: 'Everything handed over', nobodyLeaving: 'Nobody is leaving.',
    closedOn: (date) => `Closed ${date}`, doneOn: (date) => `Handed over ${date}`, stillOpen: 'Still open after leaving', waitingConfirm: 'Awaiting confirmation', nobody: 'Nobody named to take it',
    lateSince: (date) => `Late, was due ${date}`, dueOn: (date) => `Due ${date}`, aYear: 'a year', waitingFor: (who) => `waiting for ${who} to confirm`, nobodyYet: 'Nobody yet',
    askFirst: 'Ask your agent: “Someone has given notice”.', nothingWaiting: 'No accounts still open after leaving, no customers with nobody, nothing late.',
    reason: { access: 'Still open after leaving', problem: 'Check found a problem', customer: 'Customer with nobody', returned: 'Not returned', overdue: 'Late', unconfirmed: 'Not confirmed' },
    kinds: { customer: 'Customers', work: 'Open work', access: 'Accounts and access', files: 'Files', equipment: 'Equipment', money: 'Advances and loans' },
    reviewTitle: 'Weekly review', openReview: 'Open the review', lastDayLabel: 'Last day', progressLabel: 'Done', stateLabel: 'State', checksTitle: 'After-leaving checks', closedLabel: 'Closed', lastDayOn: (date) => `Last working day ${date}`,
    loop: [
      'When someone gives notice, the agent drafts the list from what they own: customers, work in hand, every account, files, equipment and money held. Their manager names who takes each one.',
      'Each item has a date. The agent reminds the leaver to hand it over and the receiver to confirm it; nothing counts as done until the receiver says so.',
      'On the last day every account is closed by whoever runs that system, and equipment and money come back.',
      'After they have gone, the agent checks old logins, anything still spending under their name and customers still assigned to them, and writes one page a week.',
    ],
  },
  'zh-CN': {
    ...common['zh-CN'],
    overview: '交接总览', reasonSummary: '离开后还开着的账号、没人接的客户、超期的事', allOwners: '所有负责人', ownerFilter: '负责人', owner: '负责人',
    heroContext: (date, count) => `${date} · ${count} 人在交接`,
    hero: (active, open, access, gone, money, customers) => (active
      ? `${active} 人在交接，还有 <b>${open}</b> 项没完。${access ? `已离开的 ${gone} 人还有 <b>${access}</b> 个账号开着。` : '已离开的人账号都关了。'}${customers ? `一年订单 <b>${money}</b> 的客户还没人接。` : ''}`
      : '现在没有人在交接。'),
    tileActive: '交接中', closedThisMonth: (count) => `本月另有 ${count} 人已办结`, tileOpen: '还没交完', ofItems: (count, people) => `${people} 人共 ${count} 项`,
    tileAccess: '离开后还开着的账号', accessDetail: '先关这些', tileCustomers: '没人接的客户', customers: (count) => `${count} 家，按一年订单算`,
    mainTitle: '谁在交接', daysLeft: (days) => `还剩 ${days} 天`, lastDayToday: '今天最后一天', leftAgo: (days) => `已离开 ${days} 天`,
    doneOf: (done, total) => `${total} 项完成 ${done} 项`, allDone: '都交完了', nobodyLeaving: '没有人要走。',
    closedOn: (date) => `${date} 已关`, doneOn: (date) => `${date} 已交`, stillOpen: '离开后还开着', waitingConfirm: '等接手人确认', nobody: '还没定谁接',
    lateSince: (date) => `已超期，原定 ${date}`, dueOn: (date) => `${date}前`, aYear: '一年', waitingFor: (who) => `等${who}确认`, nobodyYet: '还没定',
    askFirst: '对 Agent 说：「有人提离职了」。', nothingWaiting: '没有离开后还开着的账号、没人接的客户，也没有超期的。',
    reason: { access: '离开后还开着', problem: '检查有问题', customer: '客户没人接', returned: '没归还', overdue: '超期', unconfirmed: '没确认' },
    kinds: { customer: '客户', work: '在办的事', access: '账号权限', files: '文件资料', equipment: '设备', money: '借款备用金' },
    reviewTitle: '交接周报', openReview: '打开周报', lastDayLabel: '最后工作日', progressLabel: '完成', stateLabel: '状态', checksTitle: '离职后检查', closedLabel: '已办结', lastDayOn: (date) => `最后工作日 ${date}`,
    loop: [
      '有人提离职，Agent 按他名下的东西起草清单：客户、在办的事、每个账号、文件、设备、借款备用金。每一样由负责人定谁接。',
      '每一样都有日期。Agent 提醒离职人去交、接手人去确认；接手人没确认，就不算交完。',
      '最后一天，每个账号由该系统的管理员关掉，设备和借款收回来。',
      '人走以后，Agent 再查旧账号有没有登录、名下还有没有在花钱的、客户是不是还挂在他名下，每周出一页周报。',
    ],
  },
};
