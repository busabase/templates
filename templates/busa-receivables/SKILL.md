---
name: busa-receivables
description: Accounts-receivable and collections desk for a company that sells on credit to other companies — each customer's payment terms, credit limit, what it owes, how much is past its terms and the oldest late days, and whether shipping to it has been stopped; every invoice with its amount, due date, what has been paid, the latest promise to pay and any dispute; every contact with a customer about money, with what they said, what they promised and whether they kept it, and reminders the agent drafts for a person to send; and a weekly collections review. Use when the user asks who owes the company money, how late, the aging, which customers broke a promise to pay, who is over the credit limit, whether to keep shipping to a customer, what a customer owes, or wants payments matched to invoices, a reminder drafted, a customer's promise logged, an invoice added, or the weekly collections review written. 中文触发：谁欠我们钱、应收账款、账龄、回款、催款、催收、逾期、客户答应哪天付、超额度、要不要停发货、坏账、写回款周报、对一下到账。
metadata:
  category: finance
  tags:
    - surface:busabase
    - workflow:receivables
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-receivables
    resources:
      - customers
      - invoices
      - chases
      - reviews
    risk: gated-write
---

# Receivables · 应收回款

Money customers owe is the company's money, and it gets later every week nobody asks for it. This
desk keeps one list: who owes what, how late, what they promised and whether they kept it. The agent
does the matching and the arithmetic and drafts the reminders. People talk to customers and make
every decision about credit.

```txt
 bank receipts ──► agent matches them to invoices ──► paid · status
                                                       │
 invoices still open ──► aged: not yet due · 1–30 · 31–60 · 61–90 · over 90 days
        ▼ late and no promise ⇒ a polite reminder, drafted for the salesperson to send
        ▼ the customer's answer and promise are logged; on the day after, kept or not
 Monday: one page — owed, late, collected, promises not kept, what someone has to decide
```

Answer in the language the person uses. Plain numbers; no adjectives about customers.

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-receivables" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `customers`, `invoices`, `chases`, `reviews`. If two desks
are installed, ask which one before writing. The rows a fresh install opens on are sample rows about
a fictional home-goods company, in Chinese; offer to archive them before entering real customers.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `customers` 客户 | One company that buys on credit | People set terms, limit, salesperson and shipping; the agent keeps owed, past terms and oldest late |
| `invoices` 应收单 | One bill a customer has to pay | Finance, or the agent from the order system; the agent keeps paid, status and the latest promise |
| `chases` 催收记录 | One contact about money, or one drafted reminder | The salesperson logs; the agent drafts and marks promises kept or not |
| `reviews` 回款周报 | One page for one Monday | The agent drafts; a person finalises |

- **customers** — `name`, `salesperson`, `terms-days`, `credit-limit`, `owed`, `overdue` (past
  terms), `oldest-days`, `credit-status` (`normal`, `watch`, `stop` — shipping stopped by people),
  `note`.
- **invoices** — `title`, `customer`, `amount`, `issued-on`, `due-on`, `paid`, `status` (`open`,
  `part-paid`, `paid`, `disputed`, `written-off`), `promised-on`, `promised-amount` (copied from the
  latest promise), `dispute`.
- **chases** — `title`, `customer`, `invoice`, `status` (`draft` written by the agent and not sent,
  `done`), `on`, `by`, `channel` (`phone`, `wechat`, `email`, `visit`, `letter`), `said`, `message`
  (the text of a draft or a letter), `promised-on`, `promised-amount`, `kept` (`kept`, `partly`,
  `broken`; empty until the day has passed), `next-step`.
- **reviews** — `title`, `status` (`draft`, `final`), `day`, `owed`, `overdue`, `over-90`,
  `collected` (last week), `written-by`, `body`.

Money is in the currency set in the app's `config.js` (`currency`, yuan by default).

## The rules — once, everywhere

```txt
still owed     = amount − paid; nothing once paid or written off; a disputed invoice is still owed
days late      = today − due-on, while money is still owed; due today is not late
aging          = not yet due · 1–30 · 31–60 · 61–90 · over 90 days late
promise broken = promised-on has passed and the invoice is still owed
customer       = owed, past terms and oldest late are the sums of its open invoices
over limit     = owed > credit-limit
decide on shipping = more than 60 days late or over the limit, and shipping not already stopped
possible bad debt  = more than 90 days late, or 2 promises not kept (paid part counts as not kept)
```

The thresholds live in `config.js` (`buckets`, `stopAfter`, `brokenPromises`) and the app computes
the same rules (`model.js`). The board lists possible bad debts, then broken promises, then shipping
to decide, then over the limit, then disputes, each by money; a customer appears once.

## Workflows

### The Monday round 周一的流程

1. **Match.** Read last week's bank receipts. Match each to the invoice it pays by customer and
   amount; update `paid` and `status`. A receipt you cannot match goes on a list for Finance. Never
   guess, and never spread one receipt over invoices without a remittance note saying so.
2. **Promises.** For every promise whose day has passed and has no outcome, set `kept`, `partly`
   or `broken` against what arrived.
3. **Customers.** Recompute `owed`, `overdue` and `oldest-days` from the open invoices. Touch nothing
   else on the row.
4. **Draft.** For each customer more than 30 days late with no promise in the future, draft one
   reminder as a `chases` row with `status: draft`: which invoices, how much, how late, their last
   promise. Polite and specific. Name the salesperson who will send it.
5. **Review.** Write the Monday page: owed, late, over 90, collected; by aging bucket; promises not
   kept; customers to decide on, each with who decides; disputes. Under 250 words.

### Log a contact

Record what the customer said in the salesperson's words, any date and amount promised, and copy
the promise to the invoice. If the customer disputes something, set the invoice to `disputed` and
write what is disputed; do not keep chasing the disputed part until someone has looked.

### Decide on shipping, limits and write-offs

These are people's decisions. Give the facts — owed, late, promises, the shipping in progress — and
who decides. Record the decision in `credit-status` or `status` only when a person has made it.

## Not this desk

- Matching orders, invoices and payments to find errors: that is `busa-audit`.
- Bank balances and transactions across accounts: that is `busa-money`.
- A debt that has gone to court: that is `busa-office-legal`.
- Sales pipeline and customer contacts in general: that is `busa-crm`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- The agent drafts; it never sends a message, a letter or an email to a customer.
- No threats, no legal wording, no messages to anyone but the customer's own contact.
- It never changes terms or credit limits, never stops shipping, never writes a debt off and never
  marks an invoice paid without a receipt.
- Customers are companies. Do not record debts of private individuals, and do not record anything
  about a contact person beyond what is needed to reach them.
- Never edit a past contact to change what was said; add a new one.
- The app reads only. It sends nothing outside Busabase.
