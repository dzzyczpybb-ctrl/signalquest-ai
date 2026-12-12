# SignalQuest AI — Product Requirements (PRD)

Version 0.6 | December 10, 2026 | Development draft

## Purpose
SignalQuest AI helps small residential service businesses decide what marketing experiment to run, where to target customers and how much to spend. It uses business data, verified research and campaign results to recommend a measurable, potentially profitable next step.

Start with trash-can cleaning, then expand to lawn care, house cleaning and other neighborhood services after validation. This is a decision-support tool, not an advertising platform or a promise of leads.

## Main features

| Feature | What it does | Stage |
|---|---|---|
| Business setup | Enter service area, customer counts, budget, revenue, costs and capacity. | Core |
| Dashboard | Show next action, budget, active experiment and past results. | Core |
| Neighborhood Explorer | Select or manually enter areas; later automatically suggest nearby neighborhoods and show street-level marketing coverage. Owners can override suggestions and add local knowledge. | Manual: core; map/discovery: expansion |
| Experiment Lab | Compare up to three referral, flyer or digital-ad experiments. | Core |
| Recommendation | Rank eligible experiments by estimated contribution, budget and risk; explain assumptions or recommend no test. | Core |
| Results and learning | Log campaign activity and actual results; update estimates using comparable evidence. | Core |
| Research and AI agents | Retrieve sourced information, propose options and explain calculated rankings. | Expansion |
| Campaign tools | Unique QR links, aggregate scan counts and optional flyer/referral/ad copy for owner review. | Expansion |

## How recommendations work
Use a common measurement period (proposed: 30 days). Each test includes a neighborhood, marketing spend, incremental extra costs and low/base/high customer estimates.

- Contribution per customer = revenue − direct variable costs for that period.
- Estimated net contribution = new customers × contribution per customer − marketing spend − incremental extra service/travel costs (do not double count costs).
- Marketing CAC = marketing spend ÷ new paying customers; unavailable if zero.
- Break-even customers = total test costs ÷ positive contribution per customer, rounded up.

Reject invalid, over-budget or capacity-infeasible tests, and tests exceeding any owner-set loss limit. Rank remaining tests by base contribution, then better downside, then lower spend. Show assumptions, risks and zero-customer cost exposure. If none has positive base contribution, recommend no test; optionally offer a separately labeled, affordable evidence-gathering test for owner approval. The owner chooses what to run.

The mathematical engine controls the ranking; AI supports research, strategy suggestions and explanations. Initial estimates use owner history, relevant verified sources and clearly labeled assumptions. Update statistics from comparable observed results. Shared learning from similar businesses requires explicit consent and sufficient de-identified data; a trained model is a later option.

## MVP scope and priorities
Core: one owner account, one business, up to three selected neighborhoods and three candidate tests per comparison, one active experiment. Save forecasts before execution; log actual spend, leads, paying customers, revenue, direct costs and extra costs. Compare forecasts with observed results. Support draft results and unknown values.

Expansion: automatic neighborhood discovery, interactive street map, cached web research, specialized AI agents and campaign QR codes. Track aggregate reach and street segments, not individual homes or customer identities. QR scans are engagement, not verified sales. Generate new AI recommendations only when requested; update statistics automatically.

Later: multiple businesses, employee roles, multi-campaign budget allocation, trained ML and optional reviewed data imports. Exclude payments, automatic outreach, automatic paid-ad execution, full CRM and route optimization.

## Success and evidence
A business owner can complete setup, compare options, save a plan, run it and record results on mobile or desktop. Test calculations, budget limits, no-test outcomes, errors and saved history. Interview 3–5 owners and compare against simple selection rules in held-out simulations; label demo data. Do not claim proven business outcomes or market superiority without real evidence.

Use the existing Next.js/TypeScript/Tailwind project, with Supabase preferred for database/auth and a cloud AI adapter (Groq proposed, subject to permitted access). See the technical requirements for architecture and unresolved provider choices. The practice chatbot is separate.
