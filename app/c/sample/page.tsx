import type { Metadata } from "next";
import { ScanOffer } from "@/components/scans/scan-offer";

export const metadata: Metadata = { title: "Sample offer", robots: { index: false } };

/** What the demos' scan codes open. Made up, with no data behind it. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <ScanOffer
        isSample
        offer={{
          businessName: "Sample Bin Cleaning",
          serviceType: "Trash-can cleaning",
          promoCode: "SAMPLE-7KD",
          contact: "The owner's phone or website goes here",
          status: "running",
          oneTimeCents: 7000,
          recurringCents: null,
          cycle: null,
        }}
      />
    </main>
  );
}
