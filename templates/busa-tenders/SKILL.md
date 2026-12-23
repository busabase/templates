---
name: busa-tenders
description: Tender desk for a company that wins work by public or invited tender — every tender with its buyer, kind (open, invited, competitive negotiation, request for quotation, single source), budget, our price, bid deadline, opening date, bid bond and when it was paid and returned, stage (found, deciding, preparing, submitted, won, lost, dropped), owner, the winner and winning price, and what a lost bid was lost on; every qualification a tender asks for and whether the company holds it and until when; the parts of each bid with their writer, due date and progress; and a weekly tender review. Use when the user asks which bids are due, what a bid still lacks, whether a certificate is valid for a tender, whether to bid, which bid bonds have not come back, the win rate, why bids are lost, or wants a tender notice entered, a bid split into parts, a result recorded, or the weekly review written. 中文触发：招投标、投标管理、哪些标快截止了、标书还缺什么、资质够不够、证书过期没有、这个标投不投、保证金退了没有、中标率、为什么没中、录一下招标公告、记一下开标结果、写投标周报。
metadata:
  category: sales
  tags:
    - surface:busabase
    - workflow:tenders
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-tenders
    resources:
      - tenders
      - requirements
      - sections
      - reviews
    risk: gated-write
---

# Tender Desk · 招投标管理

A company that sells to hotels, schools, hospitals and government wins most of that work by tender.
A tender is lost before it is opened when a certificate runs out a week before the opening, the
price schedule is still being written on the last night, or nobody noticed that the notice asked
for a qualification the company does not hold. And after it is opened, the bid bond sits with the
buyer until somebody asks for it back. This desk keeps all of that in one place.

```txt
 notice ──► tender: buyer · budget · deadline · opening · bond
             ├─ requirements: what it asks for · do we hold it · valid until
             ├─ sections: commercial · technical · price · files — writer · due · progress
             └─ result: won / lost · winner · winning price · lost on · bond back
 weekly ──► what is due · what is missing · results · bonds to chase
```

Answer in the language the person uses. Facts first: dates, money, what is missing.

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-tenders" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `tenders`, `requirements`, `sections`, `reviews`. If two
desks are installed, ask which one before writing. The rows a fresh install opens on are sample
rows about a fictional home-goods company, in Chinese; offer to archive them before entering real
tenders.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `tenders` 投标项目 | One tender | The agent from the notice; people decide to bid and set the price |
| `requirements` 资质与条件 | One qualification a tender asks for | The agent from the notice and the company's records |
| `sections` 标书分工 | One part of a bid somebody writes | The agent proposes; people own each part |
| `reviews` 投标周报 | One page a week | The agent drafts; a person finalises |

- **tenders** — `title`, `buyer`, `kind` (`open`, `invited`, `negotiation`, `inquiry`, `single`),
  `stage` (`found`, `deciding`, `preparing`, `submitted`, `won`, `lost`, `dropped`), `owner`,
  `budget`, `our-price`, `deadline` (bids due), `opening-on`, `bond`, `bond-paid-on`,
  `bond-back-on`, `winner`, `winning-price`, `lost-reason` (`price`, `technical`, `past-projects`,
  `delivery`, `documents`, `other`), `go-reason` (why bid, or why not), `note`.
- **requirements** — `requirement`, `tender`, `kind` (`licence`, `certificate`, `past-project`,
  `financial`, `staff`), `have` (`yes`, `partly`, `no`), `expires-on`, `who`, `note`.
- **sections** — `section`, `tender`, `status` (`not-started`, `drafting`, `review`, `done`),
  `owner` (the writer), `due-on`, `note`.
- **reviews** — `title`, `status` (`draft`, `final`), `week-end`, `in-hand`, `bonds-out`,
  `written-by`, `body`.

Money is in the currency set in the app's `config.js` (`currency`, yuan by default).

## The rules — once, everywhere

```txt
in hand          = stage found, deciding, preparing or submitted
days left        = deadline − today
requirement fails = have is not yes, or expires-on is before opening-on (the deadline if no opening)
at risk          = found, deciding or preparing; due within 7 days; and a section is not done,
                   a requirement fails, or the bid has no sections yet
late section     = not done and due-on is before today
bond out         = bond paid and not back
chase the bond   = lost or dropped, bond out, more than 30 days after the opening
win rate         = won ÷ (won + lost), results opened in the last 12 months, by count and by our price
```

The limits live in `config.js` (`riskDays`, `bondChaseDays`, `winRateDays`) and the app computes
the same rules (`model.js`). Days are calendar days. "In review" is not done.

## Workflows

### A new notice

1. Read the notice and enter the tender exactly as it says: buyer, kind, budget, deadline, opening,
   bond. Stage `found`.
2. Enter every qualification it asks for as a requirement. For each, say whether the company holds
   it, from the company's own records, and until when.
3. Ask who owns it. Do not decide whether to bid.

### Bid or not

Put the facts side by side in a few lines: requirements not met and how long each takes to fix;
days left against the parts to write; the budget against our past prices for similar work; what
similar tenders were lost on. The owner decides and writes the reason in `go-reason`.

### Writing the bid

Split the bid into its parts (commercial, technical, price schedule, qualification files, and
anything the notice adds). Propose a writer and a due date that leaves two working days for review
before the deadline; assign nobody without asking. Each morning, list the parts not done for bids
due within 14 days.

### After the opening

Record the result from the published announcement: won or lost, the winner, the winning price, and
in one sentence what it was lost on. Then follow the bond until `bond-back-on` is filled.

### Weekly review

One page: bids due in the next 14 days and what each lacks; results this week and what they were
lost on; bonds out and those past the chase line; the last 12 months' win rate.

## Not this desk

- Finding customers and following them: that is `busa-crm` or `busa-sales-outreach`. A tender here
  starts from a published notice or an invitation.
- The contract once a tender is won, and its obligations: that is `busa-clm`.
- Company licences and certificates in general: that is `busa-office-admin`. Here a requirement is
  what one tender asks for.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- An agent reads notices, checks requirements, splits the work, reminds and records. It never
  submits a bid, signs or stamps anything, sets or changes a price, or pays a bond.
- Never contact a competitor or another bidder, never share or ask for anyone's price, and never
  help with anything that looks like collusion between bidders (串标、围标) or with an evaluator.
- A requirement is met only by what the company really holds. Never prepare, alter or back-date a
  certificate, test report, past project or financial document. If a requirement is not met, say so.
- Never edit a recorded result to change history; add a note.
- The app reads only. It sends nothing outside Busabase.
