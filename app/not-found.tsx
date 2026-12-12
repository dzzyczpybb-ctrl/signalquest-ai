import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center px-6 py-16">
      <h1 className="text-title font-semibold">We can&apos;t find that page</h1>
      <p className="mt-2 text-muted">
        The link may be old, or the address may have a typo.
      </p>
      <ButtonLink href="/" className="mt-6">
        Go to the home page
      </ButtonLink>
    </main>
  );
}
