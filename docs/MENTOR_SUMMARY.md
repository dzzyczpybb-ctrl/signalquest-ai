# SignalQuest AI: calculation rules for mentor review

Engine version 1.0.0 · December 12, 2026 · All example numbers are made up.

> **Update, December 16, 2026:** the mentor reviewed this page. Their changes are in engine version 1.1.0: "likely" is the average with the middle beside it, ranges widen when past tests differ in area, season or size, a test ended early counts only if the owner says it's over, owners with recurring customers can rank on 3 months, the loss-limit reason names both amounts, and "cost per customer" is now "Marketing spend per new customer". The record is in `docs/DECISIONS.md` (C1 to C18, T43). The rest of this page describes version 1.0.0 as reviewed.

SignalQuest helps small service businesses choose which local marketing test to run next. Ordinary code does the math below. AI never changes a number or a rank.

## How a test is ranked

1. **Contribution per customer** = revenue − direct costs. A one-time customer counts once. A recurring customer counts one month in the 30-day ranking.
2. **Net contribution** = new customers × contribution per customer − marketing spend − extra costs.
3. **Remove** tests that are over budget, over capacity or over the owner's loss limit.
4. **Rank** by base-case net contribution, then the better low case, then the lower spend.
5. **Recommend no test** if no base case makes money. The cheapest test may still be offered to gather evidence, and is labeled that way.

Example: $35 per customer, $40 marketing and $10 extra costs gives **$55** with 3 customers and **−$15** with 1.

## How estimates learn from results

We estimate customers per unit of effort: households reached, ad dollars spent or referral offers made. The owner's low, base and high guess counts as up to two imaginary past campaigns, and less if the range is wide. Each real result adds evidence (a Gamma-Poisson model). The new low, base and high are the 10th, 50th and 90th percentiles of likely customer counts.

Example: the owner guesses 1 / 3 / 5 customers from 200 flyers, and every real campaign of 200 brings 6.

| Campaigns logged | Suggested low / base / high | Weight left on the guess |
|---|---|---|
| 1 | 1 / 4 / 8 (labeled limited evidence) | 55% |
| 2 | 2 / 5 / 8 | 38% |
| 5 | 2 / 5 / 9 | 20% |

Only completed tests with final results, known customers, known effort and reliable attribution count. The owner accepts or edits each suggestion.

## Questions for you

1. **Is 30 days the right ranking period for subscriptions?** With 3 customers worth $15 a month, staying 8 months, and $50 in costs, the 30-day net is **−$5, so we recommend no test**. The 12-month estimate is **+$310**. We rank on 30 days and show the longer estimate beside it. Should owners be able to rank on 3 months?
2. **Is the learning model reasonable for 1 to 10 campaigns?** It assumes customers grow in step with effort and that campaigns differ only by chance, so real ranges may need to be wider.
3. **Is two campaigns the right limit on the owner's guess,** and two results enough to drop the "limited evidence" label?
4. **Should the base estimate be the middle outcome (now) or the average?** The average is usually a little higher, because a few campaigns do unusually well.
5. **Should short campaigns count?** They do now if their dates are recorded, and they are flagged.
6. **Is it right to compare the loss limit with the worst case, including zero customers?** It is strict, but it keeps the promise to the owner.

## Known simplifications

- Longer projections assume every customer stays exactly the expected time and starts at once.
- Extra costs are charged once. Ongoing travel must be entered as a direct cost, or long projections look too good.
- "30 days" is treated as one month, a twelfth of a year.

## How it was checked

119 automated tests pass. A separate Python version of the formulas matched on 20,000 random ranking cases and 1,500 learning cases. This shows the math does what is described here. It does **not** show that the forecasts are accurate; only real campaigns can.
