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

## External services

None approved or created yet. Before any signup, record pricing, terms, eligibility, free-tier limits and data handling here, with source links and the date checked.
