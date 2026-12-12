# SignalQuest AI — UI/UX Requirements

Version 0.6 | December 10, 2026 | Development draft

## User journey
Landing → Demo or sign in → Business setup → Dashboard → Select neighborhoods → Experiment Lab → Compare → Save plan → Log activity/results → Review outcome → Next experiment.

The owner can override suggested areas or reject all experiments. When AI or map data is unavailable, keep manual entry and core calculations available.

## Pages and actions

| Page | What it shows | Main action |
|---|---|---|
| Landing | Purpose and example workflow | Explore demo / sign in |
| Account | Email/password or Google sign-in | Continue |
| Business setup | Service area (ZIP/radius), service type, budget, revenue, costs, capacity | Save workspace |
| Dashboard | Budget, next decision, active plan, recent results | Compare experiments |
| Neighborhood Explorer | Named areas and owner notes; later discovery, interactive map and aggregate coverage | Select/add area; log coverage when available |
| Experiment Lab | Channel, zone, spend, extra costs, low/base/high customer assumptions | Compare |
| Recommendation | Ranked eligible tests, contribution, CAC, break-even, risk, assumptions and sources; excluded tests and no-test explanation | Save plan or edit inputs |
| Experiment plan | Original forecast, dates, measurement method and status; later QR link and draft campaign copy | Start experiment |
| Log activity/results | Shift or campaign totals: spend, aggregate reach, leads, paying customers, revenue and costs; later street coverage and scan counts | Save draft or complete |
| Results & History | Forecast versus observed outcome, campaign history and attribution | Review / plan next test |
| Settings | Business inputs, account, sharing consent and data controls | Save changes |

## Dashboard layout reference

![Proposed dashboard layout with illustrative data](visuals/dashboard-preview.png)

This earlier visual reference shows the style and layout, not the complete updated navigation. Add Neighborhood Explorer to the sidebar. In the example, $35 contribution per customer, $40 marketing spend and $10 extra costs give $55 at three customers and −$15 at one customer. All values are illustrative.

## Navigation and behavior
- Desktop sidebar: Dashboard, Neighborhood Explorer, Experiment Lab, Results & History, Settings. Mobile: compact navigation with quick access to logging.
- Core Neighborhood Explorer uses a searchable list of manually entered areas. The expanded map allows automatic suggestions, selection, manual override and street-segment coverage; never individual household tracking.
- Show measured results separately from forecasts, and scans separately from confirmed customers. Display source links, missing-data notices and scenario labels rather than false precision.
- Use short, labeled forms; preserve draft inputs when a request fails. Unknown values are not zero. Use Planned, Running, Completed and Cancelled statuses; preserve original forecasts.
- Include loading, empty, error and no-test states. Confirm costly or irreversible actions. Keep controls readable, keyboard accessible and mobile-friendly.
- When a result is logged, update calculations; provide an explicit “Generate recommendation” action for AI-supported advice. No automatic ad launch.

**Goal:** An owner can decide what to test and log results without needing to understand AI or statistics.
