# SignalQuest AI — Technical Requirements

Version 0.6 | December 10, 2026 | Development draft

## 1. Purpose and stack
Build a reliable web app that helps small residential service businesses choose, run and measure profitable local marketing experiments. Start with trash-can cleaning; expand after validation.

| Component | Choice |
|---|---|
| Application | Existing Next.js App Router project, TypeScript, Tailwind CSS |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth: email/password and Google sign-in |
| AI | Server-side provider adapter; Groq is the proposed provider, contingent on permitted access and review |
| Map | Provider-supported interactive map with licensed street and area data; MapLibre or equivalent to be evaluated |
| Research | Approved search API and public geographic data, including Census ACS where appropriate |
| Development | VS Code, Claude Code, Git; Codex optionally for independent review |
| Hosting | Managed Next.js-compatible hosting; private preview first, production provider and budget to be approved |

Do not recreate the existing project unnecessarily. Inspect dependencies and preserve the practice chatbot separately. Verify the installed versions from package.json rather than assuming the newest release.

## 2. Application architecture

```text
Owner / browser
       |
Next.js pages and server-side API routes
       |
       +-- Supabase Auth and PostgreSQL
       +-- Neighborhood discovery and map service
       +-- Research and strategy orchestrator
       |     +-- Neighborhood agent
       |     +-- Research agent
       |     +-- Strategy agent
       |     +-- Learning / explanation agent
       +-- Deterministic recommendation engine
       |
Save recommendation -> run experiment -> record results -> update estimates
```

Use one application and one database initially. Agents are separate, narrowly scoped server-side tasks, not four separately trained models or four deployed servers. The orchestrator passes validated inputs and structured outputs between them. Use parallel calls only for independent tasks, with bounded retries, timeouts and a request cost limit. Do not expose service credentials to the browser. Core comparison, logging and saved results must work even when AI or external research is unavailable.

## 3. Data model

| Table / entity | Essential information |
|---|---|
| businesses | Owner ID, business name, service type, service area, budget, currency, contribution inputs, capacity |
| neighborhoods | Business ID, name, source geographic ID or polygon, manual/automatic origin, aggregate counts |
| street_coverage | Business ID, zone/street segment ID, date, activity, households reached as aggregate counts |
| experiments | Business ID, channel, zone, status, dates, planned budget, assumptions, forecast snapshot, rule version |
| experiment_results | Experiment ID, logging period, actual spend, leads, paying customers, revenue, direct and extra costs, attribution method |
| campaign_links | Experiment ID, random campaign token, approved destination, active status |
| scan_counts | Campaign ID, aggregate scan counts by day (not customer identities) |
| research_sources | Source URL, publisher, geography, metric, period, retrieved date, expiry and provenance |
| recommendations | Business ID, input snapshot, candidate ranking, reasons, uncertainty, sources, rule/model version |
| sharing_consent | Business ID, consent status, scope and timestamps |

Use UUIDs, timestamps, constraints, foreign keys and indexes. Use integer cents or fixed-precision decimals for money. Unknown values are null, not zero. Preserve forecast snapshots and separate observed results. Enable row-level security on all exposed private tables: only the authenticated owner can access their business and related records. Enforce one business per account initially. Never use a privileged database key in the browser. Use migrations and test isolation between two accounts.

## 4. Neighborhood discovery and mapping
- Owner enters a service area using ZIP code and radius, then selects or names neighborhoods. Core: manual areas. Expansion: automatically suggest nearby areas from licensed geographic data and relevant business inputs; allow edits, manual addition, exclusion and owner notes based on local knowledge. Manual areas use the same recommendation engine.
- Geographic data may use census tracts/block groups and licensed street geometry. Census geographies are not always named neighborhoods; disclose the boundary source and approximate nature of any estimate.
- Use a map to mark street segments as unvisited or marketed and display aggregate reach, spending and observed outcomes. Manual logging is always available even without a map provider.
- Never store individual home/customer addresses, resident names or household-level profiles for the MVP. Do not infer a household's income or behavior from area demographics. Use service relevance, travel cost, housing counts and observed outcomes.
- First release: compare up to three selected neighborhoods per experiment session. Map and automatic discovery can be added after the core workflow; named manual zones are the fallback. Select map/geocoder vendors only after checking their terms, quotas and attribution requirements.

## 5. Recommendation and learning engine

The agents gather evidence, suggest candidate experiments and explain results. Ordinary TypeScript code validates, calculates and ranks options. Agents cannot override the financial rules, fabricate conversion estimates or claim certainty.

For a consistent measurement period (proposed: 30 days):
- Contribution per customer = revenue minus direct variable costs, excluding extra costs counted separately.
- Estimated net contribution = expected new customers × contribution per customer − marketing spend − incremental extra service/travel costs.
- CAC = marketing spend / new paying customers; unavailable if zero customers.
- Break-even customers = ceiling((marketing spend + extra costs) / contribution per customer), if contribution is positive.

Compare up to three candidate experiments (referrals, flyers and digital ads). Display low/base/high assumptions and results. Reject over-budget, invalid or capacity-infeasible options and those exceeding an owner-set loss limit. The base case must fit known capacity; flag any higher scenario that would exceed capacity. Rank remaining options by base contribution, then better downside, then lower spend. Recommend no test or a small evidence-gathering test for owner approval when evidence is weak; never promise profitability. Any evidence-gathering option must respect the budget and loss limit and must not be labeled a profitable recommendation.

Start with the owner's historical results, relevant verified research and explicit low/base/high assumptions. Use comparable observed campaign records to update estimates, with transparent smoothing or uncertainty ranges approved by the mentor. Use verified published sources only for relevant facts; a demographic metric is not a conversion-rate forecast. Cross-business learning is opt-in and deferred until sufficient comparable, de-identified data exists; no raw cross-account records are shared. A trained ML model is a later experiment, not an MVP dependency.

## 6. Research and campaign tracking
Research records include source, publication/data period, retrieval date, units and limitations. Cache public research with provider-permitted expiry (proposed 30 days, adjusted by source); refresh on demand or when stale. Treat retrieved text as untrusted data, never instructions. Validate agent outputs against a schema; separate facts from assumptions. If research fails, show what is missing and continue with user inputs.

Owners save one planned experiment, run it themselves, and log activity at the end of a shift or campaign. Track planned, running, completed and cancelled states. Save forecasts before execution. Update computed statistics after logging; generate a fresh AI recommendation only when requested.

Manual logging is required. Add unique campaign QR codes and approved landing links once the core loop works. Track scan events separately from leads and verified paying customers; scans may repeat and are not conversions. Use opaque tokens, rate limits and aggregate counts. No tracking of individual visitors or unnecessary device data. Flyer/referral/ad text may be suggested for owner review; no automated outreach or paid-ad launching.

## 7. Security, deployment and reliability
- Require sign-in for private pages and mutations. Check authorization and validate inputs on the server and database. Support sign-out, recovery and account/data deletion.
- Store secrets in ignored server-side environment configuration; never log keys, include them in prompts, or ship them to the browser. Verify provider eligibility and costs before integration; use a mock adapter when access is unavailable.
- Rate-limit expensive AI, research and public campaign requests. Set timeouts, bounded retries and spend caps; show clear loading/error states. Prevent double-submission and duplicate result records.
- Keep demo data isolated and visibly identified. Do not send private business records to external models beyond necessary, authorized fields. No customer PII in the MVP. Review provider retention and privacy settings before a pilot.
- Deploy a private preview using separate development and production data; no public launch or live customer collection until security tests pass and the owner approves. Use Git checkpoints and never commit credentials.

## 8. Implementation order and acceptance tests

| Stage | Definition of done |
|---|---|
| 1. Foundation | Existing app runs; dashboard, onboarding and navigation match the design; authentication and private data access pass |
| 2. Core engine | Manual neighborhoods, budget, candidate tests and a reproducible ranked recommendation; no-test path works |
| 3. Results | Save plan and original forecast; log actual spending and results; compare forecast with observed contribution |
| 4. Map and AI | Licensed map/discovery, coverage logging, cached research and agent explanations with graceful fallback |
| 5. Pilot | QR campaign tracking if time allows; mobile, error, privacy and calculation tests; mentor review |

Test empty inputs, zero customers, negative contribution, over-budget tests, capacity limits, stale evidence, failed AI calls, duplicate submissions, account isolation and mobile layout. Test held-out simulated scenarios against random eligible, cheapest eligible and highest historical response baselines; record net contribution, losses and budget violations. Label simulations and do not claim real-world superiority until owner pilots support it.

## 9. Open decisions before coding
- Confirm exact map/geocoding and search providers, approved AI access, hosting and monthly cost limits.
- Confirm the 30-day period, loss-limit defaults, statistical smoothing and data eligibility thresholds with mentor.
- The PRD, UI/UX and visual design now include Neighborhood Explorer, street coverage, research evidence and QR tracking as staged features. Confirm the release sequence and review the final implementation plan with the mentor.
- Keep one business, one active experiment and three candidates as the initial scope. Broader automation, employee roles, individual-house tracking and trained ML are not part of the first release.

## Reference documentation
- Next.js route handlers: https://nextjs.org/docs/app/getting-started/route-handlers
- Next.js environment variables: https://nextjs.org/docs/app/guides/environment-variables
- Supabase Next.js integration: https://supabase.com/docs/guides/getting-started/quickstarts/nextjs
- Supabase row-level security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Census ACS data API: https://www.census.gov/programs-surveys/acs/data/data-via-api.html
- OpenStreetMap service policies (evaluate before selecting a provider): https://operations.osmfoundation.org/policies/

This specification is a proposed implementation blueprint, not evidence that the product has been built or validated. Read all four version 0.6 documents together. The founder approved the recommended product directions; provider selection, measurement period, statistical method, cost limits and detailed implementation remain open. Ask the founder/mentor to resolve these before implementing dependent features. Do not use the practice chatbot as product architecture.
