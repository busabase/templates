---
name: busa-commissions
description: Sales-commission desk for a company that pays its own salespeople a commission — the rules in force (rate per kind of order, monthly threshold, higher rate above it), one statement per salesperson per month, and one line per order showing the money that arrived, the share, the rate and the commission, with commission held until the customer pays, commission taken back when goods are returned, and lines not settled because of a question, a missing rule or a wrong split; salespeople's questions and the answers; and a month note for the sales head and Finance. Use when the user asks how much commission someone gets, why a commission is what it is, whether this month's commission can be paid, what is held and for how long, whether a split adds up, what a different rate would cost, or wants last month settled, receipts added, a question recorded or answered, or the month note written. 中文触发：算提成、销售提成、提成核算、提成单、这笔提成怎么算的、提成能发了吗、待回款的提成、待核实的提成、退货扣提成、分成不对、超额提成、阶梯提成、提成有异议、月结说明。
metadata:
  category: finance
  tags:
    - surface:busabase
    - workflow:sales-commissions
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-commissions
    resources:
      - plans
      - statements
      - entries
      - reviews
    risk: gated-write
---

# Sales Commissions · 销售提成核算

Commission goes wrong in one spreadsheet nobody can follow: the salesperson does not recognise the
number, Finance changes it again, and commission is paid on orders the customer never paid for. Here
every order is one line with its working on it. The agent does the arithmetic and explains it;
people set the rules, check, confirm and pay.

```txt
 customer pays ──► agent adds a line: money × share × rate = commission ──► payable
 not paid yet  ──► held, on top of the statement, until the money arrives
 goods returned ─► taken back, at the rate it was paid
 question · no rule · shares not 100% ──► not settled: in no total until a person decides
        ▼ lines add up to one statement per salesperson per month
 salesperson checks ──► question? ──► a rule settles it: agent answers · otherwise: sales head decides
        ▼
 sales head confirms by day 25 ──► Finance pays
```

Answer in the language the person uses. Always show the working, never only the total.

## Who may open this folder

Commission is pay. Every row here says what a named person earns. Before entering real data, have the
workspace admin limit this folder to the sales head, Finance and whoever runs the agent. Give each
salesperson their own statement, not the folder: anyone who can open it sees everybody's. When asked
about one person's pay by someone else, check that they may know before answering.

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-commissions" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `plans`, `statements`, `entries`, `reviews`. If two desks
are installed, ask which one before writing. The rows a fresh install opens on are sample rows about
a fictional home-goods company, in Chinese; offer to archive them before entering real people.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `plans` 提成规则 | One rule: what it covers and the rates | People only |
| `statements` 提成单 | One salesperson, one month | The agent adds up; people set `questioned`, `confirmed`, `paid` |
| `entries` 逐单明细 | One order, or one person's share of it, on a statement | The agent; the salesperson's question in their own words |
| `reviews` 月结说明 | One page for one month | The agent drafts; a person finalises |

- **plans** — `name`, `status` (`active`, `retired`), `covers`, `rate` (percent), `threshold` (money
  arriving in one month under this rule), `higher-rate` (percent, above the threshold), `released`,
  `from`, `approved-by`.
- **statements** — `title`, `salesperson`, `month` (first day of the month), `status` (`draft` month
  still running, `checking` with the salesperson, `questioned`, `confirmed`, `paid`), `earned`,
  `clawed-back` (a positive number), `to-pay`, `unsettled` (a positive number: the amount at stake), `held`, `sent-on`, `confirmed-by`, `note`.
- **entries** — `title`, `statement`, `plan` (empty when no rule covers the order), `state`
  (`payable`, `unsettled`, `held`, `clawback`), `order`, `customer`, `on` (the day the money arrived, the goods were
  delivered, or the goods came back), `money` (for the whole order line; negative for returned goods), `share` (percent), `rate`
  (copied from the rule when the line is written, so a later rule change does not restate it), `above`
  (the part above the threshold), `commission` (negative when taken back), `basis`, `question`,
  `answer`.
- **reviews** — `title`, `status` (`draft`, `final`), `month`, `to-pay`, `unsettled`, `held`, `clawed-back`,
  `written-by`, `body`.

Money is in the currency set in the app's `config.js` (`currency`, yuan by default).

## The rules — once, everywhere

```txt
commission   = money × share × rate, on money that has reached the bank
threshold    = money × share under one rule, per person, per month, in the order it arrived;
               only the part above the threshold is at the higher rate
held         = the same sum on delivered goods the customer has not paid for, at the lower rate;
               never part of what is paid
taken back   = returned goods × share × the rate the commission was paid at
not settled  = a line with a question and no answer, no rule, or shares that do not make 100%;
               in neither earned nor taken back; counted by size, so a questioned return adds up too
earned       = sum of the payable lines
to pay       = earned − taken back
split order  = the shares of one order, one payment, add up to 100%
settling     = the oldest month with a statement not yet paid
confirm by   = day 25 of the next month; every statement not confirmed after it is late
held too long = more than 90 days since delivery
```

`confirmBy` and `heldDays` live in `config.js`; the app computes the same rules (`model.js`). The board
lists unanswered questions, then orders no rule covers, then shares that do not make 100%, then
statements not confirmed in time, then commission held too long, each by money. An open question,
a missing rule or a wrong split makes a line not settled in the app even when its `state` says payable.

## Workflows

### Settle last month 结上个月

1. **Money in.** For every customer payment last month, write a `payable` line on the salesperson's
   statement: rule, order, money, share, `on` = the day it arrived. Work through payments in date order
   so the threshold is crossed at the right line, and put the part above it in `above`.
2. **Held lines that got paid.** Change the line to `payable`, set `on` to the arrival day, move it to
   that month's statement and work it out again. If only part arrived, reduce the held line and add a
   payable one. Lines still held when a month is paid move to the next open statement.
3. **Returns.** Write a `clawback` line for goods returned after commission was paid. A swap or a
   repair is not a return: ask if the record does not say.
4. **No rule.** If no rule covers an order, set `state` to `unsettled`, leave `plan`, `rate` and
   `commission` empty and say so in `basis`. Never use the nearest rule.
5. **Splits.** Check that the shares of each order make 100%. If they do not, set those lines to
   `unsettled`, change no share, and name the people and the total.
6. **Add up** each statement, set it to `checking` with `sent-on`, and tell the user which statements
   are ready for the salespeople. Then draft the month note, under 250 words.

### Record and answer a question

Copy the salesperson's words into `question`, set the line to `unsettled` and the statement to
`questioned`. If a rule settles
it, write `answer` with the working. If it needs a decision, leave `answer` empty and give the sales
head the facts and both amounts. Write the decision into `answer`, with who made it, once they have. With an answer the
line goes back to `payable`, `held` or `clawback`, and the statement is added up again.

### Explain a commission

Money × share × rate, line by line; then what is held and which customer it waits for; then what was
taken back and why. Change nothing.

### Try a different rate

Work the lines again outside the desk and show the difference per person. Never edit a rule to try it.

## Not this desk

- Commission for agencies, affiliates and resellers outside the company: that is `busa-partners`.
- Salary, payroll and employment records: that is `busa-office-hr`.
- Chasing customers for the money: that is `busa-receivables`.
- Sales targets and goals: that is `busa-okr`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- The agent never changes a rate, a threshold or a rule, and never decides a share.
- It never sets a statement to `confirmed` or `paid`, and never moves money.
- It never changes a line on a confirmed or paid statement; a correction is a new line on the next open
  one, saying what it corrects.
- It never compares people, ranks them or comments on how they perform.
- Tax and deductions belong to payroll; the amounts here are before both.
- The app reads only. It sends nothing outside Busabase.
