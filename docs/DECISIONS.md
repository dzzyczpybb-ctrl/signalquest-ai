# Decisions

Status: **Accepted** (founder approved) · **Pending mentor review** (built as a default, not validated) · **Pending founder confirmation** · **Superseded**

## Product

| # | Date | Decision | Why | Status |
|---|---|---|---|---|
| P1 | 2026-12-10 | Build the core loop first. Discovery, street map, AI agents and QR follow in later milestones, and the data model allows for them now. | Gets something usable and testable soonest. | Accepted |
| P2 | 2026-12-10 | Two no-login demo workspaces: trash-can cleaning (founder's real figures, labeled illustrative) and lawn care (labeled simulated). | Credible, and shows the tool generalizes. Nothing invented is presented as real. | Accepted |
| P3 | 2026-12-10 | Handle one-time and recurring customers separately. One-time contribution is counted once. | Multiplying one-time revenue over months would overstate profit. | Accepted |
| P4 | 2026-12-10 | If time runs short: engine accuracy, then demo, then accounts, then deployment. | Accuracy and security outrank the two-week target. | Accepted |

## Calculation rules

| # | Date | Decision | Why | Status |
|---|---|---|---|---|
| C1 | 2026-12-10 | Rank by estimated contribution over 30 days. | Conservative default from the PRD. | Pending mentor review |
| C2 | 2026-12-10 | Show 1, 3, 6 and 12-month projections, lifetime contribution and payback as labeled estimates that do not affect ranking. | 30 days undervalues subscription customers, but longer horizons rest on guesses. | Pending mentor review |
| C3 | 2026-12-10 | Expected months retained = the smaller of the horizon and the owner's retention estimate. | Simple and explainable. A churn curve may replace it. | Pending mentor review |
| C4 | 2026-12-10 | The loss limit is optional. Zero-customer exposure and low-case loss are always shown. | Owners see the downside even without a limit. | Pending mentor review |
| C5 | 2026-12-10 | Update estimates with a Gamma-Poisson (Bayesian) method, per business and channel. | Works with small samples and gives honest ranges. | Pending mentor review |
| C6 | 2026-12-10 | Learn only from completed experiments with a final result, known paying customers, known exposure above zero and reliable attribution. | Unreliable results would corrupt later estimates. | Pending mentor review |
| C7 | 2026-12-10 | Updated estimates are suggestions the owner accepts or edits. | The owner keeps control. | Accepted |
| C8 | 2026-12-12 | The budget is compared with marketing spend only. Extra costs still count in net contribution and losses. | The setting is called a marketing budget. | Pending mentor review |
| C9 | 2026-12-12 | The loss limit is compared with the worst loss across zero customers and the low, base and high cases. | The low case alone rests on a guess, so a limit based on it could be broken. | Pending mentor review |
| C10 | 2026-12-12 | Suggested low, base and high are percentiles of likely customer *counts*, not of the average rate as first planned. | Percentiles of the rate leave out ordinary luck, so the range would look too certain. | Pending mentor review |
| C11 | 2026-12-12 | The owner's estimate counts for at most two planned campaigns, and less when the range is wide. A zero estimate is treated as 0.5. | Keeps guesses from drowning out results, and lets evidence move a zero. | Pending mentor review |
| C12 | 2026-12-12 | Extra costs are charged once. Ongoing travel belongs in direct cost. | Otherwise long projections would leave out repeated costs. Phase 2 forms must explain this. | Pending mentor review |
| C13 | 2026-12-12 | Payback uses the full test cost per customer, including extra costs. CAC uses marketing spend only, as the PRD defines it. | Payback should not ignore real costs. | Pending mentor review |
| C14 | 2026-12-12 | A third outcome, `incomplete`, is returned when inputs are missing or invalid. | Saying "no test" when we lack information would be false advice. | Pending founder confirmation |
| C15 | 2026-12-12 | The estimate helper sets low to half and high to double the likely value. The screen says so. | Gives owners with no history a starting range. It is a rule of thumb, not evidence. | Pending mentor review |
| C16 | 2026-12-12 | When an owner accepts a suggestion, their original estimate is kept and later learning starts from it. | Otherwise the same results would be counted twice. | Pending mentor review |

## Technical

| # | Date | Decision | Why | Status |
|---|---|---|---|---|
| T1 | 2026-12-10 | Build engine and demo before accounts. This differs from the TRD stage order. | The demo works without a backend, which protects the program deadline. | Accepted |
| T2 | 2026-12-10 | Supabase email/password first, Google sign-in after the MVP. | Less setup. The callback route is shared. | Accepted |
| T3 | 2026-12-10 | The preview sits behind an access code. An unlisted URL is not enough. | Founder requirement. | Accepted |
| T4 | 2026-12-12 | Practice chatbot archived on the local branch `archive/practice-chatbot` and removed from `main`. | The files had never been committed, so deletion would have been permanent. | Accepted |
| T5 | 2026-12-12 | Removed `groq-sdk`. | Nothing imported it. Re-add only if Groq is approved. | Accepted |
| T6 | 2026-12-12 | `@types/node` moved from 20 to 24. | Vitest 5 requires 22 or newer. 24 is the long-term support line. | Accepted |
| T7 | 2026-12-12 | Retention-adjusted ranking is one setting, `rankingHorizonMonths` (default 1). | Can be switched on later without new code. Off until the mentor approves. | Accepted |
| T8 | 2026-12-12 | Demo and real accounts share the same screens. Only where data is saved differs. | One set of screens to build and test. | Accepted |
| T9 | 2026-12-12 | One planned or running test at a time. Finished results cannot be edited. | Overlapping tests make it unclear what caused a sale, and editable results would undermine learning. | Pending founder confirmation |
| T10 | 2026-12-12 | The database enforces ownership, one active experiment, allowed status changes and frozen forecasts and final results, not just the app. | A bug in the app can't expose or rewrite data. | Pending founder confirmation |
| T11 | 2026-12-12 | The Supabase secret key gets no access to business tables. It is used only to delete accounts. | Limits the damage if it ever leaks. | Pending founder confirmation |
| T12 | 2026-12-12 | Left out of the first migration: map and source columns (added with neighborhood discovery) and `rate_limits` (added with the Phase 4 limits). One result per experiment replaces the planned `idempotency_key`. | Nothing uses them yet, and adding them later is simple. | Pending founder confirmation |
| T13 | 2026-12-13 | Changing a password always needs an emailed link, even when signed in. Deleting an account needs the password. | A borrowed, signed-in device isn't enough to take over or delete an account. | Pending founder confirmation |
| T14 | 2026-12-13 | Passwords need at least 10 characters, with no symbol rules. | Length matters more than symbols, and it is easier to remember. | Pending founder confirmation |
| T15 | 2026-12-13 | Session cookies can't be read by scripts in the browser. | Nothing in the browser needs them, so a script flaw can't steal a session. | Pending founder confirmation |
| T16 | 2026-12-13 | The sharing choice is stored but unused. The screen says nothing is shared, and that we will ask again first. | Nobody can properly agree to something that doesn't exist yet. | Pending founder confirmation |
| T17 | 2026-12-13 | Moved the interactive map from roadmap milestone B into Phase 4, starting with Irvine. Automatic suggestions, street-by-street logging and other cities stay on the roadmap. | Founder request. | Accepted |
| T18 | 2026-12-13 | Map data is stored in the app as files instead of coming from a map company. Streets cover Irvine only; the rest of the country shows state outlines. | No cost, no account, works in the demo, and no visitor's location goes to an outside service. | Pending founder confirmation |
| T19 | 2026-12-13 | Neighborhoods are groups of Census blocks around OpenStreetMap names, with major roads as barriers. Edges are approximate and the screen says so. `scripts/build-irvine-map.py` repeats the whole process. | The city's own boundaries can't be used (see below). | Pending founder confirmation |
| T20 | 2026-12-13 | "Homes reached" counts flyers only, and shares are shown as "up to". | Referral offers and ad views aren't homes, and repeat visits can count a home twice. | Pending founder confirmation |
| T21 | 2026-12-13 | One shared access code opens the private preview for 14 days per browser. Online, a missing or short code keeps everyone out. Changing the code cancels every pass. Only built scripts and styles, which hold no data, are outside it. | Simple for a mentor, and a setup mistake closes the site instead of opening it. | Pending founder confirmation |
| T22 | 2026-12-13 | Limits on repeated tries are counted in our own database (`lib/security/rate-limit.ts`). Addresses and emails are scrambled first. If counting fails, the answer is no. The secret key now does two jobs: deleting accounts (T11) and counting tries. | Supabase counts all our visitors as one, because they reach it through our server. | Table approved by the founder; the numbers are pending confirmation |
| T23 | 2026-12-13 | Not done yet: passing each visitor's address to Supabase. Until then its shared limit (about 150 sign-ins and session refreshes per 5 minutes, 30 at once) covers all users together. | Fine for a few testers behind the code. Turn on [IP address forwarding](https://supabase.com/docs/guides/auth/rate-limits) before a pilot. | Pending founder confirmation |
| T24 | 2026-12-13 | Pages may load things only from this site, but scripts written inside a page are allowed (`'unsafe-inline'`). | The stricter rule needs every page built fresh for every visit, which Next.js says doesn't work with its pre-built pages. React escapes everything owners type, sessions can't be read by scripts, and nothing can be sent to another site. Look again before a public launch. | Pending founder confirmation |
| T25 | 2026-12-13 | Added Playwright (free, developer only) to test the finished build in the Chrome and Safari engines. | Founder approved. | Accepted |
| T26 | 2026-12-13 | New look: white and gray with one blue accent (`#2451e6`), plus dark mode. This replaces the teal palette and the light-only rule in the v0.6 visual design. Screens are now called Areas, Compare tests and Results. | The founder found the green look like a game and asked for something a major company would ship. Approved from `docs/mockups/company-look.html`. | Accepted |
| T27 | 2026-12-13 | The what-if sliders run the same engine and limits as a real comparison, save nothing, and move the low and high cases along with the likely one. | One set of rules, so the sliders can never disagree with a recommendation. | Accepted |
| T28 | 2026-12-13 | Block height on the 3D maps shows 2020 home counts and is exaggerated so differences can be seen. The maps always say that taller means more homes. | It's a picture of size, not a score or a recommendation. | Accepted |
| T29 | 2026-12-13 | Owners can mark the streets they covered, in the trash-can demo first. The word is "covered". Progress counts streets, not homes, and leaves out main roads and private drives. A long street counts as one. Marks never change an area's status, a ranking or any money, and no street shows customer numbers. Real accounts wait for approval of a database addition. | Founder request; moves street-by-street logging forward from T17. Customers on one street could point to a household. | Accepted |
| T30 | 2026-12-13 | Covered streets are saved in real accounts and shown in both demos. The new table holds only the street and the day, at most 5,000 per business, and only its owner can read or change it. | Founder approved the database addition. Irvine has 3,658 streets. | Accepted |
| T31 | 2026-12-14 | Tests can be set up one step at a time (idea, area, size, guess, check), in both demos first. Eleven marketing ideas from public guides, each mapped to referrals, flyers or digital ads, so the engine, learning and database rules stay the same. "Plan it for me" fills in every step from rules, not AI. Before an idea is chosen, the engine ranks the three good first ideas and picks one, or the cheapest way to learn. The chosen idea is kept in the frozen forecast. Real accounts keep the old Compare page until the founder approves. | Founder said starting a test was confusing and asked for more ideas and a plan made for them. | Accepted |
| T32 | 2026-12-14 | Starting numbers for each idea name their source or say they're our assumption. Where we found no reliable figure, we assumed cautious rates: 1 in 100 homes reached by a flyer gets in touch, 0.5 for yard signs, 0.2 for an HOA newsletter, 10 or 20 in 100 for referrals, $40 per enquiry for Nextdoor and Facebook ads, and 3 in 10 of those who get in touch sign up (5 in 10 when referred). Low and high are half and double, as in "Help me estimate". Past results replace these when there are some. Not checked: a "$50 door hangers made $15,000" story and "a percent or two" response rate, so they aren't used. | Never invent data. Guides are mostly from companies that sell marketing. | Pending mentor review |
| T33 | 2026-12-14 | Logging in the demos uses big + and − counters for new customers and homes or offers, with everything else optional. Finishing asks three questions: how many customers, how you know, and whether it went as planned. When the owner confirms each customer paid the usual price, revenue and direct costs are worked out from the prices frozen in the plan by the engine (`takingsAtUsualPrices`): one-time jobs once, regular customers for one month. Owners who offer both plans give the real split. Results lead with a plain answer, and the full numbers fold away. The detailed form stays one click away, and real accounts keep it until the founder approves. | Founder said logging was confusing and full of numbers. Confirmed prices are the owner's own figures, not a guess. | Accepted |
| T34 | 2026-12-14 | Checked the app against five well-known ways small apps get hurt, from a reel the founder shared. **Open database** (CVE-2025-48757, Lovable apps whose Supabase tables had no row-level security): every table has it, the `private` schema is closed to the internet, and `npm run test:isolation` passed 60 of 60. **Surprise hosting bills** (Netlify, about $104,500 after an attack, Feb 2024, waived) and **runaway cloud costs** (Milkie Way, about $72,000 in hours on Google Cloud, 2020, waived): the app runs only on this Mac, uses no pay-per-use service, Supabase Free and Vercel Hobby stop rather than bill (see the checks above), and no AI is connected. Any paid plan later must have a spend cap on. **Accessibility lawsuits** (Seyfarth Shaw: 3,117 federal website suits in 2025): the app follows the design rules and is checked by hand, but has no automatic scanner. Adding one (`@axe-core/playwright`) needs the founder's yes, because it's a new package. **Texting law** (TCPA): the app sends no texts. The "Friends and family" idea now says to message each person yourself, and a free tip warns against bulk ad texts without written consent (fines up to $1,500 a text, per the FDIC exam manual). This is general information, not legal advice. | Founder asked to "fix this" after the reel. | Accepted |
| T35 | 2026-12-14 | Added `@axe-core/playwright` 4.14.1 (with `axe-core`), a test-only package, pinned exactly. Checked 2026-12-14: made by Deque, MPL-2.0 license (free, commercial use allowed, we don't change its files), no account or cost, `npm audit` found 0 problems, and it never ships in the app. `tests/e2e/accessibility.spec.ts` scans 14 pages plus a test that's planned, logged, on the detailed form and finished, in light and dark, in every browser, against WCAG 2.2 A and AA. It found one kind of problem, now fixed: the search box and the phone bar's "Home" were named differently for screen readers than on screen, so voice control couldn't find them by the words shown. Automatic scans catch only part of the problems, so the checks by hand still apply. | Founder approved adding axe after T34. | Accepted |
| T36 | 2026-12-14 | From two reels the founder shared (only the captions could be read; the videos couldn't be watched). **Looking AI-made:** checked the screens against common tells from design write-ups (default gradients, glass effects, emoji, buzzwords, sparkle icons, identical icon cards). None of the gradients, glass, emoji or buzzwords. Fixed three: the home page's four icon cards became a plain numbered list under a heading that states the answer; the sparkle icon on "Plan it for me" was removed, because it suggests AI and that feature is plain rules; and table dashes now read "Not finished yet" to screen readers, with "Unknown" written out in the detailed tables. Geist is a common default font, but it's in the approved look, so it stays unless the founder wants a change. **Motion:** page changes fade up, setup steps slide the way you move, buttons give slightly when pressed, counters pop when tapped, saved messages rise in, the look switch's icon turns, and the result dot glides from the likely forecast to the real result. Built with React's `ViewTransition` (in `template.tsx` files, per the Next.js guide) and CSS. No new packages. Everything stops for people whose device asks for reduced motion, which a browser test checks. | Founder asked to fix the AI look and add the transitions "where you can". | Accepted |
| T37 | 2026-12-14 | **Compared tests sit side by side.** The founder found the results page confusing because each test's details were stacked one under another, so comparing meant scrolling back and forth. Now, under the range bars, a table puts every ranked test in its own column, best first, with the same rows across: total cost, likely new customers, likely 30-day net, low and high cases, the loss if nobody signs up, break-even, marketing per customer, payback, the 12-month estimate and any warnings. Each column ends with its own plan button. The recommended column is shaded and also labeled "Recommended", so meaning never rests on color. On phones the row names stay put and the table scrolls sideways, with two tests in view. The full low, likely and high tables for each test moved into one closed section, "Every number for each test". No math changed. | Founder asked for the tests side by side on one screen instead of clicking between them. | Accepted |

## External services

Before any signup, record pricing, terms, eligibility, free-tier limits and data handling here, with source links and the date checked.

### Supabase (database and sign-in): checked 2026-12-12, approved by the founder for development with made-up accounts only

Approved 2026-12-12: free plan for development, plus `@supabase/supabase-js`, `@supabase/ssr`, `server-only` and the `supabase` CLI. Anything more needs a new approval.

| Topic | Finding | Source |
|---|---|---|
| Price | Free plan $0. Pro from $25/month with a spend cap on by default. The pages read don't say whether the free plan needs a card. | [Pricing](https://supabase.com/pricing) |
| Free limits | 2 active projects, 500 MB database, 50,000 monthly users, 5 GB egress, 1-day logs. | [Pricing](https://supabase.com/pricing) |
| Backups | None on Free. Daily for 7 days on Pro. | [Pricing](https://supabase.com/pricing) |
| Pausing | Free projects pause after about 7 days of low activity, with an email warning first. Restorable for 1 year. | [Project pausing](https://supabase.com/docs/guides/platform/free-project-pausing) |
| Age | The terms state no minimum age. The user must have the "right, power, and authority" to agree. The privacy policy says the service is not for children under 13. | [Terms](https://supabase.com/terms), [Privacy](https://supabase.com/privacy) |
| Permitted use | Business or professional use, including developing and testing apps, not consumer use (3e). Nothing found that bars commercial use of the free plan. | [Terms](https://supabase.com/terms) |
| Disputes | Binding arbitration and a class-action and jury waiver. New customers can opt out of arbitration by email within 30 days (13b). | [Terms](https://supabase.com/terms) |
| Data | The customer owns its data, and it is not used to train AI without written consent (8b). The terms set no deadline for deleting customer data after an account closes. | [Terms](https://supabase.com/terms) |
| Sign-in email | Built-in email is for testing: 2 messages an hour, sent only to members of the Supabase project team. Real users need a separate email provider. | [Auth SMTP](https://supabase.com/docs/guides/auth/auth-smtp) |
| Leaked-password check | Pro only. | [Password security](https://supabase.com/docs/guides/auth/password-security) |
| Keys | Use publishable and secret keys. Legacy `anon` and `service_role` keys are being retired in early 2027. | [API keys](https://supabase.com/docs/guides/api/api-keys) |
| Table access | Tables are no longer exposed automatically on new projects. Each migration must include explicit grants as well as row-level security. | [Changelog](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically) |
| Server checks | Protect pages with `getClaims()`. Never trust `getSession()` on the server. | [Next.js setup](https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=nextjs) |

The terms page showed no last-updated date when read. Read it again before real customers use the app.

Recommendation: use the Free plan for development with made-up accounts only. Before a pilot with real businesses, move to Pro for backups and no pausing, and choose an email provider after a separate check.

### Vercel (hosting the private preview): checked 2026-12-13, free plan chosen by the founder for the mentor preview

| Topic | Finding | Source |
|---|---|---|
| Price | Hobby $0. Pro $20/month with a $20 usage credit. A Pro trial lasts 14 days, needs no card by the page's wording, and returns to Hobby. Whether Hobby sign-up asks for a card isn't stated. | [Pricing](https://vercel.com/pricing), [Trials](https://vercel.com/docs/plans/pro-plan/trials) |
| Going over | Hobby isn't billed. The feature stops until 30 days have passed, or the site is paused. Pro charges for extra use, with a $200 default budget that can be changed. | [Hobby](https://vercel.com/docs/plans/hobby), [Pricing](https://vercel.com/pricing) |
| Hobby limits | 100 GB transfer, 1 million function calls, 4 CPU hours, 100 deployments a day, 1 hour of logs. | [Hobby](https://vercel.com/docs/plans/hobby) |
| Age | At least 16, stated in both the terms and the privacy notice. | [Terms](https://vercel.com/legal/terms) (1), [Privacy](https://vercel.com/legal/privacy-policy) |
| Permitted use | Hobby is for "personal or non-commercial use" only (4), and Vercel may remove a Hobby site without notice. None of the pages read defines "commercial". | [Terms](https://vercel.com/legal/terms) |
| AI training | Hobby and trial projects are used to train AI by default, including code. It can be turned off in Team Settings, Data Preferences, but only for the future. Paid Pro is off by default. | [Terms](https://vercel.com/legal/terms) (3), [March 2026 changes](https://vercel.com/changelog/updates-to-terms-of-service-march-2026) |
| Disputes | Arbitration and a class-action waiver. New users can opt out by email within 30 days. Read from a summary of the page, so check section 23 before relying on it. | [Terms](https://vercel.com/legal/terms) |
| Privacy of the site | Hobby can require a Vercel sign-in to view. Vercel's own password page is Pro only, $20/month per project. Our access code covers this at no cost. | [Deployment protection](https://vercel.com/docs/deployment-protection) |
| Secrets | Encrypted when stored. Values saved as Secret can't be read back. | [Environment variables](https://vercel.com/docs/environment-variables) |
| Uploading | Works from this folder without GitHub. `.env.local`, `.env.*.local`, `.git` and `node_modules` are skipped, but a plain `.env` is not, and `.gitignore` rules may not apply. | [Build features](https://vercel.com/docs/builds/build-features), [Ignoring files](https://vercel.com/docs/deployments/vercel-ignore) |
| Fit | Runs Node 26. Hobby allows one region; Cleveland (`cle1`) is closest to our database in Ohio. | [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [Regions](https://vercel.com/docs/functions/configuring-functions/region) |

Recommendation: Hobby for a preview that only the mentor and the founder open, with no payments, real customers or real business data. That is our reading of "non-commercial", not Vercel's confirmation. Move to Pro before any real business uses it.

The founder confirmed on 2026-12-13 that they meet the age rule. Before the first upload: the founder creates the account, turns off AI training and enters every secret value. `.vercelignore` allows only the files the app needs. The site finds its own address from Vercel, which needs "Enable access to System Environment Variables" ticked in the project. Deploying still needs a separate yes.

### Map data and library: checked 2026-12-13

| Source | Finding | Used? |
|---|---|---|
| City of Irvine map data | Public to view, but the city's policy allows non-commercial use only and no copying to other sites without written permission. [Policy](https://cityofirvine.gov/sites/default/files/legacy-documents/city-of-irvine-full-website-and-app-policy-2026.pdf) | No. Asking the city for permission is an option. |
| U.S. Census blocks, 2020 home counts, city and state outlines | No copyright; free to reuse. They ask to be cited and not shown as endorsing the product. [TIGER/Line terms](https://www2.census.gov/geo/pdfs/maps-data/data/tiger/tgrshp2026/TGRSHP2026_TechDoc_Ch1.pdf) | Yes |
| OpenStreetMap names, streets, parks, water | Open Database License: commercial use is fine with visible credit, and data we derive from it must be offered under the same license. `public/map/LICENSE.txt` does this. [License](https://www.openstreetmap.org/copyright) | Yes |
| OpenStreetMap's own map servers | Access can be withdrawn at any time, with a specific warning for commercial services. [Policy](https://operations.osmfoundation.org/policies/tiles/) | No |
| OpenFreeMap (hosted streets for the whole country) | Free, no key, commercial use allowed. No guarantee it stays up, and whoever adds it to an app must be 18 or older. [Terms](https://openfreemap.org/tos/) | Not now. An option for other cities if the founder meets the age rule. |
| `maplibre-gl` | Open-source map library, BSD-3-Clause, free. | Yes |

Checks: the blocks used add up to 119,215 homes and 307,670 people, and the neighborhoods cover 100.0% of the city outline. Not checked: whether each edge matches what residents would say. The founder should review the names and edges.

Limits: home counts are from 2020 and include apartments, which often don't have their own bins. Counts by building type need a free Census API key, so that needs the founder to sign up.
