---
name: busa-tool-stack
description: Tool-stack desk for every paid SaaS tool and AI API a company uses, kept current by a billing agent — each tool's category, plan, owner, billing (monthly, annual, usage), seats paid and seats used in the last 30 days, monthly cost, monthly budget for usage-billed APIs, renewal date, auto-renew, notice period to cancel, the tools it overlaps with, and status; every charge found on the company cards and invoices, matched to its tool or left unmatched; renewal decisions (renew, downsize, switch, cancel) with the saving and the last day to act; and a monthly stack review. Use when the user asks what the company spends on tools or AI, where seats sit idle, which renewals or notice periods are coming up, which AI APIs are over budget, which charges nobody recognises, which tools do the same job, what can be cancelled, wants charges or seat usage synced, a tool added, a renewal decision proposed, or the monthly stack review written or compared.
metadata:
  category: finance
  tags:
    - surface:busabase
    - workflow:saas-spend
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-tool-stack
    resources:
      - tools
      - charges
      - decisions
      - reviews
    risk: gated-write
---

# Tool Stack

Every paid tool and AI API on one list, with an owner, how it bills, the seats paid and used, the
renewal date and the notice period. A billing agent reads the company cards, vendor invoices and
each tool's admin panel; it writes every charge and keeps cost and seats current. Before anything
renews, it proposes what to do and what that saves. People decide, cancel and pay. The board shows
the money leaking out.

```txt
 company cards ───┐
 vendor invoices ─┤  billing agent: one charge per line · matched to a tool, or left unmatched
 admin panels ────┘                 seats paid / used (30 days) · monthly cost
                                    ▼
        tools: owner · billing · seats · cost · renewal · notice · overlap group
          │ charge with no tool               ⇒ nobody recognises it
          │ notice closes ≤ 14 days, no decision ⇒ decide now
          │ usage cost > budget               ⇒ over budget
          │ ≥ 25% seats idle and ≥ $100/month ⇒ idle seats
          │ same job as a costlier live tool  ⇒ overlap
          ▼
   renewal decision: renew · downsize · switch · cancel (saving a year, act by) ── a person approves and acts
```

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-tool-stack" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `tools`, `charges`, `decisions`, `reviews`. If two desks
are installed, ask which one before writing.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `tools` | One paid tool or API | People own the name, category, plan, owner, renewal terms, overlap group and status; the billing agent keeps cost and seats current |
| `charges` | One charge on a company card or invoice | The billing agent |
| `decisions` | What to do with one tool before it renews | The agent proposes; the owner decides and acts |
| `reviews` | The monthly stack review | An agent, at the start of each month |

### tools

- `name`, `category` (`ai`, `ai-api`, `dev`, `design`, `sales`, `marketing`, `productivity`,
  `security`), `plan`, `owner` (the person who decides about it).
- `billing` — `monthly`, `annual`, `usage`. `monthly-cost` — dollars a month (an annual charge
  divided by 12; for usage billing, last month's invoice). `monthly-budget` — for usage-billed
  tools only.
- `seats-paid`, `seats-active` — seats bought and seats used at least once in the last 30 days,
  from the tool's admin panel. Empty for usage-billed tools.
- `renewal-date`, `auto-renew` (`yes`/`no`), `notice-days` — how many days before renewal a
  cancellation must be given (0 when it can be cancelled up to the day).
- `overlap-group` — a short name shared by tools that do the same job ("AI chat", "Docs").
- `status` — `trial`, `active`, `cancelling`, `cancelled`. Trial and active tools are **live**.
- `summary` — one or two sentences: why it is here and how it is used.

### charges

`title` (the line as it appears on the statement), `tool` (empty until someone recognises it),
`charged-on`, `amount`, `covers` (`month` or `year`), `card`, `written-by`, `writer`, `notes`,
`source-url`.

### decisions

`title`, `tool`, `action` (`renew`, `downsize`, `switch`, `cancel`), `status` (`proposed`,
`approved`, `done`, `rejected`), `saving-per-year`, `act-by` (the last day to give notice),
`owner`, `proposed-by`, `reason` (with the numbers).

### reviews

`title` ("November 2026"), `status` (`draft` / `final`), `period-start`, `period-end`,
`headline`, `monthly-spend`, `idle-cost`, `savings-proposed`, `written-by`, `body`.

## The rules — once, everywhere

```txt
live             = status active or trial
idle seats       = seats-paid − seats-active (never below 0)
idle cost        = monthly-cost ÷ seats-paid × idle seats
idle             = live, idle seats ≥ 25% of seats paid, and idle cost ≥ $100 a month
over budget      = live, billing usage, and monthly-cost > monthly-budget
notice by        = renewal-date − notice-days        (only when auto-renew is yes)
notice closing   = live, notice by is today or within 14 days, and no approved or done decision
unknown charge   = a charge with no tool, from the last 60 days
overlap          = live tools sharing an overlap group; the cheaper ones are questioned
monthly spend    = sum of monthly-cost over live tools
savings proposed = sum of saving-per-year over proposed and approved decisions
```

The thresholds live in `config.js` (`noticeWindowDays`, `idleShare`, `idleMinCost`,
`unknownChargeDays`) and the app computes the same rules (`model.js`).

## Workflows

### Sync billing and seats (monthly, billing agent)

1. Read the company cards and vendor invoices since the last sync. Write one `charges` row per
   line, with the amount, date, card and whether it covers a month or a year.
2. Match each charge to its tool by merchant. If nothing matches, leave `tool` empty and say what
   the merchant name suggests — never guess.
3. Update each tool's `monthly-cost` from its latest charge, and `seats-paid` and `seats-active`
   from its admin panel. If you cannot reach a panel, leave the seats and say so.
4. For every live tool whose notice date is within 30 days and has no decision, propose one.

### Answer "where are we wasting money?"

Read only. Monthly spend, idle seats and their cost, unrecognised charges, notices closing with no
decision, APIs over budget, overlaps, and the savings already proposed — each with its owner.

### Propose a renewal decision

For one tool: cost a month and a year, seats paid and used, idle cost, overlapping tools, the
renewal and notice dates. Propose renew, downsize, switch or cancel with the saving a year and the
act-by date; the owner decides.

### Write the monthly stack review

From the records only: headline, spend and its change, idle seats, notices closing, APIs over
budget, unrecognised charges, overlaps, and the savings proposed and approved. Write it with
`status: draft`; a person changes it to `final`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- People buy, cancel, downsize and renew every tool and hold every card. An agent never cancels or
  changes a subscription, never removes a user's seat, never buys anything, never changes a budget
  and never approves its own decision — it reads charges and seats, and proposes.
- Never write a card number beyond its last four digits, and never store a login or API key.
- Seats are counted, not named: never write which person is not using a seat.
- Never edit a past charge to change history; write a new one that corrects it.
- The app reads only. It sends nothing outside Busabase.
