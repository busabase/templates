---
name: "Source rules 出处规则"
description: "How to name a source, and which one wins. 怎么写出处，互相矛盾听谁的。"
position: 12
agentPrompts: [{"key": "fix-sources", "label": {"en": "Find what has no source", "zh-CN": "找出没有出处的"}, "body": {"en": "Read the `gbrain` skill in this folder and follow it. Use its `citation-fixer` skill. List every decision, promise, page and bet with no source, and suggest where it came from. Change nothing until I choose.", "zh-CN": "先阅读本文件夹里的 `gbrain` Skill，按它的规则做。用里面的 `citation-fixer` 技能。列出没有出处的决定、承诺、知识页和预测，并猜一下可能出自哪里。我选了再改。"}, "intent": "change"}]
---

# Source rules

- Every decision, promise and conclusion names **the day and the meeting or document** it came from.
- Quotes are copied exactly. No exact words, no quote.
- No source? Say "no source".
- Two sources disagree: show both, with dates. Trust in this order: what you just said, confirmed
  decisions, timelines and meeting notes, then anything from outside.
- A recorder's automatic summary is a lead, not a fact. Check it against the text.
- When a decision changes, the old one stays and points to the new one.

---

# 出处规则

- 每条决定、承诺、结论都写明**哪天、哪次会或哪份资料**。
- 原话照抄，一个字不改。没有原话就空着，不要编。
- 没有出处的，直说「没有出处」。
- 两处对不上，两处都列，标上日期。先信谁：你刚说的 → 已确认的决定 → 时间线和会议记录 → 外面查来的。
- 录音工具自动写的摘要只是线索，要回原文核对。
- 决定改了，旧的留着，指向新的。
