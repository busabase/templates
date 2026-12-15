---
name: busa-ai-payback
description: Shows a company owner whether the AI every employee has is making the company faster — each repeated piece of work timed from request to finished, before AI and now, split into hands-on hours and waiting, set against its monthly AI cost, with a verdict (really faster, only people faster, not worth it, cannot tell); the timings behind it; AI bills by department with seats paid and used; and the fixes that remove what the work waits for. Use when the owner asks whether the AI spend is working, why the company is no faster although everyone uses AI, which work really got faster, what work is waiting for, which AI seats or tools to stop paying for, or wants the monthly AI check-up, a piece of work timed, an AI bill recorded or a fix proposed. 中文触发：AI 有没有用、员工都配了 AI 为什么没提效、AI 花的钱值不值、哪件事变快了、卡在哪、哪些 AI 账号可以停、做一次 AI 体检、给这件事计时。
metadata:
  category: operations
  tags:
    - surface:busabase
    - workflow:ai-adoption
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-ai-payback
    resources:
      - workflows
      - timings
      - bills
      - fixes
    risk: gated-write
---

# AI Payback · AI 提效账本

The owner gave every employee AI and the company is no faster. This desk finds out why, one piece
of work at a time. It times work from "somebody asked" to "it is finished", before AI and now,
separates the hours somebody worked on it from the days it waited, and puts the result next to
the AI bill. Most of the time the people did get faster; the work still waits for a decision, or
for two AIs that cannot read each other.

```txt
 systems that hold the work ─► timing: days request→finished · hands-on hours · sample
 invoices, card, admin pages ─► AI bill: department · tool · seats paid / used · amount
                                  ▼
   piece of work: before ─► now      waiting = days − hands-on hours ÷ 8
     finished ≥ 20% sooner, worth more than its AI bill → really faster  真的快了
     fewer hours, finished no sooner                    → only people faster  人快事没快
     hours saved worth no more than the bill            → not worth it  不划算
     never timed, or timed over 60 days ago             → cannot tell  说不清
                                  ▼
   fix: one blocker · one change · an owner · a date ── a person decides and does it
```

Answer in the language the person uses. With an owner, use plain words: days, hours, money. Do not
say "workflow", "efficiency gain" or "adoption rate".

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-ai-payback" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `workflows`, `timings`, `bills`, `fixes`. If two desks are
installed, ask which one before writing. The rows a fresh install opens on are sample rows about a
fictional home-goods company, in Chinese; offer to archive them before recording real work.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `workflows` 工作事项 | One piece of work the company does again and again | People own the name, department, owner, where counting starts and stops, times a month and staff cost; the agent keeps before, now and last timed equal to the latest timings |
| `timings` 计时记录 | One time a piece of work was timed | The agent, from a system; or a person |
| `bills` AI 账单 | What one department paid for one AI tool in one month | The agent, from invoices, the card and admin pages |
| `fixes` 改进事项 | One change that removes what the work waits for | The agent proposes; a person owns it |

- **workflows** — `name`, `department`, `owner`, `from-to` ("Customer asks → quote sent"),
  `before-days`, `before-hours`, `now-days`, `now-hours`, `measured-on`, `jobs-per-month`,
  `hour-cost`, `ai-cost` (this work's share of the AI bill, a month), `ai-mode` (`solo` each person
  uses their own AI; `shared` the team uses one; `connected` the AI reads and writes where the work
  happens), `note` (what is going on, in two sentences).
- **timings** — `title`, `workflow`, `period` (`before`, `now`), `timed-on`, `days`, `hours`,
  `sample` (how many jobs), `written-by`, `source` (which system, which fields).
- **bills** — `title`, `department`, `kind` (`seats`, `service`, `usage`), `billed-on` (last day of
  the month), `amount`, `seats`, `seats-used` (used in the last 30 days), `written-by`.
- **fixes** — `title`, `workflow`, `blocker` (`approval`, `disconnected`, `rekeying`,
  `nobody-reads`, `unused`, `not-measured`), `status` (`open`, `in-progress`, `done`, `dropped`),
  `owner`, `due-date`, `proposed-by`, `plan`.

Money is in the currency set in the app's `config.js` (`currency`, yuan by default).

## The rules — once, everywhere

```txt
days            = from the moment somebody asks to the moment it is finished, not from opening the file
working         = hands-on hours ÷ 8, in days;  waiting = days − working
hours saved     = (before-hours − now-hours) × jobs-per-month
worth           = hours saved × hour-cost
left after bill = worth − ai-cost

cannot tell     = before or now missing, or last timed more than 60 days ago
not worth it    = left after bill is zero or less
really faster   = left after bill is positive and days fell by 20% or more
only people faster = left after bill is positive and days fell by less than 20%

tied to no work = last month's AI bills − the sum of ai-cost over all work
```

The thresholds live in `config.js` (`fasterBy`, `timingDays`, `hoursPerDay`) and the app computes
the same rules (`model.js#verdict`). "Worth" is staff time at cost. It is money only if those hours
go to other work; say so when the owner asks for the saving.

## Workflows

### Monthly AI check-up 每月 AI 体检

1. Read last month's AI bills: one row per department and tool, seats paid and used.
2. Time every piece of work again: at least ten jobs finished in the last 30 days, start and end
   from the system that holds them, hands-on hours from edit logs or the people who did them. Write
   one `timings` row with the sample and the source, then update `now-days`, `now-hours` and
   `measured-on`. If you cannot reach the system, say so and leave it; an estimate is not a timing.
3. For work that is only-people-faster or not worth it and has no open fix, propose one.
4. Report what you could not time, and how much spend no work accounts for.

### Answer "we pay for AI every month, is it working?"

Read only, one screen, plain words: what AI cost last month; the work that is really faster, by
name; the work where only people got faster, and what each one waits for; what is not worth its
bill; the spend tied to no work; the three fixes to push this week.

### Propose a fix

Find what the work waits for. Name one blocker. Propose one change a person can finish in two
weeks. Try them in this order: remove a decision or set a limit below which nobody has to ask; put
the two AIs on one table; stop making something nobody reads; stop paying for what nobody uses.
Buying another tool comes last.

### Add a piece of work

Ask where counting starts and stops, how often it happens, and how long it took before AI. If
nobody knows, leave `before` empty and add a `not-measured` fix: old folders and chat history
usually hold ten examples.

## Not this desk

- Which tool to renew, downsize or cancel, and by when: that is `busa-tool-stack`. Here the AI bill
  is only a monthly total per department, to set against the time saved.
- Which agents run, what they may access and how often they fail: that is `busa-agent-roster`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- Time the work, never the person. No ranking of employees, no hours per person, no names on unused
  seats. If asked for a list of who does not use AI, give counts by department and explain why.
- People decide what to fix, what to stop paying for and who does it. An agent never cancels a
  tool, never removes a seat, never changes who approves what.
- Never write a number nobody measured. Missing is better than guessed.
- Never edit a past timing to change history; write a new one.
- The app reads only. It sends nothing outside Busabase.
