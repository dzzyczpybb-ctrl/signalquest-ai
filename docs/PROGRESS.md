# Progress

**Last updated:** 2026-12-12

**Now:** Phase 2 complete, waiting for founder approval to start Phase 3.

**Next step:** Phase 3 in `PLAN.md`. Start with the Supabase check (pricing, terms, eligibility, free-tier limits), log it in `DECISIONS.md`, and get approval before anyone creates an account.

| Phase | Status |
|---|---|
| 0. Archive and clean foundation | Done 2026-12-12 |
| 1. Calculation engine | Done 2026-12-12 |
| 2. Interface and demo workspaces | Done 2026-12-12, except the founder's real figures |
| 3. Accounts and database | Not started |
| 4. Security hardening and private preview | Not started |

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

- **The trash-can demo uses placeholder figures.** Replace `lib/demo/trash-can.ts` and the label in `lib/demo/workspaces.ts` when the founder sends real ones.
- **The project folder is synced by iCloud Drive**, which creates stray copies named like `file 2.ts` inside `node_modules` and `.next`. They break type checking. Deleting the copies fixes it; moving the project out of Documents prevents it.
- No git remote, so there is no proper backup of the history or the chatbot archive.
- Calculation defaults C1 to C6, C8 to C13, C15 and C16 in `DECISIONS.md` are pending mentor review. C14 and T9 need the founder's confirmation.
- An unknown demo address shows the "can't find that page" screen but returns status 200, because the page streams. Harmless.

## Needed from the founder

- Trash-can cleaning figures: prices and billing, direct cost per job, share of customers who are recurring, months they stay, marketing spend, capacity, and past campaigns with reach and results.
- Phase 3: Supabase project, after the provider check.
- Phase 4: Vercel account and preview access code, after the provider check.
