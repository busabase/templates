---
name: busa-wiki
description: Team wiki of SOPs, policies, how-tos, references and onboarding guides that agents keep honest — every page with its space (company, engineering, sales, support, people, finance, operations), kind, owner, status (draft, published, archived), review period, last review and reviewer, a one-line summary and the page in Markdown; every question an answer agent took, the page it answered from and whether it answered, partly answered or could not; update requests when a page looks wrong, out of date or missing, with the evidence and a drafted change; and a weekly wiki review. Use when the user asks a question the team's docs should answer, which pages are wrong or stale or have no owner, what people ask that no page answers, what a new hire should read, wants a page checked against recent announcements, wants to raise an update request or a missing-page request, record a page review, sweep team channels for changes, or write or compare the weekly wiki review.
metadata:
  category: operations
  tags:
    - surface:busabase
    - workflow:knowledge-base
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-wiki
    resources:
      - pages
      - questions
      - requests
      - reviews
    risk: gated-write
---

# Team Wiki

The pages a team runs on — SOPs, policies, how-tos, references, onboarding — each with an owner
and a review date. An answer agent answers questions only from published pages and records every
question with how well it was answered. A wiki agent reads team announcements; when something
contradicts a page, or the same question keeps coming back with no page, it raises an update
request with the evidence and a drafted change. Only the page's owner edits the page. The board
shows what cannot be trusted right now.

```txt
 people ask ─► answer agent ─► answers from published pages only ─► question: answered / partly / not
                                        │ not answered twice           ⇒ missing-page request
 team channels ─► wiki agent ───────────┤ announcement contradicts page ⇒ "wrong" or "out of date" request
                                        ▼                                   (evidence + drafted change)
     page owner applies or declines the change · records the review
     board: wrong pages · no owner · review overdue · requests waiting > 7 days · answer rate
```

## Find this wiki — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-wiki" && n.metadata?.resourceKey === "app-root")) {
    console.log(`wiki ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `pages`, `questions`, `requests`, `reviews`. If two
wikis are installed, ask which one before writing.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `pages` | One page the team relies on | Its owner writes and changes it; the owner records each review |
| `questions` | One question someone asked the answer agent | The answer agent |
| `requests` | One page that looks wrong, out of date or missing | The wiki agent, the answer agent or a person; the page owner applies or declines it |
| `reviews` | The weekly wiki review | An agent, every Monday |

### pages

- `title`, `space` (`company`, `engineering`, `sales`, `support`, `people`, `finance`,
  `operations` — rename the choices to your own teams), `kind` (`sop`, `policy`, `how-to`,
  `reference`, `onboarding`), `owner` (the person answerable for it being true).
- `status` — `draft`, `published`, `archived`. Only published pages are used to answer.
- `review-every-days` — usually 90 for SOPs and how-tos, 180 for policies, 365 for references.
  `last-reviewed`, `reviewed-by`, `last-edited`.
- `summary` — one line. `body` — the page in Markdown.

### questions

`title` (the question as asked), `page` (the page it was answered from; empty when none),
`outcome` (`answered`, `partly`, `unanswered`), `asked-on`, `team`, `channel`, `written-by`,
`notes` (what was answered, or what was missing).

### requests

`title`, `page` (empty for a missing page), `kind` (`wrong`, `outdated`, `missing`), `status`
(`open`, `drafted`, `applied`, `declined`), `raised-on`, `raised-by`, `evidence` (what was said,
where and when), `proposed-change` (the drafted change in Markdown).

`wrong` means people are being told something false today. `outdated` means the page describes how
things used to be. `missing` means a question keeps coming back with no page.

### reviews

`title`, `status` (`draft` / `final`), `period-start`, `period-end`, `headline`,
`published-count`, `stale-count`, `answer-rate`, `open-request-count`, `written-by`, `body`.

## The rules — once, everywhere

```txt
review due     = last-reviewed + review-every-days   (180 days when none is set)
stale          = published and past its review date, or never reviewed
no owner       = published with no owner
open request   = status open or drafted
waiting        = an open request raised more than 7 days ago
questions      = asked in the last 30 days, today included
answer rate    = answered ÷ all questions in the window     (partly answered is not answered)
```

The windows live in `config.js` (`defaultReviewDays`, `requestWaitDays`, `questionWindowDays`)
and the app computes the same rules (`model.js`). The board lists, most serious first: requests
saying a page is wrong, published pages with no owner, stale pages (most asked first), requests
waiting, then a review in draft.

## Workflows

### Answer a question

1. Search published pages only. Answer in a few sentences and name the page.
2. Record one `questions` row: the page, the outcome, today, the asker's team and channel.
3. If no page answers it, say so plainly and record it as `unanswered` — never answer from memory
   or from a draft. If the same question was not answered before, raise a `missing` request.
4. If the page you used contradicts something you know was announced, answer from the page, say
   that it may be out of date, and raise a request.

### Sweep team channels (daily, wiki agent)

Read today's announcements. For each one that contradicts a published page, raise a `wrong` or
`outdated` request with the evidence (who said what, where, when) and a drafted change. Never edit
a page yourself.

### Answer "which pages can we not trust?"

Read only. Requests saying a page is wrong, pages with no owner, stale pages most asked first,
requests waiting more than 7 days, and the answer rate with the topics nobody could answer. Each
with its owner.

### Record a review

When the owner says they reviewed a page, set `last-reviewed` and `reviewed-by`. If they applied
a request's change, set that request to `applied`.

### Write the weekly wiki review

From the records only: headline, pages reported wrong, pages without an owner, stale pages, the
answer rate and unanswered topics, waiting requests, and what changed since last week. Write it
with `status: draft`; a person changes it to `final`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- Page owners write, change, publish and archive every page. An agent never edits a page's `body`,
  never publishes or archives a page, never assigns an owner and never applies its own request —
  it answers, records and drafts.
- Answer only from published pages. Never invent a policy, a number or a contact.
- Questions are recorded by team, not by person; never write who asked.
- Never edit a past question or request to change history; write a new one that corrects it.
- The app reads only. It sends nothing outside Busabase.
