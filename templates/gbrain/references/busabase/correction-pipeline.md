# Fix a mistake at its source

Read the main `SKILL.md` first (tables, fields, rules).

"Noted, I will remember" is not a fix. The wrong row is still there, and the next answer repeats it.

## Mistake or change?

- It **was true and has changed** ("the deposit is 15% now"): "A decision changed" in the main `SKILL.md`.
- It **was never true** ("he is not the purchasing manager"): this skill.
- Not clear: ask that one question first.

## Steps

1. **Say it was wrong**, in one sentence. No excuses.
2. **Find the source.** Which row did it come from?

   | Where the mistake is | The fix |
   | --- | --- |
   | A `facts` row that misread the notes | A new row with the right words, the old one set to `replaced` and pointed at it |
   | A `people` or `companies` field | Update the field |
   | `truth` on a project or a page | Rewrite it, and add a `timeline` line saying what was corrected, when and by whom |
   | The meeting notes | Leave what was said. Add `Correction, <date>, <name>:` under it |
   | Two people or companies mixed up | Move the wrong links to the right row; ask before retiring either |
   | Nowhere: the agent made it up | Say so. Find what made it look true (a similar name, an old row) and fix that if it misleads |

3. **Check where it spread.** Search every table for the wrong value and the name: other facts, projects,
   pages, standing questions, meeting summaries. A fact copied once has often been copied twice.
4. **Show the fixes together**: before, after, and which row. Wait for a yes.
5. **Apply them, then read them back.** Ask the original question again and check the answer is right.
6. **Report**: what was wrong, where it came from, what was fixed, and what you could not check.

## Writing

Write the way the main `SKILL.md` says: change requests, `autoMerge` left unset, relations as arrays of record
ids. If the answer is `in_review`, say who has to approve it; do not send it a second time.

```bash
npx --yes busabase-cli@latest records change-request --record-id <id> --operation update \
  --fields-json @change.json --message "<what and why>" --playbook skill:<gbrain skill node id> --output json
```

## Do not

- Delete the wrong row. People may have acted on it; the trail matters.
- Fix one place and stop.
- Take the correction further than it goes. "Not Tuesday" does not tell you which day it is. Ask.

## Where this comes from

The Busabase edition of `correction-pipeline` from [GBrain](https://github.com/garrytan/gbrain) by Garry Tan (MIT),
version 0.60.889.0. The original is in `../gbrain/skills/correction-pipeline/SKILL.md`; the licence is in
`../gbrain/LICENSE.txt`.
