# Progress

**Last updated:** 2026-12-12

**Now:** Phase 1 complete, waiting for founder approval to start Phase 2.

**Next step:** Phase 2 in `PLAN.md`. Start by sending the founder the trash-can figures checklist, then build the interface components and the two demo workspaces on top of `lib/engine`.

| Phase | Status |
|---|---|
| 0. Archive and clean foundation | Done 2026-12-12 |
| 1. Calculation engine | Done 2026-12-12 |
| 2. Interface and demo workspaces | Not started |
| 3. Accounts and database | Not started |
| 4. Security hardening and private preview | Not started |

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

- No git remote, so the project and the chatbot archive exist only on this computer.
- The home page is a placeholder and the favicon is still the Next.js default. Both are replaced in Phase 2.
- Calculation defaults C1 to C6 and C8 to C13 in `DECISIONS.md` are pending mentor review. C14 needs the founder's confirmation.
- The engine does not yet compare a forecast with actual profit. Add that in Phase 2 for Results & History.
- The forms must explain that extra costs are one-off and ongoing travel belongs in direct cost (C12).

## Needed from the founder

- Phase 2: trash-can cleaning figures (checklist to come).
- Phase 3: Supabase project, after the provider check.
- Phase 4: Vercel account and preview access code, after the provider check.
