---
name: busa-partners
description: Partner-program desk for a SaaS company that sells through agencies, affiliates, resellers and integration partners, kept current by agents — every partner's type, tier (registered, silver, gold), partner manager, commission rate, status, join date, last referral, won revenue over 90 days and commission owed; every referral synced from the CRM from lead to won or lost, with first-year value, commission at the partner's rate and whether it is owed, approved or paid; commission payouts proposed for finance to approve; and a monthly partner review. Use when the user asks how the partner program is doing, how much revenue partners bring, which partners are owed commission or waiting too long to be paid, which partners earned a higher tier or no longer fit theirs, which partners went quiet, which new partners are stuck in onboarding, wants referrals synced from the CRM, commission worked out, payouts proposed, a partner added or briefed on, or the monthly partner review written or compared.
metadata:
  category: sales-crm
  tags:
    - surface:busabase
    - workflow:partner-program
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-partners
    resources:
      - partners
      - referrals
      - payouts
      - reviews
    risk: gated-write
---

# Partner Program

Every agency, affiliate, reseller and integration partner in one program. A CRM agent syncs every
deal tagged with a partner; when one is won it works out the commission at the partner's rate and
records it as owed. Each month a payout agent proposes payouts; finance approves and pays. The
board shows what keeps partners referring: being paid on time, a tier that matches what they bring,
and someone noticing when they go quiet.

```txt
 CRM deals tagged with a partner ─► CRM agent: one referral per deal (lead · qualified · won · lost)
                                       │ won ⇒ commission = first-year value × rate, status owed
                                       ▼
        partner: last referral · won revenue (90 days) · commission owed
          │ owed > 30 days after close       ⇒ paid late
          │ 90-day revenue fits a higher tier ⇒ promote · lower tier ⇒ review
          │ active, no referral in 60 days    ⇒ dormant
          │ onboarding > 30 days, no referral ⇒ stuck
          ▼
   payout agent proposes payouts ── finance approves and pays ── monthly partner review
```

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-partners" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `partners`, `referrals`, `payouts`, `reviews`. If two
desks are installed, ask which one before writing.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `partners` | One partner | People own the name, type, tier, manager, rate and status; agents keep last referral, 90-day revenue and commission owed current |
| `referrals` | One customer a partner brought in | The CRM agent |
| `payouts` | One commission payout to one partner | The payout agent proposes; finance approves and pays |
| `reviews` | The monthly partner review | An agent, at the start of each month |

### partners

- `name`, `type` (`agency`, `affiliate`, `reseller`, `integration`), `tier` (`registered`,
  `silver`, `gold`), `manager` (the partner manager on our side), `commission-rate` (%),
  `status` (`onboarding`, `active`, `paused`, `ended`), `joined-on`.
- `last-referral` — the latest day they referred anyone. `revenue-90d` — the first-year value of
  their referrals won in the last 90 days. `commission-owed` — commission on won referrals not
  yet paid (owed or approved).
- `summary` — one or two sentences: who they are and how it is going.

### referrals

`title` (the customer), `partner`, `stage` (`lead`, `qualified`, `won`, `lost`), `referred-on`,
`deal-value` (first-year value), `closed-on`, `commission` and `commission-status` (`owed`,
`approved`, `paid`; won referrals only), `written-by`, `notes`.

### payouts

`title`, `partner`, `amount`, `period-end`, `status` (`proposed`, `approved`, `paid`, `held`),
`paid-on`, `approved-by`, `proposed-by`, `notes` (the referrals it covers, with the arithmetic).

### reviews

`title`, `status` (`draft` / `final`), `period-start`, `period-end`, `headline`,
`revenue-90d`, `pipeline`, `commission-owed`, `written-by`, `body`.

## The rules — once, everywhere

```txt
commission      = first-year deal value × the partner's commission rate, rounded to the dollar
revenue (90d)   = deal value of won referrals closed in the last 90 days, today included
commission owed = commission on won referrals whose status is owed or approved
tier earned     = gold from $40,000 of 90-day revenue, silver from $15,000, otherwise registered
tier change     = an active partner whose tier differs from the tier earned (up or down)
paid late       = commission still owed more than 30 days after the deal closed
dormant         = an active partner with no referral in the last 60 days
stuck           = onboarding for more than 30 days with no referral
pipeline        = deal value of referrals at lead or qualified
```

The thresholds live in `config.js` (`revenueWindowDays`, `tierThresholds`, `payoutTermDays`,
`dormantDays`, `onboardingDays`) and the app computes the same rules (`model.js`). A tier going
down is a conversation first: the board says "review", not "demote".

## Workflows

### Sync referrals (weekly, CRM agent)

1. Read CRM deals tagged with a partner since the last sync. Add or update one `referrals` row per
   deal with the stage and first-year value.
2. When a deal is won: set `closed-on`, `commission` by the rule and `commission-status: owed`.
3. Update each partner's `last-referral`, `revenue-90d` and `commission-owed`.
4. A customer referred by two partners, or already in the CRM before the referral, is listed for a
   person to decide — never assign the commission yourself.

### Propose payouts (monthly, payout agent)

For each partner with commission owed on deals won before the end of last month, propose one
payout with the amount and the referrals it covers. Finance approves and pays, then sets the
referrals to `paid`.

### Answer "how is the partner program doing?"

Read only. 90-day partner revenue, pipeline, active partners, commission owed and how much is late;
then every late commission, tier change due, dormant partner and stuck partner, each with its
manager.

### Brief before a partner call

Read only. Tier and whether their revenue still fits it, 90-day revenue, open referrals, commission
owed and how long it has waited, the last payout, and three things to raise.

### Write the monthly partner review

From the records only: headline, partner revenue, pipeline, top partners, commission owed and late,
tier changes due, dormant and stuck partners. Write it with `status: draft`; a person changes it to
`final`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- People set every tier, commission rate and partner status, approve every payout and send every
  payment. An agent never changes a tier or a rate, never approves or sends a payout, never marks a
  commission paid and never messages a partner — it syncs, works out commission and proposes.
- Never store a partner's bank details or tax ids in a record.
- Never edit a past referral's value or commission to change history; write a correction.
- The app reads only. It sends nothing outside Busabase.
