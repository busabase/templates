# Ask the brain

Read the main `SKILL.md` first (tables, fields, rules). This skill only reads.

## What it guarantees

- Every claim comes from a row, and names that row.
- What is not on file is said, not guessed.
- When two sources disagree, both are shown.

## Steps

1. **Split the question.** Names, dates and exact terms are one search each. "Who" and "how are they
   connected" questions follow relations, not text.
2. **Find the rows.**
   - A name: look in `companies` and `people` first. Two matches: ask which one.
   - A decision or a promise: `facts` of that company, newest first. Follow `replaced-by` to the end.
   - What happened: `meetings` by date, then the `timeline` of the matching `projects` and `pages`.
   - A topic or a way of working: `pages`. Something under way: `projects`. Both by title and in `truth`.
   - A question people keep asking: `questions`. Use the answer only if its status is `current`
     and the `facts` of that company still agree. If they do not, the fact wins; offer to fix the row.
   - What someone thinks will happen: `takes`. Say whose view it is; it is not a fact.
3. **Follow the links.** "Who do we know at X" is `people` whose `company` is X, then the `meetings`
   they were in. "How are A and B connected" is the meetings and pages that name both.
4. **Read the best three to five rows in full** before answering. A matching title is not an answer.
5. **Try again before saying no.** An empty result is one search that found nothing. Try the other
   name, the short name and the other language. Read every page of a long list, or say "the first N".
6. **Answer**, then list what is missing.

## Which source wins

1. What the person asking just told you.
2. `facts` with status `current`, and `truth` on a page.
3. The `timeline` of a page, and meeting notes.
4. Anything from outside the brain. Use it only when asked, and label it.

If a higher source disagrees with a lower one, give the higher one and mention the other with its
date. If someone's words now contradict the brain, offer `correction-pipeline`.

## The answer

- The direct answer first, in one or two sentences.
- Then the support, each line ending with its source: `(Nov 18, Haichuan: price and delivery)`.
- `Not on file:` followed by what you looked for and did not find.
- A page not updated for a long time: give its date so the reader can judge.

## Do not

- Answer from general knowledge when the brain has something, or when it has nothing.
- Pick one of two conflicting rows without saying so.
- Give a `proposed` fact or an `inbox` page as if it were settled.

## Where this comes from

The Busabase edition of `query` from [GBrain](https://github.com/garrytan/gbrain) by Garry Tan (MIT),
version 0.60.889.0. The original is in `../gbrain/skills/query/SKILL.md`; the licence is in
`../gbrain/LICENSE.txt`.
