---
name: Editorial Standards
description: The human's SEO standards — audience, topics, quality bar and red lines. The agent reads this before every report and every draft; where an Experience row conflicts with it, this doc wins.
position: 6
agentPrompts:
  - key: check-against-standards
    label:
      en: "Check a draft against our standards"
      zh-CN: "按内容标准检查一份草稿"
    intent: read-only
    body:
      en: "Read the `busa-seo-evolve` skill in this folder, then check the draft or title I name against this doc and the adopted Experience rows. List each problem with the line it breaks. Do not edit the draft."
      zh-CN: "先阅读本文件夹的 `busa-seo-evolve` skill，然后按本文和已采纳的经验检查我点名的草稿或标题，逐条列出问题并注明违反的是哪一行。不要修改草稿。"
  - key: update-standards
    label:
      en: "Add a new standard"
      zh-CN: "补充一条内容标准"
    body:
      en: "Read the `busa-seo-evolve` skill in this folder and follow its workflow, then fold the standard I describe into the right section of this doc, keeping the rest unchanged, and show me the change before proposing it."
      zh-CN: "先阅读本文件夹的 `busa-seo-evolve` skill 并遵循其工作流程，然后把我描述的标准写进本文合适的章节，其余内容保持不变，提交前先给我看改动。"
---

These are the human's standards, not the agent's method. The agent reads this
doc before every weekly report and every draft. Fill in the parts marked
"(to fill in)" before the first real run: an empty standard is no standard.

## 1. Who we write for

- Reader: (to fill in — role, situation, what they are trying to get done)
- What they already know: (to fill in)
- What we want them to do next: (to fill in — try the product, read the docs, contact us)

## 2. What we write about

- Topics we own: (to fill in)
- Topics we leave alone: (to fill in)
- One page per search intent. If a page already targets it, improve that page.

## 3. Quality bar

- Answer the question in the first paragraph.
- Show the real steps, with real screenshots or examples.
- Every factual claim is either ours to make or linked to its source.
- (to fill in — length, tone, house style)

## 4. Red lines

- No invented numbers, customers, reviews or quotes.
- No keyword stuffing, no pages written only for a search engine.
- Titles do not promise "the best" anything.
- Nothing goes live without the human's go-ahead on that change.
