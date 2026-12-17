---
name: busa-owner-brief
description: A one-page morning brief for a company owner, built from the numbers every department's own agent reports into one place — each number with one settled meaning, who reports it, what it is compared with and its alarm line; daily reports with their source; the conflicts where two departments' numbers differ or their plans collide, with the gap, the money, what was found and the one question only the owner can answer; and the brief itself. Use when the owner asks what they need to know this morning, how yesterday went, why Sales and Finance report different numbers, what does not match between departments, who has not reported, or wants the morning round run, a department's numbers reported, a number defined, a mismatch explained or settled, or the brief written. 中文触发：今天早上我该知道什么、昨天怎么样、老板晨报、写今天的晨报、各部门的数对不上、销售说的和财务说的不一样、剩下的单去哪了、谁还没报数、跑一遍早上的流程、把口径说死。
metadata:
  category: operations
  tags:
    - surface:busabase
    - workflow:owner-brief
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-owner-brief
    resources:
      - numbers
      - reports
      - conflicts
      - briefs
    risk: gated-write
---

# Owner's Brief · 老板晨报

Sales says twelve orders. Finance says eight deposits. Every department has its own AI writing its
own report, each one is right by its own count, and the owner is the only person who notices that
they do not fit. Here every department's agent puts its numbers in one place each morning, a
checker compares them, and the owner reads one page: what does not match, and what to decide.

```txt
 department agents ── each reads its own system ──► daily report ──► number (latest)
                                                                        │
 checker ── numbers that should agree · plans that depend on each other ┘
        ▼ a gap ⇒ conflict: both sides · the money · why · who settles it · a question for the owner, only if needed
        ▼
 one page before work: yesterday · what does not match · what only the owner can decide
```

Answer in the language the person uses. With an owner: short sentences, the money first, no
percentages of percentages, no praise, no background.

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-owner-brief" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `numbers`, `reports`, `conflicts`, `briefs`. If two desks
are installed, ask which one before writing. The rows a fresh install opens on are sample rows about
a fictional home-goods company, in Chinese; offer to archive them before reporting real numbers.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `numbers` 各部门的数 | One number, with one meaning | People settle the name, department, meaning, comparison and alarm line; the department's agent keeps the latest value and date |
| `reports` 每日报数 | One number on one day | The department's own agent, from its own system |
| `conflicts` 对不上的 | One place two departments do not fit | The checker opens it; people settle it |
| `briefs` 晨报 | One page for one morning | The checker drafts; a person may edit |

- **numbers** — `name`, `department`, `meaning` (one sentence: what it counts and what it leaves
  out), `unit` (`money`, `count`), `value`, `compare`, `compare-what` ("same day last week"),
  `better` (`higher`, `lower`, `neither`), `alarm`, `reported-on`, `every-day` (`yes` puts it on the
  owner's front page; keep it to four), `note`.
- **reports** — `title`, `number`, `reported-on`, `value`, `written-by`, `writer` (`agent`,
  `person`), `source` (which system).
- **conflicts** — `title`, `kind` (`numbers` two numbers differ, `plans` two plans collide),
  `status` (`open`, `explained`, `settled`), `left`, `left-says`, `right`, `right-says`, `money`,
  `found-on`, `settle-by`, `who`, `question` (only when the owner is the one who has to choose),
  `why`.
- **briefs** — `title`, `status` (`draft`, `sent`), `day`, `open-conflicts`, `money`,
  `written-by`, `body`.

Money is in the currency set in the app's `config.js` (`currency`, yuan by default).

## The rules — once, everywhere

```txt
change        = (value − compare) ÷ compare
wrong way     = down when higher is better, up when lower is
past the line = value below alarm when higher is better, above alarm when lower is
not reported  = reported-on is before today
moved a lot   = a front-page number that moved the wrong way by 10% or more
gap           = |left number − right number|
for the owner = open, and it has a question
```

`bigMove` lives in `config.js` and the app computes the same rules (`model.js`). The owner's
conflicts come first, then the rest, each by the money in it.

## Workflows

### The morning round 早上的流程 (daily, before work)

1. **Report.** Each department's agent reads its own system exactly as `meaning` says, writes one
   `reports` row per number with the source, then updates `value` and `reported-on`. A number it
   cannot read keeps its old date. Never fill a gap with yesterday's value under today's date.
2. **Compare.** Check the numbers that should agree (orders signed and deposits received; people
   employed and people paid; sales from ads and money received) and the plans that depend on each
   other (what is promoted and what is in stock; what is complained about and what is on order).
3. **Dig.** For each gap, go through both sides line by line until every unit has a reason. Open a
   conflict with both statements, the money, what you found in two sentences and who can settle it.
   Add a `question` only if the owner has to choose; if two managers can settle it, leave it empty.
4. **Write the brief.** Under 200 words: the front-page numbers in one sentence; the owner's
   questions, most money first; what is being sorted out; who did not report.

### Settle what a number counts 把口径说死

Most mismatches are two meanings under one name. Write one sentence that says what is counted and
what is left out, agree it with both departments, put it in `meaning`, and say who reports it.

### Settle a conflict

Record the answer in the words it was given, set `settled`, and correct the meaning or the handover
that let it happen. If the same pair of departments comes back, say so in the next brief.

## Not this desk

- Quarterly goals and whether they are on track: that is `busa-okr`. A number here has no target; it
  has a meaning, a comparison and an alarm line.
- Matching orders, invoices and payments one by one: that is `busa-audit`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- A department's agent writes only that department's numbers. Nobody corrects another department's
  number; open a conflict.
- Report the gap, never the culprit. Say what each side counts, not who is wrong.
- Never act on a question the owner has not answered: no order stopped, no ad moved, no payroll
  changed.
- Payroll and staff numbers are totals only. Never write a name or a salary here.
- Never edit a past report to change history; write a correction the next day.
- The app reads only. It sends nothing outside Busabase.
