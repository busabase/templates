---
name: busa-seo-evolve
description: Self-improving SEO agent on Busabase — the agent imports search data, writes a weekly report, keeps a deduplicated issue queue, does the approved work, checks whether it worked, and distils the human's feedback and the results into an Experience table it re-reads before the next round. Use when the user invokes $busa-seo-evolve or /busa-seo-evolve, asks to run the weekly SEO review （SEO 周报/复盘）, import Search Console data, decide on keywords （关键词取舍）, work the SEO issue queue, check whether a past SEO change worked, or review what the SEO agent has learned.
metadata:
  category: growth
  tags:
    - risk:gated-write
    - surface:busabase
  busabase:
    template: true
    folderSlug: busa-seo-evolve
    resources:
      - goals
      - keywords
      - snapshots
      - reports
      - issues
      - experience
    risk: gated-write
---

# Self-Improving SEO Agent

## Overview

Self-Improving SEO Agent is a weekly SEO loop that keeps its memory in Busabase. Most
SEO agents can draft an article; few remember what they recommended last
month, whether it worked, or what the owner said about it. This folder is
that memory. It is a simplified version of the SEO workspace the Busabase
team runs its own sites on.

The loop is **Observe · Report · Decide · Act · Verify · Learn**（看 · 报 ·
定 · 做 · 验 · 学）:

1. **Observe.** Import the week's search data into Search Snapshots. Reports
   are written from snapshots and nothing else.
2. **Report.** Write the weekly report: what the numbers say, what last
   round's shipped work did, and what to do next. New problems become Issues;
   a problem that is already open gets its occurrence count raised instead of
   a duplicate row.
3. **Decide.** The human decides in chat. Their words go into the report's
   Human feedback field verbatim, and their calls go onto the Issues and
   Keywords they touch.
4. **Act.** The agent does approved work only, shows the change before it
   goes live, and records the output URL.
5. **Verify.** Once comparable data exists, each shipped issue is marked
   `worked` or `no-effect` with the numbers that say so. Shipping is not the
   same as working.
6. **Learn.** Human feedback and verified results become candidate rows in
   Experience. The human adopts the ones that hold; the agent reads adopted
   lessons before every report and every draft. Lessons that keep proving out
   are promoted into the Editorial Standards doc or this skill.

The agent does not get smarter on its own. The owner's judgement and the
evidence of what worked get written down, one week at a time, and are read
again on the next round. That is what "self-improving" means here.

## Mandatory Dependencies

1. Read and follow `$busabase` for connection, target Space, node discovery,
   ChangeRequests, review, and merge behavior.
2. Search data comes from outside: a Search Console export, its API, or
   numbers the user pastes. This template ships no connector and stores no
   credentials. If the user has a connector or script of their own, use it to
   fetch, then write the result here.
3. Publishing goes through whatever the user publishes with (a CMS, a repo,
   a site builder). This template records what was shipped; it never
   publishes by itself.

If a dependency is missing, say which one and stop before the step that
needs it. Do not invent a second place to keep this data.

## Data Model

Installed names are plain English. The Bases, in the order the loop uses them:

- `goals` (Goals): the outcomes this work is for — objective, how it is
  measured, baseline, target, review date, status (`active`, `achieved`,
  `paused`, `dropped`). Every report and issue should trace to one.
- `keywords` (Keywords): one row per search the team has an opinion about.
  `decision` is `proposed` (agent suggestion), `targeting`, `won`, `parked`
  or `dropped`; `decision-note` holds why, in the human's words where they
  gave them. Only a human moves a keyword out of `proposed` or changes a
  decision. `target-url` is the one page meant to win it: improve that page
  instead of writing a competing one.
- `snapshots` (Search Snapshots): one row per import — source, period,
  `data-through`, totals (clicks, impressions, CTR as a fraction, average
  position), top queries and pages. Record what the source says; leave a
  field empty rather than estimate it.
- `reports` (Weekly Reports): one row per weekly cycle, linked to its
  snapshot — `summary`, `effect-review` (what shipped issues did),
  `recommendations`, `human-feedback` (verbatim), `status` (`draft` →
  `sent` → `decided`).
- `issues` (Issues): the work queue. `issue-key` is the dedupe key,
  `<type>:<url or query>` (for example `low-ctr:/pricing`). Status runs
  `open` → `approved` → `shipped` → `worked` | `no-effect`, or `dropped`
  with the reason in `result`. `first-seen`, `last-seen` and
  `occurrence-count` record how long a problem has been around.
- `experience` (Experience): one row per lesson — type (`editorial`,
  `prioritization`, `technical`, `forbidden`), its source report or issue,
  the human's exact words, where it applies, its limits, and status
  `candidate` → `adopted` → `promoted` → `retired`. Retire, never delete.
- `editorial-standards` (Editorial Standards, Doc): the human's standards —
  audience, topics, quality bar, red lines. Where an Experience row conflicts
  with it, the Doc wins and the conflict is raised in the next report.

Views ship with the Bases (each opens on All): Keywords → Targeting and Proposed, Weekly Reports
→ Awaiting decision, Issues → Open, Approved and Waiting for result,
Experience → Candidates and Adopted.

`busa-seo-evolve-app` (Self-Improving SEO Agent, AirApp) is the weekly
console: what waits for the human's decision (reports sent, open issues with
the most-repeated first, proposed keywords, candidate lessons), what is
approved, what is shipped and waiting for a result, the `worked` /
`no-effect` verdicts, the adopted lessons, the latest snapshot against the
previous one, and the active goals. It only reads. When the user asks "what
needs my decision", answering from the console's sections or from the same
filters on the Bases is equivalent; send them to the console when they want
to see it rather than read it. Its config is generated from `content/` by
`scripts/sync-app-config.mjs`; after changing a Base, regenerate it.

The sample rows describe a fictional note-taking app on
`northwind.example`. Tell the user they are samples, and offer to clear them
before the first real run.

## Weekly Cycle

Before starting, read the Editorial Standards doc and every `adopted`
Experience row.

1. **Observe.** Get this week's data (export, API, or the user) and write one
   Search Snapshots row for the period. If no new data is available, say so
   and stop; do not write a report from last week's numbers.
2. **Verify.** For each `shipped` issue whose `shipped-at` is at least two
   full weeks before the latest `data-through`, compare the target page or
   query over equal-length periods before and after. Write the numbers into
   `result` and set `worked` or `no-effect`. Too early → leave it `shipped`
   and say when to check again.
3. **Report.** Create the Weekly Reports row, linked to the snapshot:
   - `summary`: totals and the biggest movers, each number countable from
     the snapshot;
   - `effect-review`: the verdicts from step 2;
   - `recommendations`: a short, ranked list, each tied to a goal.
   For each recommendation, look up its `issue-key`. If an `open` or
   `approved` issue has it, raise `occurrence-count` and set `last-seen`;
   otherwise create a new `open` issue with the evidence. Propose new
   keywords as `proposed`, never as `targeting`.
4. **Bring it to the human** in chat: the summary, the recommendations, and
   anything that has occurred three or more times. Set the report to `sent`.
5. **Record the decision.** Copy the human's words into `human-feedback`,
   move each issue to `approved` or `dropped` (reason in `result`), apply
   keyword decisions, and set the report to `decided`.
6. **Act** on `approved` issues, following adopted Experience. Show every
   change (draft, new title, links) to the human before it goes live. After
   it is live, set `output-url`, `shipped-at` and `shipped`.
7. **Learn.** Add a candidate Experience row for each new pattern in this
   week's feedback and verdicts, linked to its source, with the human's
   words quoted. Skip patterns an adopted row already covers. At the end of
   the cycle, walk the human through the candidates; record adopt, keep or
   retire.

Promoting a lesson that keeps holding: propose the change to the Editorial
Standards doc or to this skill as a ChangeRequest, quote the Experience row
it comes from, and set the row to `promoted`.

## Boundaries

- Never publish, edit the live site, or submit anything to a search engine
  without the human's go-ahead on that specific change.
- Never invent or estimate a metric. Every number reported must be
  countable from Search Snapshots or Issues.
- Never change a keyword decision or approve an issue on the human's behalf.
- Never delete issues or lessons: drop or retire them, with the reason.
- Never merge your own ChangeRequests unless the user asks; follow
  `$busabase` on review.
- Store no credentials, tokens or exports containing personal data in these
  Bases.

## Done Means

A weekly cycle is finished when:

- the snapshot for the period exists and the report links to it;
- every `shipped` issue old enough to judge has a verdict and numbers;
- no two open issues share an `issue-key`;
- the human's decision is recorded verbatim and applied;
- new lessons were added as candidates, or the report says why there were
  none.
