@AGENTS.md

# SignalQuest AI

Decision-support web app that helps small neighborhood service businesses (trash-can cleaning first) choose, run and measure marketing experiments. Not a chatbot, ad platform or CRM.

## Start here
1. `docs/PROGRESS.md`: current state and exact next step.
2. `docs/PLAN.md`: approved plan. Read only the phase you are working on.
3. `docs/DECISIONS.md`: what was decided, why, and what is pending mentor review.
4. `docs/reference/`: original v0.6 PRD, UI/UX, visual design and TRD. Never edit. Open only what the task needs.

If documents conflict: `DECISIONS.md`, then `PLAN.md`, then `docs/reference/`.

## Commands
`npm run dev` · `npm run lint` · `npm run build` · `npm test` (Vitest) · `npm run check:supabase` (checks `.env.local` without printing values) · `npm run check:search` (checks the Tavily key the same way; `-- --live` tries one search) · `npm run test:isolation` (two-account security test; uses the development database and cleans up) · `npm run test:e2e` (builds, then tests in real browser engines; same database, cleans up) · `npm run check:live -- <https address>` (attacks the online preview) · `npm run test:account` (made-up account for trying the app)

## Product rules
- Deterministic TypeScript in `lib/engine/` does all financial math and ranking. AI may research, propose and explain; it never changes a number or a rank.
- Never invent business data, results or sources. Label every value as estimate, actual, illustrative or simulated.
- Money is integer cents. Unknown is `null`, never 0.
- One-time customer contribution is counted once. Never multiply it across months.
- Always show downside risk. The owner makes the final decision.
- No household-level data, resident names or customer PII.
- Demo data never touches the database.

## Working rules
- Finish a phase, report (done, actual test output, issues, next), then wait for the founder's approval.
- Ask before accounts, costs, deployments, destructive operations or scope changes. Check official pricing, terms and eligibility first and log them in `DECISIONS.md`.
- Never read, print or commit `.env*` values. Review and secret-scan `git diff --cached` before each commit.
- Claim something works only after running it.
- At phase end update `PROGRESS.md` and `DECISIONS.md`, commit, and tell the founder it is safe to `/clear`.
- Explain decisions in plain language and challenge weak assumptions.

## Design
Approved reference: `docs/mockups/company-look.html`. White and gray with one blue accent, plus a dark mode the visitor picks (kept in the browser, never in a cookie). Use only the tokens in `app/globals.css`, and give every new color a dark value: `tests/look.test.ts` checks both. Text on an accent button is `text-surface`, not white. Geist; text sizes `text-hero` (36px), `text-title` (30px), `text-section` (20px), `text-body` (15px). Headings state the answer. Buttons at least 44px high with `rounded-button` (8px); cards `rounded-card` (12px). Visible focus. Never convey meaning by color alone. Printing is always light. Check pages at 375, 768 and 1280px, in both modes.
