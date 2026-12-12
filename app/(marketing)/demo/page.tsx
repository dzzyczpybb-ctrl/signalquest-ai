import type { Metadata } from "next";
import { Info } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, SectionTitle } from "@/components/ui/display";
import { demoWorkspaces } from "@/lib/demo/workspaces";

export const metadata: Metadata = { title: "Choose a demo" };

export default function DemoChooserPage() {
  return (
    <>
      <h1 className="text-title font-semibold">Choose a demo</h1>
      <p className="mt-2 max-w-prose text-muted">
        Change anything you like. Each demo stays in this browser, and you can
        reset it from Settings.
      </p>
      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {demoWorkspaces.map(({ slug, title, summary, dataLabel, dataNote }) => (
          <Card as="li" key={slug} className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionTitle>{title}</SectionTitle>
              <Badge tone="gold" icon={Info}>
                {dataLabel}
              </Badge>
            </div>
            <p className="mt-3">{summary}</p>
            <p className="mt-2 mb-6 text-muted">{dataNote}</p>
            <ButtonLink href={`/demo/${slug}`} className="mt-auto self-start">
              Open {title.toLowerCase()} demo
            </ButtonLink>
          </Card>
        ))}
      </ul>
    </>
  );
}
