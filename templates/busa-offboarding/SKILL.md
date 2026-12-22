---
name: busa-offboarding
description: Hand-over desk for people leaving a company — each leaver's department, role, manager, notice date and last working day; every thing they have to pass on (customers, work in hand, accounts and access, files, equipment, advances and petty cash) with who takes it, by when, whether the receiver confirmed it and, for accounts, the day access was closed; checks after they have gone (old logins, money still spent under their name, customers and open orders still assigned to them); and a weekly review. Use when someone gives notice, when a manager asks what a leaver still has to hand over, which accounts of people who already left are still open, which customers have nobody to take them, what is late or waiting for the receiver to confirm, what must happen on someone's last day, or wants a hand-over list drafted, a reminder drafted, the after-leaving checks run, a hand-over closed or the weekly review written. 中文触发：有人提离职了、离职交接、交接清单、他手上的客户给谁、离职的人账号关了没、人走了账号还开着、客户没人接、最后一天还差什么、离职后检查、交接周报。
metadata:
  category: operations
  tags:
    - surface:busabase
    - workflow:offboarding
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-offboarding
    resources:
      - leavers
      - items
      - checks
      - reviews
    risk: gated-write
---

# Offboarding · 离职交接

When someone leaves, the damage rarely comes from the person. It comes from what nobody picked up:
a customer whose orders stop because nobody called back, an admin password only the leaver knew,
a company account registered to a personal phone number, an ad campaign that keeps spending, an
old login still used weeks later. This desk lists everything a leaver holds, names who takes each
thing and by when, closes every account on the last day, and checks again after they have gone.

```txt
 notice given ──► hand-over list, drafted from the CRM, task tools, system user lists,
                  shared drives, the equipment register and Finance's advances
                    │ the manager names who takes each item
                    ▼
 each item: handed over ──► receiver confirms        (an account: closed by its system owner)
                    │
 last working day: every account closed · equipment and money back
                    ▼
 after leaving: old logins · money still spent under their name · customers still assigned
                    ▼
 one page a week
```

Answer in the language the person uses. Facts and dates, no judgement of the leaver.

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-offboarding" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `leavers`, `items`, `checks`, `reviews`. If two desks are
installed, ask which one before writing. The rows a fresh install opens on are sample rows about a
fictional home-goods company, in Chinese; offer to archive them before adding real people.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `leavers` 离职人员 | One person leaving | HR or the manager |
| `items` 交接清单 | One thing the leaver passes on | The agent drafts; the manager names the receiver; the receiver confirms |
| `checks` 离职后检查 | One check after the last day | The agent, from system logs |
| `reviews` 每周交接周报 | One page a week | The agent drafts; a person finalises |

- **leavers** — `name`, `department`, `role`, `manager`, `notice-on`, `last-day`, `status`
  (`notice`, `handing-over`, `left`, `closed`), `customers` (how many they look after), `note`.
- **items** — `what`, `leaver`, `kind` (`customer`, `work`, `access`, `files`, `equipment`,
  `money`), `to` (who takes it), `due-on`, `handed-on`, `confirmed` (`yes`, `no`), `system` and
  `revoked-on` for accounts, `value` (a customer's orders a year, or the value of the work), `note`.
- **checks** — `check`, `leaver`, `on`, `result` (`ok`, `problem`), `by`, `found`.
- **reviews** — `title`, `status` (`draft`, `final`), `week-end`, `handing-over`, `open-items`,
  `open-access`, `money-at-risk`, `written-by`, `body`.

Money is in the currency set in the app's `config.js` (`currency`, yuan by default).

## The rules — once, everywhere

```txt
done               = an account: revoked-on is set
                     anything else: handed-on is set and the receiver confirmed
waiting to confirm = handed over, receiver has not confirmed
late               = not handed over, and due-on is before today
days left          = last-day − today (negative once they have left)
open after leaving = an account not closed, and the last day has passed
customer w/ nobody = a customer item with no receiver; flagged once 7 days or less are left
not returned       = equipment or money not back on or after the last day
money at risk      = sum of value over customers with nobody, of people still handing over
```

Each item counts once, under its most serious reason: open after leaving, customer with nobody,
not returned, late, waiting to confirm. A check that found a problem comes right after open
accounts. A closed hand-over raises nothing. `customerWarnDays` lives in `config.js`, and the app
computes the same rules (`model.js`).

## Workflows

### Someone gives notice

1. Add the leaver with department, role, manager, notice date and last working day. Nothing else
   about the person: no reason for leaving, no pay, no performance, no private contact details.
2. Draft the list from the systems, not from memory: customers assigned to them in the CRM, open
   tasks and quotes, their account in every system's user list, shared folders they own, the
   equipment register, Finance's open advances and petty cash. One row per item, with a due date
   before the last day.
3. Leave `to` empty. The manager names each receiver. A large customer goes to a named person, never
   to "the team".

### Every day until the last day

Remind the leaver of what is due, the receiver of what waits for their confirmation, and the manager
of every customer still without a receiver. Draft the reminders; a person sends them.

### The last working day

Every account is closed by whoever runs that system, through the normal request. Accounts registered
to the person's own phone number or ID are moved to the company before the password is changed.
Equipment and money come back. Record `revoked-on` only when the system owner confirms it is closed.

### After they have gone

Within a week of the last day, check each system's login log for the old account, anything still
spending under their name (ads, subscriptions, cloud), and customers or open orders still assigned to
them. Write one check per finding. When every item is done and no check is open, set `closed`.

### The weekly review

Under 250 words: accounts still open after leaving, first; customers with nobody, by money; then each
person handing over with what is left and days to go.

## Not this desk

- New people joining: that is `busa-onboarding`.
- Staff files, contracts and payroll: that is `busa-office-hr`.
- What AI agents can access: that is `busa-agent-roster`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- An agent lists, drafts reminders and checks logs. It never closes an account itself outside the
  system owner's normal process, never changes a password, and never contacts customers on the
  leaver's behalf.
- Never record why someone left, their pay, their performance or private contact details. Keep the
  wording neutral; the leaver may read this.
- A receiver confirms their own items. Nobody marks an item confirmed for someone else.
- Never edit a closed item or a past check to change history; add a note or a new check.
- The app reads only. It sends nothing outside Busabase.
