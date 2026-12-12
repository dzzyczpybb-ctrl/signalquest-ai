# SignalQuest AI — Development Plan (v2)

> Approved by the founder on 2026-12-10. Current status is in `PROGRESS.md`.

## Context
Turn the existing Next.js 16.5 starter (which also holds an untracked practice chatbot) into **SignalQuest AI**: a decision-support app that helps small neighborhood service businesses choose, run and measure marketing experiments. Source of truth: the v0.6 PRD, UI/UX, Visual Design and TRD (Dec 10, 2026) plus the palette and dashboard visuals. The founder approved the architecture, scope, phases and roadmap. This v2 adds the founder's nine revisions (marked **[R1]–[R9]**).

| Decision | Outcome |
|---|---|
| Scope | v0.6 staging: full core loop first. Discovery, street map, multi-agent AI and QR stay on the roadmap, and the schema and architecture are designed for them now |
| Chatbot | Archive to `archive/practice-chatbot`, verify it, inspect for secrets, then remove it from `main` |
| Value model | 30-day ranking default. One-time vs recurring handled separately. Lifetime/CAC/payback/1-3-6-12-month projections labeled as estimates |
| Timeline | Target ~2 weeks for core MVP. **Quality, accuracy and security outrank the date [R9]** |
| Demo | Two isolated no-login workspaces: Trash-can (founder's real figures, labeled) and Lawn care (labeled "Simulated") |
| Mentor gate | Defaults built and marked *pending mentor review*. Configurable, versioned engine |
| Auth | Supabase email/password now. Google OAuth-ready, added post-MVP |
| Preview | Vercel + separate Supabase dev project, access-protected. Free tiers only after verification |

## Working rules (all phases)
- **Phase gates [R7]:** at the end of each phase I stop and report: completed functionality, actual test results (commands + pass/fail), remaining issues and risks, and the next phase. **I wait for your approval before starting the next phase.**
- **External services [R5]:** before creating any account, enabling any provider or deploying, I check the provider's official pricing, terms, eligibility (incl. age/commercial-use rules), free-tier limits and data-retention policy. I record the findings with source links and the check date in `DECISIONS.md`, present a short summary, and wait for your approval. You create the accounts and enter all secret values yourself.
- **Secrets:** never read, print or commit `.env*` values. Before **every** commit: review `git diff --cached`, and scan staged content for key patterns (`sk_`, `gsk_`, `eyJ`, `service_role`, `API_KEY=`, `SECRET`, private keys). Only `.env.example` (names, no values) is committed.
- **Design [R6]:** only brand tokens (no ad-hoc colours). Type scale 30/20/15px, Geist. 8px buttons ≥44px tall, 12px cards, 16–24px spacing, minimal shadows, visible focus. Labels plus icons, never colour alone. Every page is checked in the browser pane at 375 / 768 / 1280px against `docs/reference/visuals`, with loading, empty, error and no-test states included.
- **Docs [R8]:** `CLAUDE.md` (concise: product rules, commands, conventions, doc map; imports `@AGENTS.md`), `docs/PROGRESS.md` (done / in progress / issues / next, updated every phase), `docs/DECISIONS.md` (dated entries with status *Accepted* / *Pending mentor review* / *Superseded*), and `docs/reference/` (original v0.6 docs, unmodified). The original zip is also committed in `Reference Documents/`.
- **Truthfulness:** nothing is reported as working unless it was run. Git checkpoint commit at the end of each phase.
- **Priority if time runs short [R9]:** (1) engine accuracy, (2) a polished, fully functional demo, (3) secure real accounts, (4) deployment. Deployment happens only after the security checklist passes, even if that's after the program ends.

---

## Phase 0: Archive & clean foundation
**Archive the chatbot safely [R4]**
1. Record the current state: `git status`, and the hash of each chatbot file (`git hash-object`).
2. `git switch -c archive/practice-chatbot`. Stage **only** `app/chatbot/page.tsx`, `app/api/chatbot/route.ts` and `app/about/page.tsx`. No env files, no `Reference Documents/`, no unrelated edits (`app/page.tsx`, `package*.json` stay unstaged).
3. Inspect `git diff --cached --stat` and the full `git diff --cached`. Run the secret-pattern scan. Confirm the chatbot route contains no keys (verified: it calls local Ollama with no credentials).
4. Commit, then verify: `git ls-tree -r archive/practice-chatbot --name-only` lists all three files, and the blob hashes match step 1.
5. `git switch main`. Git removes the now-tracked archive files from the working tree. Confirm they're gone from `main`, confirm `git show archive/practice-chatbot:app/chatbot/page.tsx` still works, and confirm the unrelated uncommitted changes survived.
6. Note: the archive branch is local only. I'll recommend (not do) pushing it to a private remote once you choose one.

**Clean up `main`**
7. Remove the template SVGs in `public/` and the template content in `app/page.tsx`. `npm uninstall groq-sdk` after confirming with `grep` that nothing imports it (the chatbot used Ollama via `fetch`). Re-add only if Groq is approved in roadmap C.
8. Commit the original zip plus extracted, unmodified docs and visuals in `docs/reference/`. Add `CLAUDE.md`, `PROGRESS.md`, `DECISIONS.md` (seeded with all decisions so far), `.env.example`, `!.env.example` in `.gitignore`, and a rewritten `README.md`.
9. `globals.css`: brand tokens via Tailwind v4 `@theme`. Remove dark mode and the Arial override. Update metadata.
10. Install `zod`, `lucide-react`, and dev `vitest`.

**Done when:** lint and build pass (this confirms the Tailwind turbopack loader), the archive is verified, the secret scan is clean, and docs are in place. → **Report and wait for approval.**

## Phase 1: Calculation engine (pure TypeScript, `lib/engine/`)
**Economics model [R1]:** a business has two plan types, each optional:
- *One-time:* job price and direct cost per job → `c_once`. This is counted **once**: no monthly multiplication, so 1/3/6/12-month projections stay flat after the first job. (Repeat one-time bookings aren't assumed. A future optional "expected repeat jobs" field would be a separate, labeled assumption.)
- *Recurring:* revenue and direct cost per billing cycle, normalized to monthly (weekly / biweekly / monthly / quarterly supported) → `c_month`, plus expected retention `R` months (owner estimate; null = unknown → projections beyond month 1 show "needs retention estimate").
- Mix: expected share `s` of new customers on recurring plans (owner estimate, default from history when available).
- **30-day ranking value** per customer = `s × c_month + (1 − s) × c_once`. A one-time customer contributes once and a recurring one contributes one month.
- **Horizon h projection** = `N × [s × c_month × min(h, R) + (1 − s) × c_once] − spend − extra costs`. CAC = spend ÷ customers (null at 0). Payback months for recurring = ceil(acquisition cost per customer ÷ `c_month`). For one-time it's "recovered at first job" or "not recovered".
- The `min(h, R)` expected-months approximation is documented. A churn-curve model is a later, mentor-reviewed option. Retention-adjusted *ranking* exists behind a config flag, **off** by default.

**Ranking (`rank.ts`):** validate → exclude with reasons (invalid, over budget, base over capacity, over loss limit; high case over capacity is flagged) → sort by base 30-day net, then low-case net, then lower spend, then stable id → `test | no_test`, plus an optional evidence-gathering option (cheapest feasible, labeled not profitable). Zero-customer exposure and low-case loss are always shown.

**Learning (`learning.ts`) [R2]:** Gamma–Poisson update of "customers per unit of exposure" per business and channel. The owner's low/base/high becomes a weak prior. A result is used **only if all of these hold**:
- the experiment is `completed` and the result is `final` (no drafts, no cancelled or running experiments)
- `paying_customers` is known (not null)
- exposure is known and > 0 (flyers: households reached; digital: $ spent; referrals: offers made)
- attribution method is `promo_code`, `qr` or `asked_customer` (`estimate`/`other` excluded by default)
- the experiment ran for the full measurement period, or its actual dates are recorded

The UI shows "used N results, excluded M (reasons)". Updated estimates are **suggestions** the owner can accept or edit. They never silently overwrite inputs. With fewer than 2 qualifying results the prior dominates, and the UI says the evidence is limited. All of this is recorded in `DECISIONS.md` and `MENTOR_SUMMARY.md` as *pending mentor review*.

**Tests (Vitest):** every TRD edge case. One-time projections identical at 1/3/6/12. Recurring capped at R. Unknown retention. Mixed share. The dashboard example ($55 / −$15). Learning excludes drafts, cancelled runs, unknown exposure and estimate-attributed results.

**Deliverables:** `config.ts` and `RULE_VERSION` stored in every snapshot, plus `docs/MENTOR_SUMMARY.md` (one page). → **Report and wait.**

## Phase 2: UI system + demo workspaces
- `components/ui/` (Button, Card, Field with an "Unknown" toggle, MoneyInput in cents, Badge: Estimate / Actual / Demo / Simulated / Pending review, Alert, EmptyState, Skeleton, Stat). App shell: desktop sidebar (Dashboard, Neighborhood Explorer, Experiment Lab, Results & History, Settings), mobile nav with a quick "Log results" action. Landing page.
- Shared feature components: Dashboard (main action first), Neighborhoods, Experiment Lab (≤3 candidates, guided estimate helper), Recommendation (ranked, excluded with reasons, no-test, one-time vs recurring projections), Plan (frozen forecast, promo code), Log results (draft/final, unknowns, exposure, attribution), History (forecast vs actual, learning suggestions).
- Demo at `app/demo/[workspace]` with state in `localStorage` behind `DemoStore` (resettable, never touches the DB).
  - **Trash-can:** I send an intake checklist (plans, prices, direct costs, recurring share, retention, marketing spend, past campaigns with exposure and results). Figures are rounded with your approval and labeled "Illustrative — based on founder's business". Gaps become labeled assumptions.
  - **Lawn care:** labeled "Simulated".
- **Done when:** the full loop works in both workspaces and passes the design check at all three widths. → **Report and wait.**

## Phase 3: Accounts & persistence
- **[R5] check first:** Supabase pricing, terms and eligibility, plus free-tier limits (e.g., project pausing) → your approval → you create the dev project and paste keys into `.env.local`.
- Deps: `@supabase/supabase-js`, `@supabase/ssr`, `server-only`, and the `supabase` CLI as a dev dependency (no Docker needed; migrations are pushed to the hosted dev project).
- `proxy.ts` (session refresh and optimistic redirects), `lib/dal/` (server-side authorization checks), RLS as the final enforcement. Auth UI streams behind `<Suspense>` (cacheComponents).
- Auth: sign up with email confirmation, sign in, sign out, reset, `auth/callback` (PKCE, reused by Google later), account and data deletion (the service-role key is used only in a `server-only` module).
- Migrations:
  - `businesses` (owner_id unique; one-time and recurring economics; recurring share; retention; capacity; budget; loss limit; period)
  - `neighborhoods` (origin, source, geo id, geometry jsonb, households: future-ready)
  - `recommendations`
  - `experiments` (immutable `forecast_snapshot` via trigger; one planned/running per business via partial unique index)
  - `experiment_results` (draft/final, nullable metrics, exposure, attribution, unique `idempotency_key`)
  - `sharing_consent`
  - `rate_limits`
  - **CHECK constraints** (non-negative cents, 0 ≤ share ≤ 1, valid status transitions). Future tables come as new migrations.
- Server Actions with **Zod validation on every input**. Generic error messages to users, details only in server logs (no secrets or PII logged).
- **Done when:** an automated two-account isolation test passes on every table (anonymous, owner A and owner B can't cross-read or write). → **Report and wait.**

## Phase 4: Security hardening & private preview [R3]
**Security checklist: all must pass before any deploy**
1. **Preview gate:** `proxy.ts` requires `PREVIEW_ACCESS_CODE` (server env), with a constant-time comparison, a signed httpOnly / Secure / SameSite=Lax cookie with expiry, rate-limited attempts, coverage of every route including the demo and API, and `X-Robots-Tag: noindex`. Vercel's built-in protection is also evaluated under [R5].
2. **Rate limiting:** Postgres-backed `check_rate_limit` function (works on serverless) on the gate, auth actions and all mutations. Supabase Auth's built-in limits are confirmed in its settings.
3. **Validation:** Zod on the server for every action and route, plus DB constraints. No trust in client-calculated values: the server recomputes rankings and snapshots.
4. **Isolation:** RLS on all tables, the isolation test re-run against the preview database, demo data never in the DB, and separate dev and prod projects.
5. **Credentials:** service role only in `server-only` modules, only `NEXT_PUBLIC_` values in the browser bundle (verified by grepping the build output), secret scan of the git history, and env values entered by you in Vercel.
6. **Headers:** CSP, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` via `next.config.ts`.
7. **Dependencies and advisors:** `npm audit` reviewed, Supabase security advisor clean, plus a final security review pass over the diff.

Also in this phase:
- Playwright E2E (demo loop plus real-account loop, desktop and mobile). I'll ask first because of the browser download.
- Accessibility and contrast checks.
- **[R5]** Vercel check → your approval → deploy. Local dev stays the backup.

**Done when:** every checklist item passes and your mentor can use the gated preview. → **Final MVP report.**

---

## Post-MVP roadmap (each milestone needs your approval and an [R5] check)
- **A.** Google OAuth, prod Supabase project, broader rate limits.
- **B.** Neighborhood discovery (Census ZCTA/ACS/TIGERweb, deterministic scoring, no household inference), MapLibre map with licensed tiles, street-segment coverage with a list alternative.
- **C.** AI adapter (mock + Groq after review): research agent (cited, 30-day cache, untrusted-text handling), explainer, strategy proposer. Neighborhood logic = B. Zod-validated outputs, timeouts, retries, per-business cost caps, explicit "Generate recommendation".
- **D.** QR: opaque tokens, `/c/[token]`, aggregate daily scans, rate limits. Scans kept separate from customers.
- **E.** Retention-adjusted ranking (if mentor approves), simulation baselines, owner interviews, pilots.

## Folder structure
```
app/(marketing)/  app/(auth)/{login,signup,reset}/  app/auth/callback/  app/preview-access/
app/(app)/{dashboard,onboarding,neighborhoods,lab,recommendation,experiments/[id],experiments/[id]/log,history,settings}/
app/demo/[workspace]/   proxy.ts
components/{ui,shell,features/*}   lib/{engine,demo,dal,supabase,validation,security,format}/
supabase/migrations/   tests/{engine,rls,e2e}/
docs/{reference/,PROGRESS.md,DECISIONS.md,MENTOR_SUMMARY.md}   Reference Documents/*.zip   CLAUDE.md   .env.example
```

## Costs (to be verified under [R5] before any signup)
MVP: $0/mo on free tiers if terms allow a private preview. Pilot: roughly Supabase Pro ~$25/mo plus Vercel Pro ~$20/mo, AI likely under $10/mo with caps.

## Verification
Every phase: `npm run lint`, `npm run build`, `npx vitest run`, a secret scan before commits, and actual results quoted in the phase report. Phase 2+: browser-pane design checks at 375/768/1280. Phase 3+: RLS isolation suite. Phase 4: the full security checklist and Playwright E2E.

## Inputs needed from you
Approval at each phase gate. Business figures (Phase 2). Supabase project (Phase 3, after [R5]). Vercel account and preview access code (Phase 4, after [R5]). Mentor review of `MENTOR_SUMMARY.md`.
