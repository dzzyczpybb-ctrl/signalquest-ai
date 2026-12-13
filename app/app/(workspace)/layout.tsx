import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AccountWorkspaceProvider } from "@/components/account/account-workspace";
import { AppShell } from "@/components/shell/app-shell";
import { PageSkeleton } from "@/components/ui/display";
import { getUser } from "@/lib/dal/session";
import { loadWorkspace } from "@/lib/dal/workspace";

async function OwnerWorkspace({ children }: { children: ReactNode }) {
  if (!(await getUser())) redirect("/login");
  const workspace = await loadWorkspace();
  if (!workspace) redirect("/app/welcome");
  return (
    <AccountWorkspaceProvider
      key={workspace.business.id}
      initial={workspace}
    >
      {children}
    </AccountWorkspaceProvider>
  );
}

export default function WorkspaceLayout({ children }: LayoutProps<"/app">) {
  return (
    <Suspense
      fallback={
        <AppShell basePath="/app" footer={null}>
          <PageSkeleton />
        </AppShell>
      }
    >
      <OwnerWorkspace>{children}</OwnerWorkspace>
    </Suspense>
  );
}
