import Link from "next/link";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
      <Link
        href="/"
        className="self-start rounded-button py-3 text-section font-semibold text-signal"
      >
        SignalQuest AI
      </Link>
      <div className="mt-2 rounded-card border border-line bg-surface p-4 sm:p-6">
        {children}
      </div>
    </main>
  );
}
