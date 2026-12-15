---
name: busa-handoffs
description: Shows a company owner where every job is stuck and in whose hands — orders, quotes, launches, payments, contracts and hires that pass through more than one department, each handoff with who has it, since when and whether it needs a decision, work or information; every waiting decision prepared with the one thing to know and the agent's advice; the kinds of approval the owner gives nearly every time and could hand over, with a limit; and a one-page weekly note. Use when someone asks what is stuck, whose hands a job is in, what waits for my decision, why customers still wait although AI writes everything in minutes, what the owner can stop approving, or wants a job tracked, passed on or decided, handoffs updated from chat and systems, or the weekly page written. 中文触发：卡在哪、现在在谁手里、有哪些等我拍板、带我把等我的事过一遍、审批太慢、哪些事不用我亲自批、放权、更新一下每件事到哪了、写这周的一页纸。
metadata:
  category: operations
  tags:
    - surface:busabase
    - workflow:handoffs-and-approvals
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-handoffs
    resources:
      - jobs
      - handoffs
      - limits
      - weeklies
    risk: gated-write
---

# Handoff Desk · 卡点看板

AI writes the quote in minutes; the customer still waits a week, because the quote is waiting for
somebody. This desk follows each job from one pair of hands to the next, gets every decision ready
for a yes or a no, and counts which decisions the owner no longer needs to make.

```txt
 order system · approval chat · shared folders
        ▼  runner agent: closes the stop that is finished, opens the next one
 job ─► handoff ─► handoff ─► handoff (no finish date = where the job is now)
          │ needs a decision > 1 day · information > 2 days · work > 3 days ⇒ stuck
          │ decision ⇒ brief + advice ── a person answers yes / no / ask first
          ▼
 every 90 days: asked ≥ 20 times and approved ≥ 97% ⇒ could be handed over, up to a limit
```

Answer in the language the person uses. With an owner, say it the way they would: "It has been with
you for six days. Margin is still 31%. I would approve it."

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-handoffs" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `jobs`, `handoffs`, `limits`, `weeklies`. If two desks are
installed, ask which one before writing. The rows a fresh install opens on are sample rows about a
fictional home-goods company, in Chinese; offer to archive them before tracking real jobs.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `jobs` 在办的事 | One job more than one department has to touch | A person, or the agent from the order system |
| `handoffs` 交接记录 | One time a job landed on somebody | The runner agent, or the person passing it on |
| `limits` 放权清单 | One kind of decision that keeps coming back | The agent counts and suggests; the owner decides |
| `weeklies` 每周一页 | One page a week for the owner | The agent drafts; a person finalises |

- **jobs** — `title`, `kind`, `status` (`moving`, `done`, `dropped`), `owner` (who wants it done),
  `value` (money at stake), `started-on`, `due-date` (the date somebody was promised), `done-on`,
  `note`.
- **handoffs** — `title` (what they have to do, starting with a verb), `job`, `department`,
  `person`, `need` (`decision`, `information`, `work`), `received-on`, `finished-on` (empty while it
  is still there), `brief` and `advice` (`approve`, `ask`, `reject`) for decisions, `written-by`.
  A job that is `moving` has exactly one open handoff.
- **limits** — `title`, `decides-now`, `could-decide`, `limit` ("Up to 8%"), `asked`, `approved`,
  `wait-days` (average), `status` (`suggested`, `handed-over`, `keep`), `counted-on`, `reason`.
- **weeklies** — `title`, `status` (`draft`, `final`), `week-end`, `finished`, `stuck`,
  `money-stuck`, `written-by`, `body`.

Money is in the currency set in the app's `config.js` (`currency`, yuan by default).

## The rules — once, everywhere

```txt
where a job is  = its handoff with no finished-on
days held       = today − received-on (or finished-on − received-on once passed on)
stuck           = still there after more than 1 day for a decision, 2 for information, 3 for work
money held up   = sum of value over stuck jobs
past its date   = moving, and due-date is before today

could hand over = status suggested, asked at least 20 times in 90 days, approved at least 97%
days waited     = asked × average wait
```

The limits live in `config.js` (`stuckAfter`, `handOver`) and the app computes the same rules
(`model.js`). Days are calendar days.

## Workflows

### Update where everything is 更新每件事到哪了 (daily)

1. Read the order system, the approval chat and the shared folders since the last update.
2. For each job that moved: set `finished-on` on the open handoff, then open the next one with the
   person, what they have to do and what it needs. Close before you open; never leave two open.
3. A finished job gets `status: done` and `done-on`. Its last handoff closes the same day.
4. For each new decision, write the brief and the advice (below).
5. List the jobs you could not place. Ask; do not guess who has them.

### Get a decision ready

`brief` holds only what would change the answer: the money, how it compares with last time or with
the rule, and the one risk. Two or three short sentences. `advice` is `approve` when it fits past
practice, `ask` when one fact is missing (say which, and who knows it), `reject` when it breaks a
rule. Never advise without the numbers in front of you.

### Clear the owner's decisions one by one 带老板过一遍

Show one at a time, longest wait first: what, how much, the brief, the advice. Wait for the answer.
Record exactly what they said, close that handoff, open the next for whoever acts on it, then show
the next one. Stop when they stop.

### Suggest what to hand over (every 90 days)

Group the decisions of the last 90 days by kind. Count asked, approved and average wait. For a kind
asked at least 20 times and approved at least 97%, look at what the refused ones had in common and
propose a limit that would have caught them. Keep rare, large or irreversible decisions with the
owner whatever the count. When the owner agrees, set `handed-over` and route those handoffs to the
new person from then on.

### Write the weekly page

Finished, stuck with whose hands and the money, what waits for the owner personally, and the one
change that would free the most. Under 200 words, saved as a draft.

## Not this desk

- What each person did yesterday and plans today: that is `busa-standup`. Here a row is a job moving
  between departments, not a person's day.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- An agent gets a decision ready; it never makes one, and never records an answer nobody gave. It
  never pays, signs, orders or sends anything.
- It shows where work sits today. No ranking of people, no totals per person over time, no use in
  appraisals. A stop can be long because the person was waiting for somebody else; say so.
- Only the owner hands a decision over or takes it back.
- Never edit a closed handoff to change history; add a note to the job.
- The app reads only. It sends nothing outside Busabase.
