"use client";

import { useState } from "react";
import { Stat } from "@/components/ui/display";
import { Slider } from "@/components/ui/slider";
import { breakEvenCustomers, netContribution } from "@/lib/engine";
import { formatCents } from "@/lib/format";

/** The home page's made-up referral test: $40 marketing, $10 extra, $35 a customer. */
const COST_CENTS = 5000;
const PER_CUSTOMER_CENTS = 3500;
const LIKELY = 3;

const customersWord = (count: number) => `${count} ${count === 1 ? "customer" : "customers"}`;

/** Lets a visitor move the number of sign-ups and watch the result change. */
export function RiskExample() {
  const [customers, setCustomers] = useState(LIKELY);
  const net = netContribution(customers, PER_CUSTOMER_CENTS, COST_CENTS);
  const breakEven = breakEvenCustomers(COST_CENTS, PER_CUSTOMER_CENTS);
  const verdict =
    net > 0 ? `You'd make ${formatCents(net)}` : net === 0 ? "You'd break even" : `You'd lose ${formatCents(-net)}`;

  return (
    <div className="space-y-6 lg:border-l lg:border-line lg:pl-8">
      <Slider
        label="Say this many sign up"
        value={customers}
        usual={LIKELY}
        max={6}
        step={1}
        format={customersWord}
        onChange={setCustomers}
      />
      <p className="text-section font-semibold" aria-live="polite">
        {verdict}
        <span className="block text-sm font-normal text-muted">Estimate, after costs</span>
      </p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
        <Stat label="Total cost" value={formatCents(COST_CENTS)} note="$40 marketing, $10 extra" />
        <Stat label="Break-even" value={breakEven === null ? "Never" : customersWord(breakEven)} />
        <Stat
          label="If nobody signs up"
          value={formatCents(netContribution(0, PER_CUSTOMER_CENTS, COST_CENTS))}
          note="The most you can lose"
        />
      </dl>
    </div>
  );
}
