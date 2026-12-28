---
name: busa-quotes
description: Quote and discount-approval desk for a company that sells to other companies — a price list with each product's list price, current cost and floor price; every quote with its customer, salesperson, version, total, discount, margin, whose approval it needs, who gave it and how it ended; every line with quantity, quoted price, and the list price and cost on that day; and a weekly quoting review. Use when the user asks to draft or price a quote, how much discount or margin is on it, whether a price is below the floor, who has to approve it, what is waiting for approval, what the same customer paid last time, which quotes went out without approval, which quotes a cost change touches, which are out of date, why quotes were lost, or wants an approval recorded or the weekly quoting review written. 中文触发：报价、报价单、给客户报个价、折扣审批、批价、能不能打这个折、毛利率多少、低于底价、上次给他什么价、哪些报价等审批、没批就发了、成本涨了影响哪些报价、报价过期、为什么丢单、写报价周报。
metadata:
  category: sales
  tags:
    - surface:busabase
    - workflow:quote-approval
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-quotes
    resources:
      - products
      - quotes
      - lines
      - reviews
    risk: gated-write
---

# Quote Approvals · 报价审批

A discount is easy to give and its cost shows up months later. This desk works out what every quote
really leaves before it goes to the customer: how far under list, what margin, which lines are below
the floor price, and what the same customer paid last time. The agent drafts and does the
arithmetic. People approve prices and send quotes.

```txt
 what the customer wants ──► agent prices each line: price list · last price they paid
                                     │
 discount · margin · lines below floor ──► whose approval: salesperson · sales head · owner
        ▼ past the salesperson's limits ⇒ waits, with the salesperson's reason beside it
        ▼ approved ⇒ the salesperson sends it
        ▼ a cost goes up, or the date passes, before the answer ⇒ back on the list
 Monday: one page — open, margin, waiting, sent without approval, won, lost and why
```

Answer in the language the person uses. Plain numbers; no adjectives.

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-quotes" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `products`, `quotes`, `lines`, `reviews`. If two desks are
installed, ask which one before writing. The rows a fresh install opens on are sample rows about a
fictional home-goods company, in Chinese; offer to archive them before entering real quotes.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `products` 价目表 | One product | People set list price and floor price; the agent records a new cost somebody gives it |
| `quotes` 报价单 | One quote to one customer | The agent drafts and keeps the sums; people decide, send and say how it ended |
| `lines` 报价明细 | One product on one quote | The agent, with the quote |
| `reviews` 报价周报 | One page for one Monday | The agent drafts; a person finalises |

- **products** — `name`, `sku`, `list-price`, `unit-cost` (now), `floor-price`, `previous-cost`,
  `cost-changed-on`, `status` (`selling`, `stopped`), `note`.
- **quotes** — `title` (`Customer · what for`), `customer` (spelled the same on every quote; the last
  price depends on it), `salesperson`, `version`, `status` (`draft`, `waiting`, `approved`, `sent`,
  `won`, `lost`), `quoted-on`, `valid-until`, `total`, `cost`, `discount` and `margin` (both in %, one
  decimal), `below-floor` (number of lines), `approver` (`salesperson`, `sales-head`, `owner`),
  `reason-asked`, `decided-by`, `decided-on`, `decision`, `closed-on`, `outcome`.
- **lines** — `title`, `quote`, `product`, `qty`, `price`, `list-price` and `unit-cost` (copied from
  the price list on the day and not changed afterwards), `quoted-on`.
- **reviews** — `title`, `status` (`draft`, `final`), `day`, `open-total`, `margin`, `waiting`, `won`
  and `lost` (last week), `written-by`, `body`.

Money is in the currency set in the app's `config.js` (`currency`, yuan by default), without tax.

## The rules — once, everywhere

```txt
total       = sum of qty × price            cost = sum of qty × unit-cost on the line
discount    = 1 − total ÷ sum of qty × list-price on the line
margin      = 1 − cost ÷ total
below floor = price < the product's floor-price now; at the floor is allowed
approval    = salesperson: discount ≤ 10%, margin ≥ 30% and no line below floor
              sales head:  otherwise, discount ≤ 20% and margin ≥ 22%
              owner:       anything past either of those
last price  = what the same customer paid for the same product on its latest won quote before this one
open        = draft, waiting, approved or sent
cost went up     = open, and a product on it costs more now than on the line
out of date      = open, and valid-until has passed; the last day itself still counts
without approval = approved, sent or won, needed the sales head or owner, and decided-by is empty
```

The limits live in `config.js` (`approval`) and the app computes the same rules (`model.js`). The
board lists quotes sent without approval, then waiting, then cost gone up, then out of date, each by
money; a quote appears once.

## Workflows

### Draft a quote

1. Ask for the customer, products and quantities if they are missing. A product that is not on the
   price list, or has no cost, stops the quote: ask for it rather than estimate.
2. Look up the last price this customer paid for each product. Start from the list price or the last
   price; if the person names a price, use it and show what it does to the margin.
3. Write the quote as `draft` with its lines, then `total`, `cost`, `discount`, `margin`,
   `below-floor` and `approver`.
4. Say in two or three lines: total, margin, whose approval it needs and why.

### Ask for approval

Recompute from the lines first. Put the salesperson's own reason in `reason-asked`; if there is none,
ask. Then set `waiting`. Never soften the numbers and never split a quote in two to stay under a
limit. If the salesperson may decide alone, no approval is needed.

### Record a decision

Record it only when the person whose approval is needed, or somebody passing on their decision by
name, says so: `decided-by`, `decided-on`, `decision` in their words, then `approved`, or back to
`draft` with what has to change. A sales head cannot approve what needs the owner.

### A price changes after sending

Raise `version` by one, set the quote back to `draft`, clear `decided-by`, `decided-on` and
`decision`, change the lines and recompute. The old approval does not cover a new price.

### A cost goes up

Move the old cost to `previous-cost`, set `cost-changed-on` and `unit-cost`. List every open quote
priced on the old cost with its margin before and after. Leave the lines as they are; people decide
whether to price again.

### The Monday round 周一的流程

Recompute open quotes; list the ones without approval, with a cost gone up and out of date; write the
Monday page in under 250 words: open and margin, waiting for whom and why, sent without approval, to
price again, won and lost last week and what the customer said.

## Not this desk

- Bids answered with a full tender document, qualifications and a bond: that is `busa-tenders`.
- Collecting the money after the sale: that is `busa-receivables`.
- Contacts, visits and the sales pipeline: that is `busa-crm`.
- Whose hands any piece of work is stuck in, across departments: that is `busa-handoffs`.
- Product facts, certificates, stock and marketplace prices: that is `busa-product-hub`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits. A merged change request is not a price approval;
  `decided-by` is.
- The agent never approves a discount, never sends a quote and never tells a customer a price.
- It never changes a list price or a floor price, and never edits a line after its quote was sent.
- It never shows cost, margin or floor price in anything meant for the customer.
- It never tells one customer, or drafts for one customer, what another customer pays.
- The app reads only. It sends nothing outside Busabase.
