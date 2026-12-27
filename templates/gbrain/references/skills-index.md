# All 77 GBrain skills, and how each one works here

The original of every skill is in `gbrain/skills/<name>/SKILL.md`, unchanged, from GBrain 0.60.889.0.
Read `busabase-map.md` before following one.

- **Works here** (38): follow it with the map.
- **Needs a tool of yours** (16): the same, but the person's own agent must have the tool named. If it does not,
  say so and offer what can be done without it.
- **Busabase does it** (15): the goal stays, the method is a Busabase feature. Do what the last column says
  instead of the original's steps.
- **Not needed here** (8): it looks after GBrain's own software. Explain that; do not run it.

The six marked *edition* have a shorter Busabase version in `busabase/<name>.md`. Use that one.

## Every day

| Skill | What it is for | Here | Note |
| --- | --- | --- | --- |
| `query` | Ask anything; every line has its source | Works here | *edition* `busabase/query.md` |
| `meeting-ingestion` | File a transcript or notes | Works here | *edition* `busabase/meeting-ingestion.md` |
| `briefing` | The morning page | Works here | *edition* `busabase/briefing.md` |
| `capture` | Save a thought | Works here | *edition* `busabase/capture.md` |
| `correction-pipeline` | "That is wrong": fix it at the source | Works here | *edition* `busabase/correction-pipeline.md` |
| `maintain` | Health check | Works here | *edition* `busabase/maintain.md` |
| `brain-ops` | The read, write and cite cycle behind every other skill | Works here |  |
| `resolve-before-asking` | Look a person up before asking "who is this?" | Works here | `people`, `companies`, then `search` |
| `brain-link-discipline` | Give a link that opens | Works here | Send the dashboard link of the row or Doc |
| `ask-user` | Offer clear choices before a big step | Works here |  |
| `daily-task-manager` | Add, finish or drop a task | Works here | Promises go in `facts`; inside work is `next-step` in `projects` |
| `daily-task-prep` | Get ready for tomorrow | Needs a tool of yours | Calendar tool; without one, use `meetings` with status `planned` |

## Putting things in

| Skill | What it is for | Here | Note |
| --- | --- | --- | --- |
| `ingest` | Works out what you gave it and picks the skill | Works here |  |
| `idea-ingest` | A link, an article or an idea | Works here | `sources`, or `pages` for the idea |
| `voice-note-ingest` | A voice memo, word for word | Needs a tool of yours | A transcriber, or paste the text |
| `media-ingest` | Video, audio, PDF, book, screenshot | Needs a tool of yours | A tool that reads the format |
| `blog-ingest` | A whole blog or newsletter | Needs a tool of yours | Web access; list first, file three to five |
| `conversation-archive` | Exported ChatGPT, Claude or Perplexity chats | Works here | The export in Files, one `sources` row per chat worth keeping |
| `migrate` | Move in from Notion, Obsidian, CSV and others | Works here | Files or an export; plan first, then in batches |
| `cold-start` | The first day: what to bring in first | Works here | Start with the last three meetings |
| `bulk-ingestion` | A large pile, done safely | Works here | `create-bulk-change-request`, small batches |
| `archive-crawler` | Find what is worth keeping in old files | Needs a tool of yours | Access to the folder or drive |
| `archive-to-library` | Point at an outside archive without copying it | Needs a tool of yours | A `sources` row with the link; the text is not searchable here |
| `two-tier-extraction` | Skim everything, read closely only what matters | Works here |  |
| `brain-ingest-gate` | Check before copying something in | Works here |  |
| `signal-detector` | Notice things worth saving while you talk | Needs a tool of yours | Only after the person turns it on, in their agent’s own rules |

## Keeping it in order

| Skill | What it is for | Here | Note |
| --- | --- | --- | --- |
| `repo-architecture` | Where a new page goes | Works here | The Doc `gbrain-filing-rules` |
| `brain-taxonomist` | Check the place before writing | Works here | The Doc `gbrain-filing-rules` |
| `eiirp` | File everything from a piece of work | Works here |  |
| `enrich` | Fill in a person or a company | Needs a tool of yours | Web access; public work facts only |
| `article-enrichment` | Turn a raw article into something useful | Works here | `takeaway` and `quotes` in `sources` |
| `citation-fixer` | Repair missing or broken sources | Works here |  |
| `citation-graph-ingest` | Which source cites which | Works here | Keep the links in a Doc; there is no link type for it |
| `concept-synthesis` | Merge scattered notes into a few ideas | Works here | `pages`, kind `concept` |
| `idea-lineage` | How an idea changed over time | Works here | `timeline` of the page |
| `frontmatter-guard` | Keep page fields valid | Busabase does it | Tables have typed fields; use the health check for empty ones |
| `data-loss-gate` | Ask before deleting anything in bulk | Works here | Archive, never delete |
| `storage-manifest` | What is stored where | Busabase does it | The Files drive, and `file` in `sources` |

## Research and checking

| Skill | What it is for | Here | Note |
| --- | --- | --- | --- |
| `data-research` | Collect structured data from many places | Needs a tool of yours | Web or mail access |
| `perplexity-research` | What is new on a topic, beyond what you hold | Needs a tool of yours | Any web research tool |
| `research-compendium` | Read everything on a topic, keep one guide | Needs a tool of yours | Web access; the guide is a Doc |
| `academic-verify` | Trace a claim back to its data | Needs a tool of yours | Web access |
| `fact-check` | Check every claim before it goes out | Needs a tool of yours | Web access for claims from outside |
| `cross-modal-review` | A second opinion from another model | Needs a tool of yours | A second model |
| `strategic-reading` | Read something for one problem you have | Works here | The playbook is a Doc |
| `book-mirror` | A book, chapter by chapter, next to your own work | Works here | The book file; the result is a Doc |
| `reports` | Save and find dated reports | Works here | One Doc per report |

## Writing and sharing

| Skill | What it is for | Here | Note |
| --- | --- | --- | --- |
| `draft-in-voice` | Draft the way someone writes | Works here | Samples from `sources`; draft only |
| `publish` | Share one page as a link | Busabase does it | `nodes share`, after a yes |
| `brain-pdf` | Turn a page into a PDF | Needs a tool of yours | A PDF tool |
| `company-brainify` | Take the private parts out before a team sees it | Works here | The Doc `gbrain-privacy-rules` |

## Setting up and connecting

| Skill | What it is for | Here | Note |
| --- | --- | --- | --- |
| `setup` | Connect an agent | Busabase does it | Done when this template was installed |
| `soul-audit` | Interview: who you are, how you work | Works here | The Doc `gbrain-our-company` |
| `mcp-access` | Who and which AI may do what | Busabase does it | Members and agent access in the space settings |
| `remote-mcp` | Reach the brain from other devices | Busabase does it | The space is already online; connect the other agent to it |
| `google-loops` | Who is waiting for an answer in mail and calendar | Needs a tool of yours | A mail or calendar tool |
| `webhook-transforms` | Take in events from other systems | Busabase does it | `webhooks`, or a Form. Its `hardening.md` is left out, see `gbrain/manifest.json` |
| `cron-scheduler` | Run something on a schedule | Busabase does it | `schedules`, or your agent’s own scheduler |
| `schema-author` | Add a field or a table | Busabase does it | `bases field-change-request` |
| `schema-unify` | Merge kinds that mean the same | Busabase does it | Change the choices, then the rows |
| `skill-creator` | Write a new skill | Busabase does it | A new Skill node in this folder |
| `skillify` | Turn something that worked into a skill | Busabase does it | A new Skill node in this folder |
| `gbrain-advisor` | What to try next | Works here | This list |
| `context-audit` | Trim your agent’s own rule files | Works here | Works on the agent’s files, not the brain |
| `functional-area-resolver` | Shorten your agent’s routing file | Works here | Works on the agent’s files, not the brain |
| `measure-before-you-fix` | Measure a slow step before changing it | Works here | A way of working; nothing to set up |

## Looking after GBrain itself

| Skill | What it is for | Here | Note |
| --- | --- | --- | --- |
| `gbrain-upgrade` | Get a newer version | Busabase does it | The template page; nothing updates by itself |
| `db-repair` | Repair the connection | Busabase does it | `busabase-cli doctor` |
| `smoke-test` | Is it working? | Busabase does it | `busabase-cli health`, then one question |
| `postgres-adopt` | Move to Postgres | Not needed here | There is no database to run |
| `minion-orchestrator` | GBrain’s own job queue | Not needed here | Your agent does the work |
| `chat-connectors` | Sync ChatGPT or Claude history through GBrain’s sign-in | Not needed here | Export the chats, then `conversation-archive` |
| `testing` | Tests of GBrain’s own skills | Not needed here |  |
| `skill-autobench` | Scores a skill with GBrain’s test runner | Not needed here |  |
| `skill-optimizer` | Rewrites a skill with GBrain’s optimizer | Not needed here |  |
| `skillpack-check` | Checks GBrain’s skill package | Not needed here |  |
| `skillpack-harvest` | Moves a skill into GBrain’s package | Not needed here |  |
