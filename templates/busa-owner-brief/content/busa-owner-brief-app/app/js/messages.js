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
    overview: 'This morning', reasonSummary: 'Mismatches, and numbers past their line', allOwners: 'All departments', ownerFilter: 'Department', owner: 'Who',
    heroContext: (date, departments, numbers) => `${date} · ${numbers} numbers from ${departments} departments`,
    hero: (count, money, owner) => (count ? `Good morning. The departments disagree in <b>${count}</b> places, with <b>${money}</b> in them. ${owner ? `Only you can decide <b>${owner}</b> of them.` : 'None of them needs you.'}` : 'Good morning. Every department’s numbers agree.'),
    pastLine: (value) => `past the line of ${value}`, versus: (share, up, what) => `${share} ${up ? 'up' : 'down'} on ${what}`, versusLong: (share, up, value, what) => `${share} ${up ? 'up' : 'down'} on ${what} (${value})`, lastOn: (date) => `last reported ${date}`,
    mainTitle: 'Where the departments do not agree', deptSays: (name) => `${name} says`, oneSays: 'One side says', apart: (value) => `${value} apart`, collide: 'These collide', youDecide: 'You decide:', settling: (who, date) => `${who} settle it by ${date}`, allAgree: 'Nothing to report: the departments agree.',
    askFirst: 'Ask your agent: “Run the morning round”.', nothingWaiting: 'Everything agrees, everything is reported and nothing is past its line.', nothingElse: 'Everybody has reported and nothing is past its line.',
    reason: { owner: 'You decide', conflict: 'Does not match', alarm: 'Past the line', missing: 'Not reported', moved: 'Moved a lot' },
    alsoTitle: 'Also worth a look', briefTitle: (title) => (title ? `Brief: ${title}` : 'Brief'), openBrief: 'Open the brief',
    valueLabel: 'Latest', changeLabel: 'Change', fromTitle: 'Where the two numbers come from', historyTitle: 'Last seven reports', overdue: 'This was due to be settled already.',
    loop: [
      'Settle what each number counts, in one sentence, and which department reports it. Two meanings for one number is where most arguments start.',
      'Every morning each department’s own agent reads its own system and puts its numbers here. Nobody writes a report.',
      'A checker compares the numbers that should agree and the plans that depend on each other, and goes through both sides until every gap has a reason.',
      'The owner gets one page: how yesterday went, what does not match, and the few questions only the owner can answer.',
    ],
  },
  'zh-CN': {
    ...common['zh-CN'],
    overview: '今天早上', reasonSummary: '对不上的，和过了警戒线的', allOwners: '所有部门', ownerFilter: '部门', owner: '找谁',
    heroContext: (date, departments, numbers) => `${date} · ${departments} 个部门报了 ${numbers} 个数`,
    hero: (count, money, owner) => (count ? `早上好。各部门有 <b>${count}</b> 处说的对不上，涉及 <b>${money}</b>。${owner ? `其中 <b>${owner}</b> 件只有您能定。` : '都不用您出面。'}` : '早上好。各部门的数都对得上。'),
    pastLine: (value) => `过了 ${value} 的线`, versus: (share, up, what) => `比${what}${up ? '多' : '少'} ${share}`, versusLong: (share, up, value, what) => `比${what}（${value}）${up ? '多' : '少'} ${share}`, lastOn: (date) => `上次报是 ${date}`,
    mainTitle: '各部门说的，对不上的地方', deptSays: (name) => `${name}说`, oneSays: '一边说', apart: (value) => `差 ${value}`, collide: '撞上了', youDecide: '要您定：', settling: (who, date) => `${who}在说清，最晚 ${date}`, allAgree: '各部门的数都对得上。',
    askFirst: '对 Agent 说：「跑一遍早上的流程」。', nothingWaiting: '数都对得上，都报了，也没有过线的。', nothingElse: '都报了，也没有过线的。',
    reason: { owner: '要您定', conflict: '对不上', alarm: '过线了', missing: '没报', moved: '变化大' },
    alsoTitle: '另外看一眼', briefTitle: (title) => (title ? `晨报：${title}` : '晨报'), openBrief: '打开晨报',
    valueLabel: '最新', changeLabel: '变化', fromTitle: '这两个数从哪来', historyTitle: '最近七次', overdue: '这一处早该说清了。',
    loop: [
      '先把每个数的口径用一句话说死，定好哪个部门报。一个数两种理解，多半就是吵架的开头。',
      '每天早上，各部门自己的 Agent 读自己的系统，把数报到这里。没人再写汇报。',
      '对数 Agent 把该一致的数、互相依赖的计划两两对一遍，把两边明细翻到每一笔差额都有原因。',
      '老板只收一页纸：昨天怎么样，哪里对不上，以及只有老板能回答的几句话。',
    ],
  },
};
