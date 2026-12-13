import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Account deleted",
  robots: { index: false },
};

export default function Page() {
  return (
    <div className="max-w-prose">
      <h1 className="text-title font-semibold">Your account is deleted</h1>
      <p className="mt-2 text-muted">
        Your sign-in, business, tests and results have been removed. Thanks for
        trying SignalQuest.
      </p>
      <ButtonLink href="/" className="mt-6">
        Go to the home page
      </ButtonLink>
    </div>
  );
}
