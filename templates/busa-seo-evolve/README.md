# Self-Improving SEO Agent

Self-Improving SEO Agent is a weekly SEO loop that keeps its memory in Busabase. The
agent imports the week's search data, writes a report, keeps a work queue,
does what you approve, checks whether it worked, and turns your feedback and
the results into lessons it reads again before the next round. It is a
simplified version of the SEO workspace the Busabase team runs its own sites
on.

Observe → Report → Decide → Act → Verify → Learn.

## What It Holds

- **Goals** — what the SEO work is for, with a baseline and a target.
- **Keywords** — the searches you decided to target, have won, parked or
  dropped, and why. The agent can only propose.
- **Search Snapshots** — one row per data import. Reports are written from
  these and nothing else.
- **Weekly Reports** — the numbers, what last round's work did, the
  recommendations, and your feedback word for word.
- **Issues** — the work queue, deduplicated: a problem that comes back gets
  its occurrence count raised, not a second row. Each issue ends as
  `worked` or `no-effect`, with numbers.
- **Experience** — lessons from your feedback and from verified results.
  Adopted lessons are read before every report and draft.
- **Editorial Standards (Doc)** — your audience, topics, quality bar and red
  lines.
- **Console (AirApp)** — one read-only page for the week: what waits for your
  decision, what is approved or waiting for a result, whether shipped work
  helped, what the agent has learned, and the latest search data.

## Developing the console

`content/busa-seo-evolve-app` is a plain Node project. Its `app/js/config.js`
is generated from the package; after changing a Base, run:

```bash
node scripts/sync-app-config.mjs
cd content/busa-seo-evolve-app && npm ci && npm run check
npm run dev   # then open http://localhost:3000/?demo=1
```

## What It Does Not Do

It ships no Search Console connector and stores no credentials: bring data by
export, your own script, or by pasting numbers. It never publishes. It
records what you shipped and whether it helped.

The sample rows describe a fictional app on `northwind.example`; clear them
before your first real run.

## Install

Open the Template Center in Busabase and install **Self-Improving SEO Agent**, or:

```bash
npx busabase-cli install https://github.com/busabase/templates/tree/main/templates/busa-seo-evolve
```

Then ask your agent: "Run this week's SEO review."
