---
name: busa-agent-roster
description: Roster of every AI agent a company runs, on any platform (Claude Code, Claude Agent SDK, Codex, n8n, Zapier and others), kept current by an ops agent — each agent's job, owner, platform, model, access level (read only, drafts, writes internal systems, acts outside the company) and access in detail, status (trial, active, paused, retired), monthly budget, spend this month, runs and success rate over seven days, last review and reviewer; incidents when an agent got something wrong; a change log of every prompt, model, tool, access, budget and status change with who approved it; and a weekly agent-operations review. Use when the user asks which agents need attention, what the agents cost this month or whether any is over budget pace, which agents are failing, which have more access than their job needs, which changes went in without an approval, which agents are due a review, wants to log an incident or a change, review one agent, sync run logs and billing into the roster, or write or compare the weekly agent ops review.
metadata:
  category: operations
  tags:
    - surface:busabase
    - workflow:agent-operations
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-agent-roster
    resources:
      - agents
      - incidents
      - changes
      - reviews
    risk: gated-write
---

# Agent Roster

One roster for every AI agent the company runs, whatever it runs on. Each agent has an owner, a
job, a stated reach, a monthly budget and a review date. An ops agent reads each platform's run
logs and billing every day and keeps the numbers current; people write every change into the
change log with who approved it, and every mistake into incidents. The board shows what needs a
person: an open incident, an agent failing or heading past its budget, a review overdue, a change
nobody approved.

```txt
 run logs (each platform) ──┐
 billing dashboards ────────┤  ops agent: runs · success · spend · last run   (numbers only)
                            ▼
        agents: owner · job · access · budget · status · last review
           ▲                      │ open incident            ⇒ look now
 people ───┤ change log           │ success < 90% (7 days)   ⇒ failing
 (who      │ (who approved)       │ spend pace > budget      ⇒ over pace
 approved) └ incidents            │ review > 30 days (14 if it acts outside) ⇒ review due
                                  │ change with no approver  ⇒ not approved
                                  ▼
               weekly agent ops review (draft) ── a person finalises it
```

## Find this roster — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-agent-roster" && n.metadata?.resourceKey === "app-root")) {
    console.log(`roster ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `agents`, `incidents`, `changes`, `reviews`. If two
rosters are installed, ask which one before writing.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `agents` | One AI agent, on any platform | People own the name, team, owner, job, platform, model, access, status, budget and review; the ops agent keeps runs, success rate, spend, last run and open incidents current |
| `incidents` | One time an agent got something wrong or failed so a person had to notice | Whoever found it, person or agent |
| `changes` | One change to an agent's prompt, model, tool, access, budget or status | The person who made it, naming who approved it |
| `reviews` | The weekly agent-operations review | The ops agent, every Monday |

### agents

- `name`, `team` (`support`, `sales`, `engineering`, `finance`, `marketing`, `operations` —
  rename the choices to your own teams), `owner` (the person answerable for it), `job` (one line:
  what it does), `platform`, `model`.
- `access-level` — how far it reaches: `read-only`, `drafts` (writes drafts a person sends),
  `writes-internal` (changes internal systems), `acts-external` (sends, pays or changes something
  outside the company). `access-scopes` — the access in detail, system by system.
- `status` — `trial`, `active`, `paused`, `retired`. Trial and active agents are **running**.
- `monthly-budget` and `spend-mtd` — dollars this calendar month. `spend-as-of` — the date
  `spend-mtd` was counted through; set the two together.
- `runs-7d` and `success-rate` — runs over the last seven days and the share, in %, that finished
  without an error or a human correction. Leave `success-rate` empty when there were no runs.
- `open-incidents` — its incidents that are `open` or `investigating`.
- `last-run`, `last-review` (the date a person last reviewed its job, access and cost),
  `reviewer`, `summary` (one or two sentences: how it is doing and why).

### incidents

`title`, `agent`, `severity` (`high`, `medium`, `low`), `status` (`open`, `investigating`,
`resolved`), `opened-on`, `resolved-on`, `found-by`, `what-happened` and `fix`. High means
customers, money or data were affected.

### changes

`title`, `agent`, `kind` (`prompt`, `model`, `tool`, `access`, `budget`, `status`), `changed-on`,
`changed-by`, `approved-by` (empty means nobody approved it), `before`, `after`, `reason`. For
`access` and `status` changes, `before` and `after` are the choice ids; for `budget`, the dollar
amounts; for `model`, the model names.

### reviews

`title` ("Week of Nov 16 – Nov 22"), `status` (`draft` / `final`), `period-start`, `period-end`,
`headline`, `spend-mtd-total`, `budget-total`, `live-count`, `failing-count`,
`over-pace-count`, `review-due-count`, `open-incident-count`, `written-by`, and `body` in Markdown.

## The rules — once, everywhere

```txt
running       = status is active or trial         (paused and retired agents raise nothing)
failing       = running and success-rate < 90      (no runs, no verdict)
spend pace    = spend-mtd ÷ day of spend-as-of × days in the month
                (none when spend-as-of is empty or from another month)
over pace     = running and spend pace > monthly-budget
review window = 14 days if access-level is acts-external, otherwise 30 days
review due    = running and no review inside its window, or never reviewed
not approved  = a change with no approved-by

the agent's model, access-level, monthly-budget and status = the `after` of its latest change of that kind
open-incidents = its incidents that are open or investigating
success (overview) = success-rate weighted by runs-7d over running agents
```

The thresholds live in `config.js` (`successFloor`, `reviewWindowDays`,
`externalReviewWindowDays`) and the app computes the same rules (`model.js`), so a number or a
flag that disagrees with the records is visible at once.

## Workflows

### Sync run logs and billing (daily, ops agent)

1. For each running agent, read its platform's run log and its billing for this month.
2. Update only `runs-7d`, `success-rate`, `spend-mtd`, `spend-as-of`, `last-run`. If you cannot reach a source,
   leave the field and say so — never carry an old number forward as if it were new.
3. If a run log shows something a person must know — a wrong action, a runaway loop, a cost
   spike — add an `incidents` row and update `open-incidents`.
4. Never change an agent's prompt, model, tools, access, budget or status. List what you would
   propose instead.

### Answer "which agents need attention?"

Read only. Agents running, spend against budget and the month's pace, success rate; then every
open incident, failing agent, agent over pace, review due and change without an approval, each
with its owner. One screen, numbers first.

### Review one agent

Read only, unless asked to record the review. Its job, owner, access in detail, spend and pace,
runs and success, incidents, the changes of the last 60 days and who approved them, and whether
its access is wider than its job needs. End with keep, narrow access, pause or retire, and why.
When the person says they reviewed it, set `last-review` and `reviewer`.

### Log a change or an incident

Write the row with who made it and who approved it, then update the agent's matching field. If an
access or budget change has no approver, say so plainly — do not fill the approver in yourself.

### Write the weekly agent ops review

From the records only: headline, spend against budget and pace, failing agents, agents over pace,
open incidents, reviews due, changes without an approval, and what changed since last week.
Write it with `status: draft`; a person changes it to `final`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- People own every agent's prompt, model, tools, access, budget and status. The ops agent never
  grants, widens or revokes access, never raises a budget, never pauses or retires an agent and
  never approves a change — it reports and proposes, a person acts.
- Never put a secret, API key or token into any field; `access-scopes` names systems and
  permissions, never credentials.
- Never edit a past change or incident to change history; write a new one that corrects it.
- The app reads only. It sends nothing outside Busabase.
