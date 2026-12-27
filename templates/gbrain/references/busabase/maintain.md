# Health check

Read the main `SKILL.md` first (tables, fields, rules). Look first, report, then fix what the
person chooses. Nothing is changed during the check.

## The checks

| Check | A problem is | The fix |
| --- | --- | --- |
| Source | A fact not `replaced` with no `meeting`; a page or a bet with neither `source` nor `meeting` | Find the meeting. Cannot find it: set the fact back to `proposed` |
| Quote | A `quote` that is not in the transcript of its meeting. Notes that are only a summary cannot prove a quote: count those once as "cannot check", not as mistakes | Copy the right words, or empty it and say so |
| Chain | `replaced` with no `replaced-by`, or pointing at a row that is itself replaced with nothing after it | Point it at the row in force |
| Conflict | Two `current` decisions of one company that cannot both be true; a page, project or source that says something else than the decision in force | Ask which one holds |
| Loose rows | A person with no company; a meeting with no company; a company nothing points to | Add the link, or ask if it is still needed |
| Mentioned, not linked | Notes or a page naming someone who has a row, with no link | Add the link |
| Doubles | Two rows that look like one person, company or page | Show both. Merge only after a yes |
| Late | Open promises past their date. Give the total, and how many are over 14 days | Over 14 days, ask: done, a new date, or dropped? |
| Unwritten | A `planned` meeting whose day has passed | Ask for the notes |
| Stale | `truth` that does not match the newest line of its `timeline` | Rewrite `truth` from the timeline |
| Questions | An answer whose fact was replaced since `checked-on` | Set it to `recheck`, propose the new answer |
| Bets | `takes` still `open` after `check-on` | Ask how it turned out |
| Not filed | `sources` with status `to-read`; a call or a document about a company you meet soon comes first | `meeting-ingestion` or `capture` |
| Inbox | `inbox` pages older than 7 days | `capture`, "Filing the inbox" |

## Steps

1. Read each table page by page to the end. If it is too large to finish, say what share you read.
2. Check quotes on the ten newest facts, more if two or more are wrong.
3. Report in this shape, worst first:

   ```md
   | Check | Found | Out of | Worst example |
   ```
   Then the three fixes that matter most. Clean checks go in one line: "No problems: …".
4. Ask which to fix. Fix at most ten rows at a time, show them, then go on.
5. Run the same check again and give the numbers before and after.

## Doubles

The same name is not the same person. Before proposing a merge, look for one more thing that matches:
the company, the role, a meeting both were in. To merge: move every link to the row you keep, add
what only the other row has, then ask before archiving the empty one.

## Writing

Write the way the main `SKILL.md` says: change requests, `autoMerge` left unset, relations as arrays of record
ids. If the answer is `in_review`, say who has to approve it; do not send it a second time.

```bash
npx --yes busabase-cli@latest records change-request --record-id <id> --operation update \
  --fields-json @change.json --message "<what and why>" --playbook skill:<gbrain skill node id> --output json
```

## Do not

- Invent a source to make a row pass.
- Give one overall score. It hides the one problem that matters.
- Fix something "while you are there" that was not on the list.

## Where this comes from

The Busabase edition of `maintain` from [GBrain](https://github.com/garrytan/gbrain) by Garry Tan (MIT),
version 0.60.889.0. The original is in `../gbrain/skills/maintain/SKILL.md`; the licence is in
`../gbrain/LICENSE.txt`.
