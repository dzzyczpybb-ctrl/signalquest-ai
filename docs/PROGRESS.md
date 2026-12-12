# Progress

**Last updated:** 2026-12-12

**Now:** Phase 0 complete, waiting for founder approval to start Phase 1.

**Next step:** Phase 1 in `PLAN.md`: build the calculation engine in `lib/engine/` with Vitest tests, then write `docs/MENTOR_SUMMARY.md`.

| Phase | Status |
|---|---|
| 0. Archive and clean foundation | Done 2026-12-12 |
| 1. Calculation engine | Not started |
| 2. Interface and demo workspaces | Not started |
| 3. Accounts and database | Not started |
| 4. Security hardening and private preview | Not started |

## Phase 0: done

- Practice chatbot archived on `archive/practice-chatbot`. All three files verified identical by git hash, then removed from `main`.
- Template page, template images and unused `groq-sdk` removed.
- Brand tokens, Geist font and page metadata in place. Dark mode removed.
- Reference documents extracted unmodified to `docs/reference/`; original zip kept.
- Installed `zod`, `lucide-react` and `vitest`.

Checks run: `npm run lint` pass, `npm run build` pass, `npm audit` 0 vulnerabilities. Home page checked at 375, 768 and 1280px with no overflow. `/chatbot`, `/about` and `/api/chatbot` return 404.

## Open issues

- No git remote, so the project and the chatbot archive exist only on this computer.
- `npm test` has no tests to run until Phase 1.
- The home page is a placeholder and the favicon is still the Next.js default. Both are replaced in Phase 2.
- Calculation defaults C1 to C6 in `DECISIONS.md` are pending mentor review.

## Needed from the founder

- Phase 2: trash-can cleaning figures (checklist to come).
- Phase 3: Supabase project, after the provider check.
- Phase 4: Vercel account and preview access code, after the provider check.
