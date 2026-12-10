---
name: busa-experiments
description: Growth-experiment desk for product and growth teams, kept current by an analytics agent — every experiment from idea to decision with its area (acquisition, activation, retention, monetization, referral), owner, stage (idea, queued, running, analyzing, decided), hypothesis, one primary metric, impact, confidence and ease with the ICE score, planned dates, the users each arm needs, users and conversions in the control and variant arms, and the decision (ship, iterate, kill); a reading each time the analytics agent reads an experiment's numbers; a learnings library of what each decision taught; and a weekly growth review. Use when the user asks which experiments are ready to call, whether a result is significant, what the lift is, which tests are past their planned end or stuck in analysis, what the win rate is this quarter, what to test next, whether something similar was tested before, wants to add an experiment idea with an ICE score, take readings from analytics, write a learning, or write or compare the weekly growth review.
metadata:
  category: marketing
  tags:
    - surface:busabase
    - workflow:growth-experiments
    - risk:gated-write
  busabase:
    template: true
    folderSlug: busa-experiments
    resources:
      - experiments
      - readings
      - learnings
      - reviews
    risk: gated-write
---

# Growth Experiments

One place for every growth experiment, from the first idea to what it taught. Ideas wait in a
backlog ranked by ICE; while a test runs, an analytics agent reads the users and conversions in
each arm; the result is worked out by one rule — the lift and a two-sided p-value — so nobody
argues about whether a number is real; when both arms reach their sample, a person calls it; every
decision leaves a learning the next idea can check against.

```txt
 idea ─► queued (ranked by ICE) ─► running ─────────────► analyzing ─► decided ─► learning
                                     │  analytics agent: users + conversions per arm (a reading)
                                     │  app: rate per arm · lift · p-value (pooled z-test)
                                     │  both arms ≥ sample  ⇒ ready to call
                                     │  past planned end, sample short ⇒ overrun
                                     ▼
         rule proposes: wait · ship (significant up) · kill (significant down) · iterate / kill (flat)
                                     a person decides; an agent writes the weekly growth review
```

## Find this desk — by its stamp, never by name

Install stamps the Folder and every node in it. Resolve them from that stamp; a same-name Base in
another folder is someone else's data.

```bash
npx busabase-cli nodes list --output json | node -e '
  const walk = (nodes) => nodes.flatMap((n) => [n, ...walk(n.children || [])]);
  const all = walk(JSON.parse(require("fs").readFileSync(0)));
  for (const root of all.filter((n) => n.metadata?.appId === "busa-experiments" && n.metadata?.resourceKey === "app-root")) {
    console.log(`desk ${root.name} (folder ${root.id})`);
    for (const n of root.children || []) console.log(`  ${n.metadata?.resourceKey}: ${n.type} ${n.baseId || n.id}`);
  }'
```

Each Base is found by its `resourceKey`: `experiments`, `readings`, `learnings`, `reviews`. If two
desks are installed, ask which one before writing.

## The Bases

| Base | One row is | Written by |
| --- | --- | --- |
| `experiments` | One experiment, from idea to decision | People own the name, area, owner, stage, hypothesis, metric, ICE inputs, dates, sample and decision; the analytics agent keeps the four counts current |
| `readings` | One reading of a running experiment's numbers | The analytics agent, or a person |
| `learnings` | What one decided experiment taught | An agent drafts it; a person checks it |
| `reviews` | The weekly growth review | An agent, every Monday |

### experiments

- `name`, `area` (`acquisition`, `activation`, `retention`, `monetization`, `referral`), `owner`,
  `stage` (`idea`, `queued`, `running`, `analyzing`, `decided`).
- `hypothesis` — "If we …, then … will …, because …". `metric` — the one primary metric that
  decides the test; every other number is context.
- `impact`, `confidence`, `ease` — 1 to 10 each. `ice` — their average, to one decimal.
- `start-date`, `end-date` (planned), `sample-target` — the users each arm needs, set before the
  test starts from the baseline rate and the smallest lift worth detecting.
- `control-visitors`, `control-conversions`, `variant-visitors`, `variant-conversions` — users
  who entered each arm and how many of them converted on the primary metric.
- `decision` (`ship`, `iterate`, `kill`), `decided-on`, `decided-by`, `summary`.

### readings

`title`, `experiment`, `recorded-on`, the four counts as cumulative totals for the test so far,
`written-by`, `writer` (`agent` or `person`), `notes`, `source-url` (the analytics dashboard).

### learnings

`title` (the insight as a sentence), `experiment`, `area`, `result` (`won`, `lost`, `flat`),
`learned-on`, `insight` (one or two sentences with the numbers), `applies-to` (where else it
might matter), `written-by`.

### reviews

`title`, `status` (`draft` / `final`), `period-start`, `period-end`, `headline`,
`running-count`, `ready-count`, `decided-count`, `win-rate`, `written-by`, `body` in Markdown.

## The rules — once, everywhere

```txt
ICE           = (impact + confidence + ease) ÷ 3, one decimal
rate (arm)    = conversions ÷ users
lift          = (variant rate − control rate) ÷ control rate
p-value       = two-sided, pooled two-proportion z-test
significant   = p < 0.05

won / lost / flat = significant and lift > 0 / significant and lift < 0 / not significant

ready to call = running and both arms ≥ sample-target
overrun       = running, past end-date, and the sample not reached
stalled       = analyzing and more than 7 days past end-date
no learning   = decided and no learning points at it

proposal      = wait   while running and the sample is not reached (even if it looks significant)
                ship   significant and lift > 0
                kill   significant and lift < 0
                iterate if not significant and lift > 0, kill if not significant and lift ≤ 0
win rate      = experiments decided this quarter with decision ship ÷ experiments decided this quarter
```

The thresholds live in `config.js` (`significance`, `stallDays`, `quarterStart`) and the app
computes the same rules (`model.js#testResult`, `#proposal`), so a result is shown the same way to
everyone. Looking at a running test is fine; **stopping it because it looks significant before the
sample is reached is not** — that is how false wins get shipped.

## Workflows

### Take readings (daily, analytics agent)

1. For each running experiment, read the cumulative users and conversions in each arm on the
   primary metric from the analytics source.
2. Write one `readings` row with the source link, then copy the four counts onto the experiment.
3. List the experiments that reached their sample. If you cannot reach a source, skip it and say
   so — never carry an old count forward as if it were new.
4. Never change a stage, stop a test, or decide one.

### Answer "what should we decide this week?"

Read only. Every experiment ready to call with each arm's rate, the lift, the p-value and the
proposal; every overrun; every stalled analysis; every decided experiment with no learning; then
the win rate this quarter and the top three queued ideas by ICE.

### Add an idea

Write one experiment at stage `idea` with a one-line name, the area, a hypothesis in the
"If … then … because …" form, one primary metric, impact, confidence and ease with the ICE. Check
the learnings first for something close; never invent a baseline number.

### Write a learning

When an experiment is decided, write one `learnings` row: the result by the rule, the insight with
the numbers, and where else it applies.

### Write the weekly growth review

From the records only: headline, running experiments and their sample progress, ready to call,
overruns, decisions and learnings, the win rate this quarter, and the top queued ideas. Write it
with `status: draft`; a person changes it to `final`.

## Boundaries

- Write only through change requests and leave `autoMerge` unset; Busabase decides from the
  writer's permission whether it lands or waits.
- People start, stop, extend and decide every experiment and own every change to the product. An
  agent never starts or stops a test, never changes its sample or its metric after it started,
  never ships a variant and never sets `decision` — it reads numbers and proposes.
- Never write personal data about individual users; counts only.
- Never edit a past reading to change history; write a new one that corrects it.
- The app reads only. It sends nothing outside Busabase.
