import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DemoWorkspaceProvider } from "@/components/demo/demo-workspace";
import { demoWorkspaces, findDemoWorkspace } from "@/lib/demo/workspaces";

export function generateStaticParams() {
  return demoWorkspaces.map(({ slug }) => ({ workspace: slug }));
}

export default function DemoLayout({
  params,
  children,
}: LayoutProps<"/demo/[workspace]">) {
  return (
    <Suspense>
      {params.then(({ workspace }) => {
        if (!findDemoWorkspace(workspace)) notFound();
        return (
          <DemoWorkspaceProvider slug={workspace}>
            {children}
          </DemoWorkspaceProvider>
        );
      })}
    </Suspense>
  );
}
