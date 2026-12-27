# Save a thought, a link or a document

Read the main `SKILL.md` first (tables, fields, rules).

## File it by what it is about

Not by where it came from, and not by what format it is in.

| It is about | Where |
| --- | --- |
| A person you deal with | `people` |
| A company you deal with | `companies` |
| Something said in a meeting or a call | `meeting-ingestion` |
| Something with someone working on it, or a deal | `projects` |
| Something nobody is working on yet | `pages`, kind `idea` |
| A way of working you would teach a colleague | `pages`, kind `concept` |
| The person's own thinking, in their words | `pages`, kind `original` |
| An article, a book, a video, a document | `sources`; the original goes in Files |
| What someone believes or predicts | `takes` |

Their own idea in their own words is an `idea` if it is something to do, an `original` if it is how they
see things. Two would fit: is someone working on it? Then it is a project. Could you teach it? Then it is a
concept. Still unsure: save it with status `inbox` and say so. A quick save beats a lost thought.

## Steps

1. **Look first.** Search `pages`, `projects` and `sources` by title and by the main words. On the same thing: update that page.
2. **Keep the words.** For a thought or a voice memo, put the exact phrasing in `truth`, in quotes.
   Do not tidy it up; the wording is often the idea. Your own summary goes below it, marked as yours.
3. **For an article or a link:** a row in `sources`. What it says in three lines and why the person
   kept it go in `takeaway`, one or two exact quotes in `quotes`, plus `author` and `link`. No reason
   given: ask, or leave it out. Do not copy a whole article that belongs to someone else.
4. **Say where it came from.** `source` or `meeting` must be filled. "Said by <name>, <date>" is fine.
5. **Link it** to the company or the meeting it concerns. About a group, not one company: leave the link
   empty.
6. **Report back:** the link, the kind, and whether it is a new page or an addition.

## Two parts of a page

- `truth`: what is true now. Rewrite it when things change.
- `timeline`: dated lines, newest at the bottom, each with a source. Only add. Never edit or delete a
  line, even a wrong one: add a new line that corrects it.

## Filing the inbox

List the `pages` with status `inbox`. For each, propose the kind, the links, and any page it should
be merged into. Change them after a yes. Merging means: move the content into the older page, then
set the newer one to `retired` with a timeline line that says where it went.

## Writing

Write the way the main `SKILL.md` says: change requests, `autoMerge` left unset, relations as arrays of record
ids. If the answer is `in_review`, say who has to approve it; do not send it a second time.

```bash
npx --yes busabase-cli@latest bases create-change-request --base-id <pages base id> \
  --fields-json @row.json --message "<what and why>" --playbook skill:<gbrain skill node id> --output json
npx --yes busabase-cli@latest records change-request --record-id <id> --operation update \
  --fields-json @change.json --message "<what and why>" --playbook skill:<gbrain skill node id> --output json
```

## Do not

- Save passwords, keys, ID numbers or anything about someone's private life. Say what you left out.
- Load dozens of files one after another. Propose a plan, file three to five, show them, then go on.

## Where this comes from

The Busabase edition of `capture` from [GBrain](https://github.com/garrytan/gbrain) by Garry Tan (MIT),
version 0.60.889.0. The original is in `../gbrain/skills/capture/SKILL.md`; the licence is in
`../gbrain/LICENSE.txt`.
