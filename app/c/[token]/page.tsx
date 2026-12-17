import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ScanCounter } from "@/components/scans/scan-counter";
import { ScanOffer } from "@/components/scans/scan-offer";
import { TOKEN_PATTERN } from "@/lib/scans/shared";
import { readOffer } from "@/lib/scans/server";

export const metadata: Metadata = { title: "Offer", robots: { index: false } };

async function Offer({ token }: { token: string }) {
  if (!TOKEN_PATTERN.test(token)) notFound();
  const offer = await readOffer(token);
  if (!offer) notFound();
  return (
    <>
      <ScanOffer offer={offer} />
      {offer.status === "running" && <ScanCounter token={token} />}
    </>
  );
}

/** Public: opened by a flyer's scan code, without the preview's access code. */
export default function Page({ params }: PageProps<"/c/[token]">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <Suspense fallback={<p className="text-muted">Loading the offer…</p>}>
        {params.then(({ token }) => (
          <Offer token={token} />
        ))}
      </Suspense>
    </main>
  );
}
