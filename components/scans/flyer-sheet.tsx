import { priceLines, type FlyerLink } from "@/lib/scans/shared";
import type { Business, Experiment } from "@/lib/workspace/types";
import { QrCode } from "./qr-code";

/**
 * The flyer itself, shown only when printing. Every word on it is something the
 * owner entered: their name, prices, promo code and contact line.
 */
export function FlyerSheet({
  experiment,
  business,
  link,
}: {
  experiment: Experiment;
  business: Business;
  link: FlyerLink;
}) {
  const { oneTime, recurring } = experiment.forecast.economics;
  const prices = priceLines({
    oneTimeCents: oneTime?.revenueCents ?? null,
    recurringCents: recurring?.revenuePerCycleCents ?? null,
    cycle: recurring?.cycle ?? null,
  });
  return (
    <article
      className="hidden text-center text-ink print:block"
      aria-label="Printable flyer"
    >
      <h1 className="text-hero font-semibold break-words">
        {business.name || "Your business"}
      </h1>
      {business.serviceType && (
        <p className="mt-2 text-title break-words">{business.serviceType}</p>
      )}
      {prices.length > 0 && (
        <ul className="mt-6 space-y-1 text-title font-semibold">
          {prices.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <p className="mt-10 text-title font-semibold">Scan for the offer</p>
      <QrCode
        value={link.url}
        label="Scan code that opens this offer"
        className="mx-auto mt-3 size-[2.75in]"
      />
      <p className="mt-6 text-section">Or mention this code when you book:</p>
      <p className="mt-2 inline-block rounded-button border-2 border-ink px-5 py-2 text-hero font-semibold tracking-wider">
        {experiment.promoCode}
      </p>
      {link.contact && (
        <p className="mt-8 text-title font-semibold break-words">{link.contact}</p>
      )}
      <p className="mt-10 text-sm">
        Scanning counts how many people looked at this offer. Nobody&apos;s
        details are recorded.
      </p>
    </article>
  );
}
