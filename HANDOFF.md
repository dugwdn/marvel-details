# MCU Easter Eggs: handoff

> Last checked against the code: 2026-10-15 (branch `phase-1-build`, commit `4323e51`).
> This file explains how MCU Easter Eggs was built, why it was built that way, and how someone
> (a person or another AI tool) can take it over. It links to the project's other docs instead
> of repeating them. If this file and the code disagree, the code wins; fix this file.

## 1. What it is and who uses it
MCU Easter Eggs is a free fan site about hidden details in Marvel movies: sourced easter eggs, deleted scenes, foreshadowing, a character list, a universe map, a quiz, message boards and a "Coming Soon" page. It is for Marvel fans. It is live at https://mcueastereggs.com (https://mcueastereggs.pages.dev 301s to it since 2026-11-30; branch previews stay). It is not affiliated with Marvel or Disney. Status: live, in active building. The repo is still called `marvel-details` because that was the first name ("Details You Missed" came before the rename on 2026-10-06, ADR-009).

## 2. Where it runs

| Piece | Where | Notes |
|---|---|---|
| Live site / app | https://mcueastereggs.com | Cloudflare Pages project `mcueastereggs`. https://mcueastereggs.pages.dev and www 301 to the domain (`functions/_middleware.js`, 2026-11-30). |
| Hosting | Cloudflare Pages project `mcueastereggs` (name in `wrangler.toml`) | An older upload-only Pages project `marvel-details` is the by-hand fallback. |
| Domain and DNS | mcueastereggs.com. Registrar: unknown, check Cloudflare dashboard or Doug's registrar email | `marveldetails.com` still serves Doug's old Wix site; moving it waits on Doug. |
| Build and publish path | Merge to `phase-1-build` > Cloudflare Pages publishes. No build command, output folder `public` | `wrangler.toml` and `RUNBOOK.md` say the Git connection is set up. `CLAUDE.md` and `ROADMAP.md` (older text) say deploys are still a typed laptop command. Unknown which is true today, check Cloudflare dashboard > Workers & Pages > `mcueastereggs` > Deployments. |
| Database | Cloudflare D1 database `marvel-details` (binding `DB`) | Migrations in `migrations/`. |
| Other storage | Cloudflare KV namespace (binding `LIVE_EDIT`) | Doug's saved on-page edits. |
| Server code / workers | Pages Functions in `functions/` (`_middleware.js`, `api/auth`, `api/discuss`, `api/sync.js`, `_lib/`) | `public/_routes.json` keeps CSS, JS, images and data off the Functions. |
| Scheduled jobs (timers) | One Claude scheduled task in the Business HQ project, nothing on a server: new content every two weeks, Thursdays from January 7, 2027 (`docs/features/CONTENT-FINDER.md`). It only opens pull requests. | GitHub Action `fetch-media.yml` runs only when started by hand or by pushing a `media/fetch-*` branch. |
| Email / SMS | Brevo free plan for reply emails (opt-in), sender `replies@mcueastereggs.com`, being set up 2026-10-19; Resend still works as a second choice | Emails wait in `mail_queue` until `BREVO_API_KEY` (or `RESEND_API_KEY`) exists. No SMS. |
| Analytics and ads | GA4: ID in `GA_ID` in `tools/menu.mjs`, written into every page by the build tool. AdSense: slot in `public/js/ads.js`, `public/ads.txt` | AdSense status "Getting ready" as of the last notes. Three "Ad space" boxes show on ad pages. |
| Repo | `dugwdn/marvel-details`, default branch `phase-1-build` | `main` is old and not used. Many old merged branches. |

## 3. How it was built
- Stack: plain HTML, CSS and JavaScript in `public/`, with Node scripts and a few Python scripts in `tools/` that write parts of the pages. Server side is Cloudflare Pages Functions in JavaScript. There is no framework and no bundler.
- Folder map:
  - `public/`: the whole site (pages, `css/`, `js/`, `img/`, `data/` JSON, `ads.txt`, `sitemap.xml`, `404.html`).
  - `public/data/`: the facts as JSON (`movie-hubs.json`, `mcu-characters.json`, `quiz.json`, `boards.json`, `media-credits.json`, `spotlight.json` and more).
  - `functions/`: sign-in, sync, discussions and the Live Edit middleware.
  - `tools/`: page builders. `node tools/menu.mjs` writes the shared banner, menu, ad boxes and file-hash stamps into every page. Others build hubs, credits, media, boards, the character list and comic panels.
  - `migrations/`: D1 table files. `test/`: tests. `scripts/keyboard-check.mjs`: on-screen keyboard check.
  - Root docs: `PRD.md`, `TRD.md`, `ADR.md`, `ROADMAP.md`, `RUNBOOK.md`, `TEST_PLAN.md`, `CHANGELOG.md`, `docs/features/`.
- Data model: D1 holds member accounts and sessions (`0001_accounts.sql`), member saves for sync (`0002_member_saves.sql`) and, created on first use, discussion tables such as `posts`. Everything else is JSON files in `public/data/`.
- Migrations or data updates: apply with `npx wrangler d1 migrations apply marvel-details --remote` (needs Doug's Cloudflare login and his OK). Whether `0002` has been run is unconfirmed in the docs, see section 9.
- Tests: `npm test` (runs `node --test test/*.test.mjs`) plus `node tools/check-links.mjs`. They cover links, keyboard rules, contrast, sign-in, sync, discussions, media credits, ads and analytics tags.

## 4. Why it was built this way
- Static HTML with no framework: cheap, fast and easy for anyone or any bot to edit (ADR-001). See `ADR.md`.
- Cloudflare Pages on the free plan (ADR-002).
- Facts in JSON read by the pages (ADR-003) so a detail can be added without touching layout.
- Our own sign-in with Google first, never a paid provider (ADR-007), and perks that work with no account and sync only when signed in (ADR-008).
- Trailers only from official channels, photos only with a credit, all credits on one page (ADR-010, 012, 013): keeps the fan site on safe ground.
- Live Edit so Doug can fix words on the page himself (ADR-014).
- Discussions and boards copied from Credible Theories' system (ADR-015).
- Product reasons are in `PRD.md` and `ROADMAP.md`. Technical design is in `TRD.md`.

## 5. Accounts and services

| Service | Used for | Owner | Where the secret lives |
|---|---|---|---|
| GitHub | Code, pull requests, link-check Action | Doug's account (`dugwdn`) | Doug's login |
| Cloudflare | Pages hosting, DNS, D1, KV | Doug's Cloudflare account | Dashboard > Workers & Pages > `mcueastereggs` > Settings > Variables and Secrets |
| Google Cloud (project "MCU Easter Eggs") | Google sign-in | Doug's Google account | Public client ID is `GOOGLE_CLIENT_ID` in `wrangler.toml` (public by design). Allowed origins are set in Google Cloud. |
| Meta (Facebook) developer app | Facebook sign-in, not yet turned on | Doug's Meta account | Secrets `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` |
| X sign-in | Off on purpose (paid) | none | `X_CLIENT_ID`, `X_CLIENT_SECRET` stay unset |
| Cloudflare Turnstile | Spam check on board posts | Doug's Cloudflare account | `TURNSTILE_SITE_KEY` (text), `TURNSTILE_SECRET` (secret) |
| Brevo | Reply emails | Doug's Brevo account (also sends ChordLyric sign-in mail) | `BREVO_API_KEY` (secret), `MAIL_FROM` (text) |
| Cloudflare Email Sending (2026-12-07) | Reply emails, tried first; Brevo then Resend are the backups (`mailSenders` in `functions/_lib/discuss.js`) | mcueastereggs.com onboarded in Email Sending | `CF_ACCOUNT_ID` (text), `CF_EMAIL_TOKEN` (secret); `MAIL_VIA` forces one sender |
| ntfy | Optional phone alerts | Unknown | `NTFY_TOPIC` |
| Google Analytics 4, AdSense | Stats, ads | Doug's Google account | Public IDs in `tools/menu.mjs` and `public/js/ads.js`; no secret |
| webdesignnerd.com WordPress | Signs Doug in for Live Edit | Doug (Web Design Nerd) | See ADR-014 |
| YouTube, Wikimedia Commons | Official trailer embeds, credited photos | Public | No key |

Other variable names: `MOD_MEMBERS`, `HIDE_THRESHOLD`. Names only here.

## 6. Run it on Doug's Windows laptop
1. Open VS Code > File > Open Folder > `C:\Users\doug\Documents\marvel-details`. If missing, open PowerShell and run:
```
cd C:\Users\doug\Documents
git clone https://github.com/dugwdn/marvel-details
```
2. Terminal > New Terminal, then one line at a time:
```
npm install
```
```
npm run dev
```
You should see a line with `http://localhost:8788`. Open it in a browser. Press Ctrl+C to stop.
3. Sign-in and boards need the variables from section 5. For local testing, put them in a `.dev.vars` file in the repo folder (never commit it). The hard-to-get values come from the Cloudflare dashboard or Doug. The site works without them for reading.
4. After changing any page, CSS or JS, run `node tools/menu.mjs` (it stamps file hashes so visitors do not keep old files).

## 7. Publish, roll back, check health
- Publish: open a draft pull request; the Check links workflow runs. Merge on GitHub. If the Git connection is live, Cloudflare publishes by itself. If not, the by-hand line is in `RUNBOOK.md` under "Publish" (`npm run deploy` from the repo folder on `phase-1-build`, needs `npx wrangler login` as Doug). Doug's OK first.
- Roll back: Cloudflare dashboard > Workers & Pages > project (`mcueastereggs`, or `marvel-details` for hand deploys) > Deployments > pick the last good one > three-dot menu > "Rollback to this deployment".
- Health check: open https://mcueastereggs.com and the feature pages (`/scenes/`, `/callbacks/`, `/characters/`, `/map/`, `/rabbit-holes/`, `/boards/`). A made-up address should show "That page isn't here". `/api/auth` should answer. Full list in `RUNBOOK.md`.

## 8. Recurring jobs and what breaks if they stop
None. The `fetch-media.yml` Action is manual only. If it is never run, new photos and trailers are simply not added.

## 9. Known issues and quirks
- The docs disagree about whether merging to `phase-1-build` publishes automatically (section 2). Check the dashboard before trusting either.
- `CLAUDE.md` "Current state" is dated 2026-10-06 and lists deploy lag. Part is out of date (the home page now has a newest-movie hero, ADR-017).
- The D1 `saves` migration (`0002`) was never confirmed as applied. Until it is, member sync and "Delete my account" error for signed-in members.
- `wrangler.toml` holds a public Google client ID, which is fine. Database and KV IDs are in there too; do not copy them into docs.
- Must run `node tools/menu.mjs` after any CSS, JS or page-list change.
- Phones show four menu tabs (ADR-020): the three in `PHONE_TABS` in tools/menu.mjs plus More (`public/js/menu.js`).
- Wikimedia blocks cloud IPs (error 429); use the `media/fetch-*` branch route in `RUNBOOK.md`.
- `package.json` pins wrangler `^3.78.0`; dev command is `wrangler pages dev`.
- Seven planned articles are still unwritten. The "house writers" bylines are pen names; Doug has not decided how to present them.

## 10. Open work
See `ROADMAP.md` (priority order) and the "Plan" section of `CLAUDE.md`. Waiting on Doug: board setup (moderator id, Turnstile keys), Facebook keys, AdSense status, the marveldetails.com move, the pen-name decision, confirming the D1 migration.

## 11. Other docs in this repo

| Doc | Where |
|---|---|
| Project rules and current state | `CLAUDE.md` |
| README | `README.md` |
| Product requirements | `PRD.md` |
| Technical design | `TRD.md` |
| Decision records | `ADR.md` |
| Roadmap | `ROADMAP.md` |
| Runbook (publish, sign-in keys, boards, photos) | `RUNBOOK.md` |
| Test plan | `TEST_PLAN.md` |
| Changelog | `CHANGELOG.md` |
| Feature notes | `docs/features/` |
| Sign-in data notes | `docs/sign-in-data.md` |

## 12. Take over with another bot
Paste-ready prompt for any AI coding tool (Claude Code, Cursor, Copilot, etc.):

```
You are taking over MCU Easter Eggs (repo dugwdn/marvel-details, live at https://mcueastereggs.com). Before changing anything:
1. Read HANDOFF.md, then CLAUDE.md, then RUNBOOK.md and TRD.md.
2. Run `npm install`, then `npm test` and `node tools/check-links.mjs`, and confirm they pass before you edit.
Rules:
- No build step: what is in public/ is what goes live. No framework unless a feature truly needs one.
- Every fact about a film must be checkable (scene, timestamp, interview or official source). Never invent people, quotes or statistics.
- Trailers only from official or licensed channels; photos only free-license with a credit on /credits. No downloaded film stills.
- After any page, CSS or JS change run `node tools/menu.mjs`.
- Every text box needs a visible label and small-keyboard attributes; sign-in pop-up rules are in CLAUDE.md. Never add a paid sign-in (no X).
- Never merge or deploy without Doug's OK.
- Never commit passwords, keys or tokens. Secrets live in Cloudflare Pages Variables and Secrets (project mcueastereggs).
- Work on a new branch and open a pull request; never push straight to phase-1-build.
- Update HANDOFF.md in the same pull request if you change hosting, the data model, the deploy path or a key decision.
Task: <describe the task here>
```

## 13. Take over by hand
1. Repo access: Doug adds the person on GitHub (repo > Settings > Collaborators > Add people).
2. Service access: invite them to Doug's Cloudflare account (Pages, D1, KV, Turnstile). Google Cloud, Meta, AdSense and Analytics only for those tasks. Secrets are set in Cloudflare, never in the repo.
3. Run locally: section 6. Publish: section 7.

## Thin page check (2026-11-21)
Shared WDN checker (dugwdn/wdn-website `tools/thin-check/`, ADR-116) copied to `scripts/thin-check.mjs`, settings in `thin-check.json`. `npm test` runs it (`test/thin.test.mjs`). The site is deployed from `public/` with no build step, so the noindex on baseline pages is written into the committed files by `node scripts/thin-check.mjs --write`; run it again after `node build-callbacks.js`, `python3 tools/build-directory.py` or any page generator. Pages on the baseline carry `noindex, follow` and are out of the sitemap until they pass; when one passes, the check says "Ready to leave the baseline" and it comes out of `baseline` in the same PR as the fix. Day one: 287 pages checked, 194 on the baseline: 94 theories (159 to 291 own words), 35 callbacks (about 80 to 115), 21 character pages (49 to 91), 18 trivia, 14 boards, 6 scene lists, 2 articles, and the map, more, movies and rabbit-holes hubs.

2026-11-22 (PR #63): 169 pages left the baseline (all 94 theories, 34 callbacks, 20 characters, 5 scene lists, the Endgame portal article, and the articles, movies, map, scenes, callbacks, characters and rabbit-holes hubs). Callback notes live in `public/data/callback-notes.json` (read by build-callbacks.js), character notes in `public/data/character-notes.json` (read by prerender-hubs.mjs). Trivia notes live in `public/data/trivia-notes.json` (read by build-trivia.mjs); 8 trivia pages left too. 25 remain: 10 trivia, 14 boards, more. New generator `node tools/prerender-hubs.mjs` writes plain lists from `public/data/` into the hubs whose cards JavaScript draws, so their words are in the file; rerun it after changing rabbit-holes.json, callbacks.json, deleted-scenes.json, characters.json or connections.json, then `node tools/menu.mjs`. Theory background lives in `public/data/theory-notes.json` (kept apart from theories.json, which the importer rewrites). The "Ready to leave" line only shows for pages without noindex, so to release a fixed page: take it out of `baseline`, remove its `noindex, follow` tag and add its address back to `public/sitemap.xml`.

2026-12-25: `public/data/quick-answers.json` feeds the Quick answers on theory and character pages. After editing it run `node tools/build-theories.mjs`, `node tools/prerender-hubs.mjs`, `node tools/menu.mjs` and `npm run share`.

## Join note (2026-12-25, Doug "Yes, build it")
`functions/_lib/join-note.js` and `public/js/join-note.js` are copies from dugwdn/wdn-website `tools/join-note/` (README there, ADR-155); never edit them here. When an account is made they save the city, region and country the connection was in, how the person found the site and the first page they opened, then ask "What made you join?" once (`/api/why`; the answers are `WHYS` in `functions/_lib/auth.js`). One row in `join_notes`, deleted with the account; it shows in Doug's daily new-account email. The privacy page says so. Apply `migrations/0003_join_notes.sql` to the live database: until then nothing is saved and sign-in works as before.

Since 2026-12-29 (ADR-176 in dugwdn/wdn-website) the question has two text boxes, "In your own words" and "How did you find us?". For a member's first 7 days it also adds up how long each page was in use (never in Europe, with Global Privacy Control, or for a profile that says 13 to 17). The new tables make themselves on first use; no migration. `self-heal.js` is a copy from dugwdn/wdn-website `tools/site-standard/self-heal/` (README there; never edit it here): it loads first on every page, loads an out-of-date page again once, and reports failures without names to webdesignnerd.com/hq/api/site-error. The privacy page says both.

- **Designed emails (2026-12-27):** reply emails are drawn by `functions/_lib/reply-email.js`. `functions/_lib/letter.js` is the shared email look copied unchanged from dugwdn/wdn-website `tools/site-standard/email/`; never edit the copy. Every email also carries its plain words, and only those wait in `mail_queue`. The name on top is typed, because AOL and other mail apps block pictures. Replies go to `hello@webdesignnerd.com` (`REPLY_TO`), since mcueastereggs.com cannot receive mail. Only a person's first email from us asks for a short reply; `mail_queue` tells whether it is the first.
- **Reply emails need a yes, and blocked words are judged whole (2026-12-27, ADR-022):** `functions/_lib/alerts.js` and `words.js`, the same files as in Credible Theories (`worker/`): change both. New tables `reply_confirms` and `mail_counts` make themselves on first use.
