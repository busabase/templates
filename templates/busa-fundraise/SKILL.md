---
name: busa-fundraise
description: Fundraising desk for a startup raising a round, kept current by agents — every fund, corporate investor and angel in the pipeline with partner, the founder who owns the relationship, stage (target, intro, first meeting, partner meeting, diligence, term sheet, committed, passed), expected check, committed amount, last contact and the agreed next step with its date; a touchpoint for every investor email, meeting, call and document request; diligence requests with an owner and a promised date; and the monthly investor update drafted from the company's numbers. Use when the user asks where the round stands, how much is committed against the target, who to follow up with, which investors have gone quiet or which next steps are overdue, wants to log a meeting or email with an investor, brief before an investor meeting, track or answer a diligence request, sweep the founders' inbox and calendar for investor activity, or draft or compare the monthly investor update.
metadata:
  category: finance
  tags:
    - surface:busabase
    - workflow:fundraising
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-fundraise
    resources:
      - investors
      - touchpoints
      - requests
      - updates
    risk: gated-write
---

# Fundraise Desk

One place for one round. Agents read the founders' inbox, calendar and data room; every
investor email, meeting, call and document request becomes a touchpoint with what was said;
every investor's stage, last contact and next step stays current; anything slipping — a next
step past its date, an investor nobody has spoken to in two weeks, a diligence request we
promised and have not sent — comes up before the investor notices. Once a month an agent drafts
the update to existing investors from the company's numbers. Founders send everything.

```txt
 founders' inbox ──┐
 calendar + notes ─┤  each agent writes a touchpoint (what was said · its own name)
 data room ────────┘                    │
                                        ▼
        investor: stage · last contact · next step + date · open requests
                                        │ next step past its date  ⇒ follow up today
                                        │ active, no contact 14 days ⇒ gone quiet
                                        │ request past promised date ⇒ late
                                        ▼
     monthly investor update (draft): numbers, the round's progress, asks ── a founder sends it
```

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-fundraise" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `investors`, `touchpoints`, `requests`, `updates`. If two
desks are installed (two rounds), ask which one before writing.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `investors` | One fund, corporate investor or angel in this round's pipeline | Founders own the name, partner, owner, role, expected check and committed amount; agents keep stage, last contact, next step and open requests current from the touchpoints |
| `touchpoints` | One email, meeting, call, document request or note with one investor | The agent that reads that source, or a founder |
| `requests` | One document or answer an investor asked for | An agent logs it from the touchpoint; a founder or the finance lead owns it |
| `updates` | The monthly update to existing investors | An agent drafts it; a founder approves and sends it |

### investors

- `name`, `type` (`vc`, `cvc`, `angel`), `holder` (`existing` for investors already on the cap
  table, `new` otherwise), `partner` (the person on their side), `owner` (the founder who owns the
  relationship), `role` (`lead` if they could lead this round, `follow` otherwise), `intro-from`.
- `stage` — one of, in order: `target` (on the list, not yet contacted), `intro`, `first-meeting`,
  `partner-meeting`, `diligence`, `term-sheet`, `committed`. `passed` can follow any stage.
  `intro` through `term-sheet` are **active**: a live conversation that needs a next step.
- `check-size` — the check we expect them to write, in dollars. `committed-amount` — what they
  committed, in dollars; set only when `stage` is `committed`.
- `last-contact` — the date of the latest touchpoint that is not a note.
- `next-step` and `next-step-due` — the one thing agreed to happen next and its date.
- `open-requests` — how many of their diligence requests are `open` or `in-progress`.
- `summary` — one or two sentences: where it stands and why.

### touchpoints

One row per contact: `title` ("Term sheet received: $8M at $48M pre"), `investor`, `kind`
(`meeting`, `call`, `email`, `request`, `note`), `occurred-on`, `moved-to` (the stage this
touchpoint moved the investor to; empty if it did not move), `written-by` (the agent's name and
tool, e.g. `Inbox agent · Claude Code`, or the founder's name), `writer` (`agent` or `person`),
`notes` (what was said, in one or two sentences, ending with the source) and `source-url` when
there is one.

A `note` is something a founder heard outside any email or meeting — a hint at dinner, news about
the fund. It does not count as contact and does not move the stage; read it before the next
meeting.

### requests

`title`, `investor`, `status` (`open`, `in-progress`, `sent`, `dropped`), `owner` (the person on
our side who prepares it), `asked-on`, `due-date` (the date we promised), `logged-by`, `detail`
(what they asked for, exactly) and `plan` (where the answer comes from — which system, which
document — so every number can be traced).

### updates

`title` ("November 2026 update"), `status` (`draft`, `approved`, `sent`), `period-start`,
`period-end`, `headline`, `mrr`, `mrr-growth-pct`, `net-burn`, `cash`, `runway-months`,
`round-target`, `committed-total`, `late-stage-total`, `written-by`, and `body` in Markdown.
The round target lives here, in the latest update, so it is written down and dated.

## The rules — once, everywhere

```txt
stage           = the `moved-to` of the investor's latest touchpoint that has one
last-contact    = the date of the investor's latest touchpoint that is not a note
open-requests   = its requests with status open or in-progress

active          = stage is intro, first-meeting, partner-meeting, diligence or term-sheet
overdue         = active and next-step-due is before today
gone quiet      = active and no contact for more than 14 days (or never)
late request    = open or in-progress and due-date is before today

committed       = sum of committed-amount over investors at committed
late stage      = sum of check-size over investors at diligence or term-sheet
runway-months   = cash ÷ net-burn, rounded down
```

The app computes the same rules (`model.js`) and shows them on the board, so a stage, a date or a
total that disagrees with the touchpoints is visible at once. Committed means committed: a check
someone might write is never added to it.

## Workflows

### Sweep the inbox, calendar and data room (daily)

1. Read only what is new since the last sweep: investor emails in the founders' inbox, meetings and
   calls on the calendar with their notes, requests and views in the data room.
2. For each one, write one `touchpoints` row with what was said, `writer: agent` and your name. If
   the stage moved, set `moved-to`.
3. Update the investor: `last-contact`, `stage` if it moved, the agreed `next-step` and
   `next-step-due` if one was agreed, `summary`.
4. For each document or answer asked for, add a `requests` row with an owner and the date we
   promised; update `open-requests`.
5. End with the next steps due in the next two days and the investors gone quiet. If you could not
   read a source, say so — never mark an investor contacted on a guess.

### Answer "where does the round stand?"

Read only. Committed against the target, the late-stage amount and how many conversations are
active; then every investor at diligence or term sheet with the next step and date; then every
overdue next step and every investor gone quiet. One screen, numbers first.

### Who should I follow up with today?

Read only. Overdue next steps (most overdue first), then quiet investors (longest first), then
late requests, each with one sentence on what to say. Do not draft anything to send unless asked.

### Brief before an investor meeting

Read only. Partner, stage, check, who introduced us, the last five touchpoints, open requests,
any notes, the agreed next step, and three questions they are likely to ask with the numbers to
answer them.

### Prepare a diligence answer

Gather the answer from the company's own records, write in `plan` where each number comes from,
set the request to `in-progress`, and hand the draft to the owner. A person sends it and sets
`sent`.

### Draft the monthly investor update

From the records only: headline, MRR and growth, net burn, cash and runway, the round's progress
against the target, three highlights, one lowlight and up to three asks of existing investors.
Write it with `status: draft`. A founder approves it and sends it, then sets `sent`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- Founders own every message to an investor, every term, every signature and every number shared.
  An agent never sends an email or a document to an investor, never accepts, signs or negotiates a
  term sheet, never grants data-room access and never changes `committed-amount` on its own
  reading of a conversation — it drafts, a founder acts.
- Keep investors' personal details out: write what was said about the round, never a partner's
  private circumstances.
- Never edit a past touchpoint to change history; write a new one that corrects it.
- The app reads only. It sends nothing outside Busabase.
