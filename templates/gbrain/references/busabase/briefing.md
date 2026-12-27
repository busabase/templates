# Daily briefing

Read the main `SKILL.md` first (tables, fields, rules). This skill only reads.

## The window

Default: since the start of yesterday. On a Monday: since Friday. If the person names a date, use it.
Write the window at the top so nobody has to guess.

## Steps

1. **What changed.** `facts` recorded in the window; put decisions that replaced an older one first,
   with the old one next to them. Then `projects` and `pages` updated in the window,
   and `sources` added in it. One still `to-read` may change what is below: say so.
2. **Who is waiting for us.** Open promises we made: late ones first, then those due within 48 hours.
   Then what others owe us and is late.
3. **Today's and tomorrow's meetings.** `meetings` with status `planned` and those dates. For each: who is coming,
   their role, what they care about, and the one or two things most likely to come up. Someone who
   matches two people is "not sure which", never a guess.
4. **Out of date, only where it matters today.** A company you meet today whose last notes are older
   than 30 days; a fact in today's topics with no source.
5. **Projects.** `projects` with status `active` whose `next-on` is within the week, or that belong to
   a company from step 2 or 3. Then `takes` still `open` whose `check-on` has passed.

## The page

```md
# Briefing, <date> (since <start of window>)
## Waiting for us
- **Late** Bring the new coffee table sample, due Dec 25, Wu Qian (Dec 17, Haichuan visit)
## They owe us
## Today and tomorrow
### <meeting>
Who, one line each. What will come up, with its source.
## Changed
- Deposit is now 20%; it was 30% (Dec 17, Haichuan visit)
## Under way
## Out of date
## Not filed yet
## Not on file
```

Leave out empty sections, except `Waiting for us`: if nobody is waiting, say so. One screen in all.

The brain does not read a calendar or a mailbox. If the person's own tools can, ask before using
them, and mark those lines as coming from there.

## Every morning

This does not run by itself. If the person wants it daily, offer to set it up: in the scheduler of the
agent they use, or with a Busabase schedule (`schedules create`). Tell them where it was set and how to
stop it.

## Do not

- Pad a quiet day. "Nothing late, no meetings" is a good briefing.
- Send the briefing to anyone. It is for the person who asked.

## Where this comes from

The Busabase edition of `briefing` from [GBrain](https://github.com/garrytan/gbrain) by Garry Tan (MIT),
version 0.60.889.0. The original is in `../gbrain/skills/briefing/SKILL.md`; the licence is in
`../gbrain/LICENSE.txt`.
