import { priceLines, type Offer } from "@/lib/scans/shared";

/**
 * The page a flyer's scan code opens. It shows only what the flyer prints:
 * the business, its prices, the promo code and the owner's contact line.
 */
export function ScanOffer({ offer, isSample = false }: { offer: Offer; isSample?: boolean }) {
  const prices = priceLines(offer);
  const hasEnded = offer.status === "completed" || offer.status === "cancelled";
  return (
    <article className="rounded-card border border-line bg-surface p-6 sm:p-8">
      {isSample && (
        <p className="mb-4 rounded-button bg-signal-soft px-3 py-2 text-sm text-signal">
          Sample page. A real flyer&apos;s code opens that business&apos;s own
          offer, and counts the scan.
        </p>
      )}
      <h1 className="text-title font-semibold break-words">{offer.businessName}</h1>
      {offer.serviceType && <p className="mt-1 text-muted break-words">{offer.serviceType}</p>}
      {prices.length > 0 && (
        <ul className="mt-4 space-y-1">
          {prices.map((line) => (
            <li key={line} className="text-section font-medium">
              {line}
            </li>
          ))}
        </ul>
      )}
      {hasEnded ? (
        <p className="mt-6">
          This offer may have ended. Contact {offer.businessName} to ask if it
          still stands.
        </p>
      ) : (
        <div className="mt-6">
          <p>Mention this code when you book:</p>
          <p className="mt-2 inline-block rounded-button border-2 border-signal px-4 py-2 text-title font-semibold tracking-wider text-signal">
            {offer.promoCode}
          </p>
        </div>
      )}
      {offer.contact && (
        <p className="mt-6 text-section font-medium break-words">{offer.contact}</p>
      )}
      {offer.status === "planned" && !isSample && (
        <p className="mt-6 text-sm text-muted">
          This test hasn&apos;t started yet, so this scan isn&apos;t counted.
        </p>
      )}
      <p className="mt-8 border-t border-line pt-4 text-sm text-muted">
        This page counts how many times the code is scanned each day. It
        doesn&apos;t record who you are.
      </p>
    </article>
  );
}
