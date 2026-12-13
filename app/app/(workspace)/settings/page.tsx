import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountSettings } from "@/components/account/account-settings";
import { SettingsView } from "@/components/features/settings-view";
import { getUser } from "@/lib/dal/session";
import { loadSharing } from "@/lib/dal/workspace";

export const metadata: Metadata = { title: "Settings" };

async function Account() {
  const user = await getUser();
  // The layout sends signed-out visitors to the sign-in page.
  if (!user) return null;
  return (
    <AccountSettings email={user.email} sharesResults={await loadSharing()} />
  );
}

export default function Page() {
  return (
    <>
      <SettingsView />
      <Suspense>
        <Account />
      </Suspense>
    </>
  );
}
