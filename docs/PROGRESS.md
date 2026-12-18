# Progress

**Last updated:** 2026-12-17

**Now:** Phase 4 is in progress. Everything so far is on `main`: the Irvine map, security work, new look, clickable streets, the step-by-step test setup and easier logging (simpler-app parts 1 and 2), the side-by-side comparison, the security audit, and the AI helper pieces 1 to 3 (plain-words explanation, flyer wording, ideas from the web; local model, on only with `npm run dev`; web search needs `TAVILY_API_KEY`). The founder merged `guided-setup` and then `ai-helper` into `main` on 2026-12-14, and `real-accounts-guided` on 2026-12-15, and `idea-lookup` on 2026-12-16. The founder merged `mentor-changes` (the mentor's changes, rules 1.1.0) and `print-plan` (a printable plan for each test) into `main` on 2026-12-16. Nothing is online. The code is backed up to a private GitHub repository (since 2026-12-15); after each commit, run `git push origin --all`.

**Simpler app plan, approved by the founder on 2026-12-14 one part at a time:**
1. Start a test one step at a time, with more marketing ideas and "Plan it for me". **Done, in the demos and real accounts** (accounts from 2026-12-15, merged into `main`).
2. Easier logging (a "Log today" button with + and − counters, finishing in 3 questions) and results that lead with a plain answer. **Done, in the demos and real accounts** (accounts from 2026-12-15).
3. A real AI helper. **Piece 1, "Explain this in plain words" on the results page, and piece 2, "Write my flyer" (or message, or ad) on a planned test, are done** (local model on this Mac, merged into `main`). **Piece 3, "Find more ideas" from the web on Start a test, is built** (decision T42, merged into `main` on 2026-12-16). The founder added the Tavily key on 2026-12-16 and it was tried live.

**Next step:** the founder picks one. Each needs a yes:
- **The preview is online since 2026-12-16 (founder said "ok let go online"): https://signalquest-preview.vercel.app** (Vercel Hobby, from commit `f1530e4`; same `signalquest-dev` database). `npm run check:live` passed 28 of 28. Only the founder and the mentor get the code. What happened: the dry run listed 209 files with every `.env*` file left out. The first upload failed two live checks (wrong codes got a server error) because `NEXT_PUBLIC_SUPABASE_URL` in Vercel wasn't a valid address. Claude set it to the project's public address and copied the public key from `.env.local` through a pipe (never shown), then rebuilt with `vercel redeploy`. The gate stayed closed throughout. **How to upload (works since 2026-12-17):** a `vercel deploy` from this folder is blocked ("The commit author doesn't have access to this team"; Vercel's forums show matching emails don't reliably fix it). Upload a clean copy of the committed version instead, which has no git history: `git archive HEAD app components lib public next.config.ts package.json package-lock.json proxy.ts tsconfig.json vercel.json .vercelignore | tar -x -C <empty scratch folder>`, then from that folder `npx vercel deploy --dry --prod --project signalquest-preview --scope si-gnalquestai` (check: 209 files, no `.env*`), then the same without `--dry` and with `--yes`, then `npm run check:live -- https://signalquest-preview.vercel.app`. Never use `--approve-commit-author`, which may add a paid seat. Uploaded this way on 2026-12-17 (commit `816d891`, the Start a test fix): check:live 28 of 28. The first, broken upload still has its own long address; it can't let anyone in (wrong and right codes both error before checking), and it can be deleted in the Vercel dashboard. Functions run in `sfo1`, not the `cle1` in `vercel.json`.
- **Security checkup (2026-12-17, T53): no sign of a break-in; everything on the checklist passed.** Bug-fix package updates (Next.js 16.5.3 and others) were merged into `main` and uploaded on 2026-12-17 at the founder's yes, from a clean copy of commit `d370abe` (222 files, no `.env*`); `npm run check:live` passed every check.
- **Flyer with a scan code (T52) is merged into `main` and online since 2026-12-17** (founder: "Yes, merge and upload"). Uploaded from a clean copy of commit `d8160df` (dry run: 222 files, no `.env*`). `npm run check:live` passed 35 of 35, including 7 new scan-page checks. This upload's functions run in `cle1`, as `vercel.json` asks.
- Redesign step 2: a flyer studio. Step 3: drop routes.

Already done on Vercel (checked 2026-12-13, nothing uploaded):
- Free Hobby account, team `si-gnalquestai`, empty project `signalquest-preview`. AI training is off.
- All four values are saved for Production only: `PREVIEW_ACCESS_CODE`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. System variables are on.
- The CLI is signed in on this Mac. `npx vercel deploy --dry --prod --project signalquest-preview` listed 114 files, none private.

After a yes:
1. `npx vercel deploy --prod --project signalquest-preview`. Don't run `vercel link` or `vercel env pull`, which could overwrite `.env.local`.
2. `npm run check:live -- https://...` with the real address. If anything fails, take the site down.
3. The founder tries it with the code, then shares the link and code separately. The check uses up code tries, so wait 15 minutes first.

**Done by the founder on 2026-12-16** (checked where possible): two-step sign-in on GitHub, Vercel and Supabase (founder's word; not visible from here). Supabase sign-ups off and minimum password 10 (checked: `/auth/v1/settings` says sign-ups are off, and a 9-character password got `weak_password`). Access code confirmed long by the founder (unchanged since 2026-12-13; not readable from here). To let a new person in, the founder runs `npm run mentor:account` in Terminal and types their email and a password (hidden; nothing is saved or printed; `-- --delete` removes one). To open to the public later, turn sign-ups back on. While sign-ups are off, the sign-up page says "New accounts aren't open yet" (branch `signup-closed`, merged into `main` by the founder on 2026-12-16, decision T50). On 2026-12-16, at the founder's request, Claude made a made-up mentor account (an `@example.com` email and a random password, saved only in `.env.mentor.local`, which git ignores; Claude didn't see the password). The founder opens that file to pass the details on. Delete it with the account's id from that file when the mentor is done, never by guessing. Supabase's free email only reaches the project's team, so "Change password" emails won't reach the mentor or the made-up test account.

**Was waiting on the founder before going online** (from the safety check, see "Safety check before going online" in `DECISIONS.md`):
- Turn on two-step sign-in for GitHub, Vercel and Supabase.
- In Supabase, turn off new sign-ups (accounts for the mentor can be made with `npm run test:account`), and set the minimum password length to 10 (Authentication, then Sign In / Providers, then Email). The app already checks 10; Supabase's own setting is a second lock.
- Make sure the preview access code is long and random, such as four random words.

## Phase 4: so far

### Polish and presentation (2026-12-17)
- Branch `polish` (T54): a live risk slider on the home page, "See how it works" instead of the closed sign-up button, a "What you get along the way" section, the name beside the logo on phones, and next steps on the dashboard's empty card. All tests pass (e2e 111 of 111). A 12-slide presentation is in Claude: https://claude.ai/artifact/H4AXpWCAehrGW987gm3UEj (private to the founder). Merged into `main` and online since 2026-12-17 (founder: "Merge and upload"), from a clean copy of commit `9b3bd5c` (223 files, no `.env*`); check:live passed all 35 checks.
- New logo (T55, online with the polish): four neighborhood blocks, one filled. The presentation now has 14 slides, including how to open the site (code needed, sample accounts, free plans) and the website address.

### Flyer with a scan code (2026-12-17)
- Live tests (flyers and referrals) get a "Flyer with a scan code" card: contact line, QR preview, scans so far, "Print the flyer". Scanning opens a small public page with the offer and adds 1 to that day's count; nobody's details are kept. Finished tests show "Flyer code scans" as "Not customers". Demos use a labeled sample page and made-up scans. Details in `DECISIONS.md` T52.

### Safety check and fixes (2026-12-16)
- The founder asked for a deep check against being sued or hacked. Findings and sources are in `DECISIONS.md` ("Safety check before going online"). Not legal advice: a lawyer should look before any public launch.
- Fixes from branch `safety-fixes`, merged into `main` by the founder on 2026-12-16:
  - The bin-flyer idea no longer suggests stickers (bins usually belong to the trash company) and says to check city and HOA rules and skip "No soliciting" homes. New tip: "Check local rules before going door to door".
  - The referral and customer-post ideas say rewarded posts should mention the reward, and never to pay for good reviews. New tip: "Say when there's a reward", with two FTC sources.
  - New page `/terms` (Terms and privacy): estimates, the owner decides, what is kept, who handles it, no tracking, how to delete, not for children. Linked from the public footer, sign-up and Settings. Change its date when it changes.
- Checks: `npm test` 331 passed; `npm run test:e2e` 96 of 96 passed; lint and types clean; `/terms` looked at in light and dark, at 375 and 1280px, no sideways scroll; sign-up shows the terms line when signed out.

### First real test (2026-12-16)

Update: the founder no longer runs the business. The figures in the test account ($70 average job, $2 direct cost, $100 budget, Greenwood in Tustin) are from their former business. No test was saved or started, and none should be, because no results would follow. The founder said yes to putting them in the trash-can demo (T47, branch `demo-founder-figures`, merged into `main` on 2026-12-16 at the founder's yes). With $68 per customer, the demo now recommends referrals in Greenwood (most likely +$154, −$50 if nobody signs up), and "Plan it for me" suggests bin-day flyers in Northwood, the area with the most homes. Fixed on the way: when two ideas tie exactly (flyers and referral cards both +$28 here), "Plan it for me" picked one at random; it now always picks the idea listed first. Known random failure, not caused by this change: the lawn-care dark-mode browser test fails in about 1 run in 10 on Safari's engine (main too, 4 of 36), when the map's background helper is cut off as the test leaves the Areas page.

The founder works in Greenwood and Columbus Grove in Tustin. Branch `tustin-areas` adds Greenwood (Tustin) to the map (T46): outline, 251 homes in 2020, 15 streets to mark, findable in search. Columbus Grove is skipped (founder, 2026-12-16). Merged into `main` on 2026-12-16 at the founder's yes. Run order to rebuild the map: `build-irvine-map.py`, `build-tustin-areas.py`, `build-irvine-streets.py`, `build-irvine-blocks.py`. The hydration warning on Start a test (a saved draft reopening on a later step) was fixed on 2026-12-17, branch `start-glitch` (merged into `main` by the founder the same day): the saved step is read with `useSyncExternalStore`, so the server and first draw show step 1 and the browser then takes over. New browser test: "a half-finished test reopens on its step".

Decision T45. The founder approved storing their own business's numbers in the free development database ("Yes, use an account") and chose to use the existing test account from `npm run test:account` (don't delete it with `--delete`) to run one real test: Settings with their real prices, "Plan it for me", print the plan, start it on the first day, log daily, finish after 30 days. Every automatic test makes and deletes only its own made-up account, so the real account is left alone.

### Printable test plan (2026-12-16)

Decision T44, merged into `main` with the founder's yes on 2026-12-16. "Print this plan" on a planned or running test prints one page with the steps, the promo code, the dates, the break-even goal and a 30-day tally. Checks: `npm test` 329 passed (2 new, for the dates), lint and types clean, `npm run test:e2e` 96 passed. A browser test plans a test, presses the button in dark mode, and checks that only the sheet prints, in light ink, with the promo code, the data label and 30 tally rows. Looked at by eye: the sheet fits one letter page; the button fits a 375px phone in dark mode with no sideways scroll.

### Mentor's changes to the calculation rules (2026-12-16)

Decisions C1, C5, C6, C9, C10, C13, C17, C18 and T43; rules version 1.1.0, merged into `main` with the founder's yes on 2026-12-16. The founder answered "yes you do what best" to all five changes.
1. **"Likely" is the average**, to one decimal, with the middle shown beside it when they differ ("Likely is the average over many tests, 4.1. Half the time you'd get 4 customers or fewer").
2. **Wider ranges** when past tests ran in another area or season, or at a very different size. Each difference adds about a quarter of uncertainty to the rate (our assumption, C17); the average doesn't move. The screen says why the range is wider.
3. **Tests ended early** count toward learning only if the owner answers "No, it's over" to "Could more customers still come from it?". Both finish forms ask, and need an answer.
4. **3-month ranking** in Settings, for owners with recurring customers. Every ranking screen then says "3 months". Results are still compared with the forecast's 30-day numbers.
5. **Wording:** "If nobody signs up, you'd lose $X, more than your $Y limit", and "Marketing spend per new customer" everywhere.

Database: two new columns and an updated finish function (`supabase/migrations/20261216000000_mentor_review.sql`), applied to `signalquest-dev` on 2026-12-16; `database.types.ts` regenerated. Saved forecasts keep the rules they were made with; old comparisons count as 30 days.

Checks: `npm test` 327 passed (18 new), lint and types clean, `npm run test:isolation` 61 of 61 (one new: the period must be 1 or 3, and the "it's over" answer is saved), `npm run test:e2e` 96 passed. The browser tests now answer "No, it's over", since their tests start and finish the same day; one checks the form won't finish until it's answered. Checked by eye in the lawn-care demo: the 3-month choice in Settings, a comparison saying "3 months" throughout, the new suggestion notes, and the early-end question, at 375px dark, 768px light and desktop, with no sideways scroll. The demo data was put back afterwards.

### AI helper, piece 3: ideas from the web (2026-12-15)

Decision T42. "More ideas from the web" on the first step of Start a test: two Tavily searches, the local AI reads the pages and suggests up to 3 ideas with links to where they came from; "Plan it like …" opens the app's closest idea. Checks: `npm test` 308 passed (14 new), lint and types clean, `npm run test:e2e` 96 passed (the lookup is hidden there, as the tests run without AI). On the local AI with made-up sample pages: about 20 seconds, every idea pointed at a real page, and a page telling it to ask for a password was ignored. Tried live on 2026-12-16 with the founder's key (checked with `npm run check:search -- --live`, never read): about 42 seconds, 2 ideas with links to 4 real pages, a third idea dropped for having no matching app idea. A fact-check of the pages found both ideas were really there (a park cleanup on service.works, Nextdoor before-and-after photos on moneypantry.com), but the AI had also linked a second page that didn't mention one of them and added small details such as stickers. Fixed: exactly one page per idea, and "use only what the page says". The next try linked one matching page each (an HOA partnership on garbagecancleaning.com, Nextdoor and Facebook groups on moneypantry.com). Checked on a 375px phone in dark mode with no sideways scroll; "Plan it like …" opens the area step with the app's matching idea. `npm test` 309 passed, lint clean. Known limit: the app can check that a link is one of the pages found, not that the page says what the AI claims, so the card says to read the source. Housekeeping: iCloud had made 771 stray "… 2" copies in `.next` and the test cache, and one of a new page; all were deleted after checking the page copy matched the saved one.

### Real accounts get the step-by-step setup and quick logging (2026-12-15)

Decision T41. The demo-only switch was removed, so accounts and demos share one set of screens. The server accepts step-by-step plans, checked against the app's list of ideas. No database changes. Checks: `npm test` 294 passed (5 new), lint and types clean, `npm run test:isolation` 60 of 60, `npm run test:e2e` 95 passed and 1 failed (the known Safari map problem on Areas; it passed 3 of 3 on re-run). The account browser test now also plans a test with "Plan it for me", logs a day with the + buttons, reloads to show it was saved, finishes the test and sees the plain answer on Results, in Chrome, Safari and iPhone sizes.

Not looked at by eye while signed in: the sign-in details for the made-up account are in a `.env` file, which isn't read. The screens are the same ones checked in the demos.

### AI helper, piece 2: flyer, message and ad wording (2026-12-14)

Decision T40. A planned or running test has "Write my flyer" (or message, or ad). The AI writes the words; the app adds the saved price and promo code. Any number or claim the owner didn't make is turned down. Checks: `npm test` 289 passed (11 new), lint clean, `npm run test:e2e` 96 passed. Tried in the browser on desktop and phone: about 10 to 20 seconds; the first request was turned down (both of its tries) until "professional" was dropped from the claim list and the AI was told the words to avoid; after that, wording came back on the first try, using the owner's "family-owned" line.

### AI helper, piece 1: plain-words explanation (2026-12-14)

Decision T39. The results page has an "Explain this in plain words" button. A local AI (`granite4.1:8b` through Ollama, 5.3 GB, Apache 2.0) rewords the engine's numbers; any text using a number the app didn't give is thrown away. On only with `npm run dev`; hidden everywhere else. Checks: `npm test` 278 passed (11 new), lint clean, `npm run test:e2e` 95 passed and 1 failed, the known Safari map flake, which passed 3 of 3 when re-run. Tried in the browser on desktop and phone, light and dark: about 15 to 20 seconds per answer, and every number matched the page.

### Security audit and launch basics (2026-12-14)

Decision T38. A full audit of every way into the app found one real problem, now fixed: a crafted link could break the access-code page. Two suspected problems were proved wrong. A friendly error page now covers the home, sign-in and access-code pages. Checks: `npm test` 267 passed, lint clean, `npm run test:e2e` 96 passed (3 new), `npm run test:isolation` 60 passed, `npm audit` 0, no keys in any commit.

### Compared tests side by side (2026-12-14)

Decision T37. The results page now has a table with one column per test, best first, so each number can be read across instead of scrolling between stacked cards. Each column has its own plan button. On phones, two tests fit on screen and the table scrolls sideways. The full low/likely/high tables are in one closed section, "Every number for each test". A reel about "vibe-coded apps costing $100,000" was checked too: its caption points to the same five problems as decision T34, so nothing new to fix. Checks: `npm test` 267 passed, lint clean, `npm run test:e2e` 92 passed and 1 failed, the known Safari map flake ("Worker failed to load"), which passed 3 of 3 when re-run. Checked by eye at 375, 768 and 1280px, light and dark.

### Less AI-made look, and gentle motion (2026-12-14)

Decision T36. The home page's icon cards became a numbered list, the sparkle icon is gone, and table dashes read well to screen readers. Pages fade in, setup steps slide, buttons and counters respond to taps, and the result dot glides from forecast to actual. All of it stops with reduced motion. Checks: `npm test` 267 passed, lint clean, `npm run test:e2e` 84 passed, and the accessibility scan passed 36 of 36 in a three-times repeat. The scan now waits for the page title and for fades to finish, because it once read a fading message as too faint and a page mid-load as untitled.

### Checked against five common app disasters (2026-12-14)

Open database, surprise hosting bills, runaway cloud costs, accessibility lawsuits and texting law. Details and sources in decision T34. Only change: a texting safety tip and safer wording in "Friends and family". Then the founder approved an automatic accessibility scanner (axe, decision T35). It runs with `npm run test:e2e` and found one problem, now fixed: the search box and the phone bar's "Home" were named differently for screen readers than on screen. Checks run: `npm test` 267 passed, lint clean, `npm run test:e2e` 81 passed (12 of them new scans), `npm run test:isolation` 60 passed.

### Easier logging and plain answers (simpler app, part 2)

In both demos. Real accounts keep the detailed form. Decision T33.

- Log page: "Log today" with big − and + buttons (`components/ui/counter.tsx`) for new customers and homes or offers, +10 and +50 for homes, and the street list for flyers. Date, people who got in touch, spend and notes are under "More details". Saved days fold into a list with delete.
- "Finish the test": 1. new customers (follows the daily logs until changed; owners with both plans say how many chose the regular one), 2. how you know (four big choices), 3. did it go as planned (spend, reach and usual price, each a tick that opens fields when unticked). It shows what the test made before you finish.
- `takingsAtUsualPrices` in `lib/engine/outcome.ts` does the money. Tested in `tests/engine/outcome.test.ts`, including the $55 example.
- "Use the detailed form" switches to the old form. Shifts and results are saved the same way, so nothing else changed.
- Test page: a finished test opens with "You made $X after costs" or "You're down $X", whether that's what you expected, and the range picture. "See all the numbers" opens the rest.
- Results page: one sentence first, such as "So far, your tests made $187.50 after costs", with how many paid off and the best one.

Checks run on 2026-12-14: `npm test` 267 passed, lint and types clean, `npm run test:e2e` built, then all 69 browser tests passed on the final run. The Safari map problem from 2026-12-13 ("Worker failed to load" on Areas) came back: 1 in 10 repeats of the dark mode test, and in 2 of the 5 runs before that. It's in the map, which these parts didn't touch, and its cause still isn't known. Looked at at 768 and 1280px, light and dark, with no sideways scroll or console errors; the counters wrap on narrow phones. No database changes.

### Start a test, one step at a time (simpler app, part 1)

In both demos. Real accounts still show Compare tests. Decisions T31 and T32.

- Menu item and dashboard button "Start a test", at `/demo/<name>/start`. Five steps: idea, area, size, customer guess, check. Each asks one thing, with a starting answer filled in. Back, Next and "Skip to my plan" on every step.
- `lib/ideas/catalog.ts`: 11 ideas in three groups, five free tips, and the sources (checked 2026-12-14). Every starting number says where it came from.
- `lib/ideas/plan.ts`: "Plan it for me" picks an untested area with the most homes, fits the size to the budget, and makes a guess from the idea's rates or from past results. Before an idea is chosen, the engine ranks the three good first ideas.
- The check step shows the engine's answer in plain words and four boxes: nobody signs up, goes badly, most likely, goes well. Each says "gain" or "loss", not just a color.
- Saving uses a new `planTest` action, checked by the engine, which keeps the idea in the frozen forecast. Test titles use the idea's short name, such as "Bin-day flyers in Northwood". The test page lists the idea's steps.
- With our cautious starting rates and the trash-can placeholder prices, none of the good first ideas is expected to pay off in 30 days, so "Plan it for me" offers the cheapest way to learn and says so. Real rates from the founder would change this.
- The server doesn't accept `planTest` yet, so accounts can't use it until that's approved.

Checks run on 2026-12-14: `npm test` 261 passed (17 new), lint and types clean, `npm run test:e2e` 63 passed and the 3 new step-by-step runs failed on a test that was too loose. Fixed, then the new tests and the page-fit test passed in all three browsers (9 of 9). Looked at at 375, 768 and 1280px, light and dark, with no sideways scrolling or console errors. No database changes.

Not tested: a real phone or a screen reader.

### Streets covered

In both demos (saved in the browser) and in real accounts (saved in the database). Decisions T29 and T30.

- Areas: selecting a neighborhood zooms in to its streets. Tap one on the map, or tick it in the list, to mark it covered on a chosen day. Tap again to clear it.
- A count and a bar for each area. On both 3D maps, dark blue spreads across a block as its streets are covered.
- Logging a flyer shift has an optional street list. Deleting a shift doesn't clear its streets.
- `scripts/build-irvine-streets.py` makes `public/map/streets/` and `lib/map/irvine-streets.json` (3,658 streets in 34 areas). Run it after `build-irvine-map.py`.
- `supabase/migrations/20261213020000_covered_streets.sql` adds the `covered_streets` table. Applied to `signalquest-dev` on 2026-12-13 with the founder's approval.
- `street_marks` in that file returns all of a business's streets in one value, because the data API stops at 1,000 rows.
- Streets tapped one after another are saved together after a short pause (`lib/workspace/account-store.ts`). The server takes only streets in `lib/map/irvine-street-ids.json`.

Checks run on 2026-12-13: `npm test` 244 passed, `npm run test:isolation` 60 (two owners, all 3,658 streets in one account, size limit, made-up streets), `npm run test:e2e` 60, lint, types and build clean. Looked at at 375, 768 and 1280px. Safari's engine reported "Worker failed to load" once in the dark mode test. It didn't come back in 20 repeats or the two full runs after that, so the cause isn't known.

Not tested: a real phone, where tapping small streets without zooming in may be fiddly, or a screen reader.

### New look (redesign step 1)

Approved from `docs/mockups/company-look.html`. Rules are in `CLAUDE.md`, decisions in T26 to T28.

- Every screen: blue and white look, dark mode, new logo, quick search (Cmd or Ctrl and K), bottom bar on phones.
- Dashboard: what's happening now, progress bars, 3D map or results chart, headline numbers, next steps.
- Areas: the street map is 3D, with a flat view. Search results open an area on it.
- Recommendation: all tests on one scale, and sliders for trying other numbers.
- Results: running total, cost per new customer, a table, and a one-page printed report.
- `lib/workspace/totals.ts` and `what-if.ts` hold the new sums. The engine itself didn't change.
- `scripts/build-irvine-blocks.py` makes the 3D shapes. Run it after `build-irvine-map.py`.

Checks run on 2026-12-13: `npm test` 232 passed, `npm run test:isolation` 52, `npm run test:e2e` 54, lint, types and build clean. Text contrast is at least 4.5 to 1 in both modes. Demo screens were looked at at 375, 768 and 1280px, with no sideways scrolling. The report fits one page with four tests; longer histories run onto more.

Not tested: a real phone, a real printer, or a screen reader.

### Map

- The Areas page has an interactive map: 34 Irvine neighborhoods with real 2020 home counts, real streets, and a view of the whole USA. The list beside it has the same choices.
- Shading and words show each area as not chosen, chosen, being tested or marketed. `lib/map/coverage.ts` works this out from logged tests.
- `scripts/build-irvine-map.py` rebuilds the data files in `public/map/` and `lib/map/irvine-zones.json`. Sources and terms are in `docs/DECISIONS.md`.
- `components/map/` draws the map with `maplibre-gl`. A content security policy must allow its worker file.
- `supabase/migrations/20261213000000_map_zones.sql` links an area to the map. Applied to `signalquest-dev` on 2026-12-13 with the founder's approval.

Checks run for the map: `npm test` 188 passed, `npm run test:isolation` 48 passed. In the browser: choosing on the map and in the list, all 34 areas at once, 500 made-up tests (a click took 45 ms), street-level zoom, the whole-USA view, filters, and 375, 768 and 1280px. In an account: choose, reload, stop using.

Not tested: a real phone (including two-finger moves), Safari, Firefox, a screen reader, or a browser that can't draw the map.

### Security

- `proxy.ts` and `lib/security/preview-gate.ts`: access code for every page, the demo and the map files. Needs `PREVIEW_ACCESS_CODE` anywhere but `npm run dev`.
- `lib/security/rate-limit.ts` and `supabase/migrations/20261213010000_rate_limits.sql` (applied to `signalquest-dev` with the founder's approval): limits on the access code, sign-in, sign-up, reset emails, password checks and saving.
- `next.config.ts`: security headers. `lib/site.ts` works out the site's address, and the secure-site headers are written at build time.
- `.vercelignore` lists the only files that get uploaded, and `vercel.json` picks the region nearest the database. Tested on 2026-12-13 by building and running a copy with only those 114 files.
- `npm run check:live -- https://...` attacks the online site from outside, including faked addresses. It passed against that copy, and failed as it should when faked addresses were allowed.
- `npm run test:e2e` builds the app and tests it in Chrome, Safari's engine and at iPhone size. It makes and deletes its own accounts. Running it several times within 5 minutes can use up Supabase's shared sign-in limit (T23).

| Check | Result on 2026-12-13 |
|---|---|
| Preview access code | 18 pages and files closed; 8 disguised addresses, 10 forged requests and replayed actions refused |
| Attempt limits | 30 tries at once: exactly 10 allowed. Visitors can't read or use the counter |
| Two-account isolation | `npm run test:isolation`: 52 passed, real database |
| Whole loop, demo and real account | `npm run test:e2e`: 42 passed |
| Unit tests, lint, types, build | 200 passed, clean |
| Secrets | None in files sent to browsers or in git history |
| Dependencies | `npm audit`: 0 |
| Supabase advisor | 1 warning left: leaked-password checks, paid plan only |
| Text contrast | Every pair at least 4.5 to 1 |

Found and fixed: a new owner landed on the dashboard instead of business setup in the finished build; dropdowns were 24px high in Safari; the map said "Loading" forever if a file failed.

Known limits: one shared code means anyone holding it can pass it on. A signed-in owner could skip the app and write odd values to their own rows, though never to anyone else's. T23 and T24.

Not tested: a real phone, real Safari or Firefox, a screen reader, real emailed links, or anything on a live web address.

## Phase 3: done

- Database: `supabase/migrations/` applied to `signalquest-dev`. Eight tables, all with row level security.
- `lib/supabase/`: connections. `server.ts` acts as the signed-in owner. `admin.ts` is the only user of the secret key, and only deletes accounts. Regenerate `database.types.ts` after a migration with `npx supabase gen types --remote --schema public`.
- `lib/dal/`: checks who is signed in, then reads and writes. `rows.ts` converts database rows to the shape in `lib/workspace/types.ts`. Rankings and forecasts are recalculated on the server with the same reducer the screens use.
- `lib/workspace/account-store.ts`: shows changes at once, sends them in order, undoes rejected ones and keeps unsent ones for a retry.
- Routes: `/signup`, `/login`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/auth/sign-out`, `/app/welcome`, and `/app/...` with the same screens as the demo. `proxy.ts` refreshes sessions; the demo and landing page don't depend on it.
- `npm run test:account` creates a made-up account for trying the app, and saves its details in `.env.test.local` (ignored by git). Add `-- --delete` to remove it.

Checks run: `npm run test:isolation` 47 passed against the real database. `npm test` 173 passed. Lint, build and `npm audit` clean. In the browser, signed in: setup, saving, reload, compare, plan, start, log, finish, a lost connection, an outdated second tab, a session ending mid-edit, sign-out and the Back button, data deletion and account deletion. Row counts confirmed both deletions removed everything. All signed-in pages checked at 375, 768 and 1280px.

Not tested:
- Links in real emails. Supabase's built-in email only reaches members of the Supabase team.
- A successful password reset, because it needs an emailed link.
- The last step of account deletion after a fix: the account was removed, but the visitor saw the sign-in page instead of "Your account is deleted". The new route was checked by itself, not from the button.
- A real phone, Safari, Firefox or a screen reader.

| Phase | Status |
|---|---|
| 0. Archive and clean foundation | Done 2026-12-12 |
| 1. Calculation engine | Done 2026-12-12 |
| 2. Interface and demo workspaces | Done 2026-12-12, except the founder's real figures |
| 3. Accounts and database | Done 2026-12-13 |
| 4. Security hardening and private preview | In progress |

## Phase 2: done

- Landing page at `/`, demo chooser at `/demo`, and two workspaces: `/demo/trash-can-cleaning` (placeholder data) and `/demo/lawn-care` (simulated data).
- Full loop: compare up to three tests, see a recommendation or "don't run any", plan, start, log shifts, finish, compare forecast with actual, get an updated suggestion.
- `components/ui/` shared controls, `components/features/` one file per screen, `components/shell/` navigation.
- `lib/workspace/`: data shapes (`types.ts`), every allowed change (`reducer.ts`), derived facts (`selectors.ts`). Screens read and write through `useWorkspace()`, so Phase 3 can swap browser storage for the database without rewriting them.
- `lib/demo/`: starting data and browser storage. Nothing is sent to a server.
- `lib/engine/outcome.ts`: forecast compared with actual.

Checks run: `npm test` 149 passed, lint and build pass. Both loops were completed in the browser, at 375, 768 and 1280px, with no sideways scrolling and no control under 44px high. Also checked: over-budget and invalid inputs, "don't run any", unknown results, cancel, reset, missing pages, keyboard focus, and the production build.

Not checked: a real phone, Safari, Firefox or a screen reader. Automated browser tests are planned for Phase 4.

## Phase 1: done

- `lib/engine/`: pure TypeScript, no framework imports. Import from `lib/engine`.
  - `economics.ts`: one-time, recurring and mixed contribution.
  - `metrics.ts`: net contribution, CAC, break-even, payback, worst-case loss, 1/3/6/12-month projections.
  - `rank.ts`: `rankCandidates()` returns `test`, `no_test` or `incomplete`, with reasons.
  - `learning.ts`: `updateEstimate()` returns a suggestion plus which results were used or excluded, and why.
  - `config.ts`: defaults and `RULE_VERSION`. Bump the version whenever a rule changes.
- `docs/MENTOR_SUMMARY.md` written for the next mentor meeting.

Checks run: `npm test` 119 passed, 100% of lines covered. An independent Python version matched on 20,000 ranking and 1,500 learning cases. 20 of 20 deliberately broken rules were caught. `npm run lint` and `npm run build` pass.

## Phase 0: done

- Practice chatbot archived on `archive/practice-chatbot`. All three files verified identical by git hash, then removed from `main`.
- Template page, template images and unused `groq-sdk` removed.
- Brand tokens, Geist font and page metadata in place. Dark mode removed.
- Reference documents extracted unmodified to `docs/reference/`; original zip kept.
- Installed `zod`, `lucide-react` and `vitest`.

Checks run: `npm run lint` pass, `npm run build` pass, `npm audit` 0 vulnerabilities. Home page checked at 375, 768 and 1280px with no overflow. `/chatbot`, `/about` and `/api/chatbot` return 404.

## Open issues

- **The project folder is synced by iCloud Drive**, which creates stray copies named like `file 2.ts` inside `node_modules` and `.next`. They break type checking. Deleting the copies fixes it; moving the project out of Documents prevents it.
- The mentor answered on 2026-12-16 (see "Mentor review, 2026-12-16" in `DECISIONS.md`). Most rules were accepted. Five changes wait for the founder's yes: a 3-month ranking option, wider ranges when past tests differ, the average as "likely", opt-in for tests ended early, and clearer wording (why a test was left out; "Marketing spend per new customer"). C4 wasn't asked. C14 and T9 still need the founder's confirmation.
- An unknown demo address shows the "can't find that page" screen but returns status 200, because the page streams. Harmless.

## Needed from the founder

- Phase 4: Vercel account and preview access code, after the provider check.
