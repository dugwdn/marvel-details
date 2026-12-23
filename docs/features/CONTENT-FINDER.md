# Content finder

Every two weeks, look for new Marvel theories, rumors, reviews, trailers and reader posts, and turn the best of them
into one pull request. Asked for by Doug, 2026-12-23. **Nothing goes live until Doug types "merge N".**

## A run, step by step
1. Check that the last PR from this job is merged. If it is still open, add to it or wait; never stack two.
2. Search Console (`sc-domain:mcueastereggs.com`): compare the last 14 days with the 14 before, and spot-check that recent
   pages are indexed. If impressions or indexed pages are falling, add no new pages this run; improve existing ones.
3. `node tools/find-new.mjs --days 15 --out <scratch>/leads.md`. In a cloud session set `NODE_USE_ENV_PROXY=1`.
   Then a few web searches for what the feeds miss (fan theories, rumors, official trailers).
   Every run also refreshes `/upcoming/`: dates, cast, trailers and the "Last checked" date (this replaced the Monday news
   scan, turned off 2026-12-23). A title that came out since the last run is added to `mcu-characters.json`
   (`python3 tools/build-directory.py`), with the character count on `/characters/` and in CLAUDE.md.
4. Drop leads a live page already answers. Update that page instead: a new clue, a new verdict, a new source.
5. Keyword check on what is left. Keep only questions people really search for.
6. Write, in this order of preference:
   - **Theory:** an entry in `public/data/theories.json` in our own words, with who raised it and a link. A new page needs
     300 words of its own (`theory-notes.json`), so a thin idea waits until there is more to say.
   - **Reader theory from our boards:** ask nothing of the reader, name them only by the name they post under, link the post.
   - **Rumor:** the "What people are saying" part of `/upcoming/`, labeled Rumor or Reported. Not its own page.
   - **Review:** one short "what critics said" part on the film's page: the score with its date, two or three points in our
     words, links. Never a review page per film, never another outlet's rating marked up as ours.
   - **Trailer:** `media-credits.json`, official uploads only (`tools/find-trailers.py` checks the channel).
   - **Article:** one question, one page, sources listed.
7. **At most three new pages per run, and one run every two weeks (Doug, "only biweekly").** While ROADMAP still has
   Doomsday batches, the next batch is the three pages, and other leads only update existing pages.
8. Run the builders, `npm test`, `node scripts/thin-check.mjs`, `node tools/check-links.mjs`; look at 390px and desktop.
9. Open a draft PR to `phase-1-build`. Send Doug one short list: what is new, one line each, with the preview link.
   If nothing is worth adding, say nothing and open no PR.

## Never
- Copy a theory, review or article, or lightly reword one. Read it, close it, write our own.
- Copy pictures from other sites, fan art or film stills. Allowed: one theatrical poster on a film's own page, official
  YouTube embeds, free-license Wikimedia Commons photos with a credit (ADR-016).
- Use leaked footage, set photos or script pages. A leak reported by a named outlet may be described and linked.
- Put a new film's spoiler in a title, card or description. Use the `spoiler` field for theories.
- Read a source whose robots.txt says no. The script checks. Reddit, Google News and YouTube feeds are out for that
  reason, so Reddit theories come in only when a site we can read writes about them. Do not work around a block.

## Changing the sources
Edit `SOURCES` in `tools/find-new.mjs`. The output ends with "Could not read" for any source that failed; if one fails two
runs in a row, fix or replace it. `test/find-new.test.mjs` covers the reading, sorting and robots.txt rules.
