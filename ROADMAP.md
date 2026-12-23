# MCU Easter Eggs: roadmap

Last updated 2026-10-15. Work top to bottom. "Doug" items
need his OK, accounts or his laptop; the rest Claude does on a branch with a PR.

## Now (Doug)
1. **Deploy.** Live is 79366ad. Merged and waiting: More from us (#24), GA4 (#25),
   compact header with search (#26), AdSense slot (#27), plus whatever docs and
   link fixes merge after. Run the publish line in RUNBOOK. Until then GA4
   collects nothing and ads can't fill.
2. **Confirm the D1 migration** `npx wrangler d1 migrations apply marvel-details --remote`
   (the `saves` table for member sync). Not verifiable from the sandbox.
3. **Facebook and X sign-in keys** (RUNBOOK "Sign-in keys"); Google already works.
4. **Search Console** for mcueastereggs.com: add the property, submit the sitemap
   (Bing Webmaster Tools too, import from Search Console).
5. **AdSense:** confirm mcueastereggs.com is added and reviewed.
6. **Domain:** decide whether marveldetails.com (old Wix site) moves here or redirects.
7. **Pen names:** decide how the "house writers" are presented (keep and label as pen names, or credit Doug).
8. **Lawyer list:** MCU in the brand name; rank titles that use Marvel character names.

## Now (Claude, no Doug needed)
1. Finish draft PR #28: images, trailers, credits page, official-trailer rule.
2. Dead-link fixes (another thread); keep `node tools/check-links.mjs` green.
3. Articles: first armor, Black Widow's intel, the Avengers post-credits scene and
   Whiplash's whips were written 2026-11-22, plus how Vision got the Mind Stone
   (9 articles now). The Mandarin and Cap's worthiness are covered by theory pages,
   so no second page. Left: Endgame's final fight, the Quantum Realm's color. Run `node tools/menu.mjs` and `python3 tools/comic-panels.py` after.

- **Discussions and boards (ADR-015, PR open):** once merged, Doug adds his
  member id to `MOD_MEMBERS` and the free Turnstile keys (RUNBOOK
  "Message boards"). Reply emails need a Resend key later.

## Avengers: Doomsday releases (started 2026-12-23)
Doug: "an exhaustive amount of content related to the movie ... safely spread out to not flag google problems."
Three pages every two weeks at most (Doug 2026-12-23, "only biweekly"), in the same run as the content finder. Each answers its own question, passes the thin check and links its sources. Before each
batch: check Search Console indexing (stop adding pages if indexed pages fall), run the keyword check, re-read sources.
Skip any topic a live page already answers, and improve that page instead.
- Batch 1, 2026-12-23: easter eggs, post-credits scene, who dies, ending explained.
- Order set by Keyword Planner, 2026-12-23 (US, all languages, Dec 2025 to Nov 2026, so before release; report in
  `/mnt/project-files/Marketing/keyword-planner/results-2026-12-23/`). Google's ranges, never single numbers.
- Batch 2, Thu 2027-01-07: cast and characters, answering "is Deadpool in it" and "is Spider-Man in it" on the same page
  (each 10K-100K); what to watch before Doomsday (10K-100K, only useful while it is in theaters); what Battleworld is (10K-100K).
- Batch 3, Thu 2027-01-21: Doctor Doom explained: his face, powers and Latveria (doctor doom 100K-1M, the others 10K-100K; leave
  "is Doom Tony Stark" to the live theory page); God Emperor Doom, film and comics (10K-100K); Avengers: Secret Wars, what we
  know, cast and new fan theories (100K-1M; cast 10K-100K).
- Batch 4, Thu 2027-02-04: Doom's family, Valeria and Malachi (valeria von doom 10K-100K); Franklin Richards (10K-100K);
  what happened to the X-Men (under 10K).
- Batch 5, Thu 2027-02-18: the universe numbers, 616, 828, 1127 and 1438, with that Spider-Man and the Stark Solutions Tony
  (earth 616 10K-100K); Molecule Man and the Beyonders, comics and whether the film uses them (each 10K-100K); the full plot
  in order, with Loki's World Heart, the Haazareth witches and Doom's captives as parts of it (under 10K).
- No page of its own: runtime (10K-100K) goes on the post-credits page, which already answers "how long do I stay".
- Until batch 5 is out, new leads the content finder turns up update existing pages or are saved as page ideas below.
- Then: update the four batch 1 pages with anything the home release confirms.

## Next
- Swap the Iron Man and Iron Man 2 trailers for Marvel's own uploads if they appear.
- Portraits: 139 characters now have a credited actor photo (PR #35). 11 have no free photo on Wikipedia (Ebony Maw, Batroc, Cooper and Lila Barton, Karpov, Nomble, Yama, Corvus Glaive, Harley Keener, Cameron Klein, Carina); add a Commons file by hand in `tools/media-wanted.json` if one turns up.
- A Coming Soon page with official trailers for confirmed titles (there is no
  /upcoming/ page yet).
- More free-license pictures for articles, callbacks and scenes only where a
  real place or object fits (Grand Central for The Avengers wasn't confirmed
  in our sources, so it was skipped).
5. Write the 7 articles PR #1 took off the articles index (first armor,
   Black Widow's intel, the Iron Man 3 Mandarin scene, Endgame's final
   fight, the Avengers post-credits scene, Whiplash's whips, the Quantum
   Realm's color), each with sources, then list them again.
- **Coming Soon weekly scan routine:** a weekly check of official sources for
  upcoming MCU releases, feeding a Coming Soon page (`feat/upcoming-page` branch
  holds an early start). Only official dates; unconfirmed items say so.
- **Encyclopedia stages:** grow the MCU Character List (797) into a fuller
  encyclopedia in stages: (1) per-character pages for the list, (2) titles and
  events pages, (3) link each entry to our callbacks, scenes and map nodes.
  Every fact checkable; no copied IMDb text.
- **Membership perks, second wave:** "New since your last visit" on favorite
  characters (needs added/updated dates in `characters.json`), GA4 events for
  Save, Seen and sign-in, a rank share card. A weekly email only if Doug wants
  it (stores email: needs a new ADR and a privacy update).
- More GA4 goals: second-page rate, saves per visitor, sign-in rate.

## Later
- Phase 2 films, picked by search demand (Keyword Planner), not release order.
- Real profile links for `sameAs` once official profiles exist.
- Display ads tuned after AdSense approval; ad slots per page type if needed.
- Prune merged branches (list in CLAUDE.md).

## Media rules (standing)
YouTube embeds from official or licensed channels are allowed (YouTube's own
player, no downloads); the trailer's own YouTube thumbnail may cover its play button. One theatrical poster per movie page, fair use (ADR-016). No downloaded stills or character art. No "more pictures" buttons (Doug 2026-10-15). Actor photos
only from Wikimedia Commons under a free license, with a credit line.

## Done
- PR #1 fixes (map, dark mode, real 404, sitemap, link check), live 2026-10-05.
- Sign-in (ADR-007) and member perks (ADR-008): live in 79366ad; Google on.
- Rebrand to MCU Easter Eggs (ADR-009), live in 79366ad.
- Characters 10 to 20, popups, full-screen map, comic panels: live.
