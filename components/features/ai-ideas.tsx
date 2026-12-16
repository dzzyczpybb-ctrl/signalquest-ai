"use client";

import { ExternalLink, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { IdeasReply } from "@/app/api/ai/ideas/route";
import { Button } from "@/components/ui/button";
import { Alert, Badge, Card, SectionTitle } from "@/components/ui/display";
import type { FoundIdea } from "@/lib/ai/idea-lookup";
import { findIdea, type Idea } from "@/lib/ideas/catalog";
import { CHANNEL_LABEL } from "@/lib/labels";

const PROBLEMS: Record<Exclude<IdeasReply["status"], "ok">, string> = {
  off: "Finding ideas is turned off here. Everything else works the same.",
  busy: "That's the limit for now. Try again in an hour.",
  usedUp: "This month's free searches are used up. They start again on the 1st.",
  failed:
    "We couldn't find ideas we could back up with a source this time. Try again.",
  invalid: "We couldn't look up ideas for this business.",
};

type State =
  | { step: "ready" }
  | { step: "finding" }
  | { step: "done"; ideas: FoundIdea[] }
  | { step: "problem"; message: string };

/**
 * Up to 3 ideas from the web, each with the pages it came from. Planning one
 * uses the app's closest idea, so every starting number has its own source.
 */
export function AiIdeas({
  serviceType,
  onUse,
}: {
  serviceType: string;
  onUse: (idea: Idea) => void;
}) {
  const [state, setState] = useState<State>({ step: "ready" });
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);

  async function find() {
    stop.current?.abort();
    const controller = new AbortController();
    stop.current = controller;
    const again = state.step === "done";
    setState({ step: "finding" });
    try {
      const response = await fetch("/api/ai/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ serviceType, again }),
      });
      const reply = (await response.json()) as IdeasReply;
      setState(
        reply.status === "ok"
          ? { step: "done", ideas: reply.ideas }
          : { step: "problem", message: PROBLEMS[reply.status] ?? PROBLEMS.failed },
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error(error);
      setState({
        step: "problem",
        message: "We couldn't reach the AI helper. Try again in a moment.",
      });
    }
  }

  return (
    <Card as="section" labelledBy="ai-ideas-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle id="ai-ideas-title">More ideas from the web</SectionTitle>
        {state.step === "done" && state.ideas.length > 0 && (
          <Badge tone="neutral">Found by AI</Badge>
        )}
      </div>
      <p className="mt-1 max-w-prose text-muted">
        The AI searches the web and suggests up to 3 ideas, each with the page
        it came from. It doesn&apos;t add any numbers.
      </p>

      <div aria-live="polite" className="mt-4">
        {state.step === "finding" && (
          <p className="text-muted">
            Searching and reading&hellip; This can take up to a minute on this
            computer.
          </p>
        )}
        {state.step === "problem" && (
          <Alert tone="warning">{state.message}</Alert>
        )}
        {state.step === "done" && state.ideas.length === 0 && (
          <p>
            The pages we found didn&apos;t describe anything new. Try again
            later, or pick from the ideas above.
          </p>
        )}
        {state.step === "done" && state.ideas.length > 0 && (
          <>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {state.ideas.map((found) => (
                <FoundIdeaCard key={found.name} found={found} onUse={onUse} />
              ))}
            </ul>
            <p className="mt-3 max-w-prose text-sm text-muted">
              Written by AI from the pages linked. Read the source before relying
              on it. Planning one uses our similar idea&apos;s starting numbers,
              which you can change.
            </p>
          </>
        )}
      </div>

      {state.step !== "finding" && (
        <Button
          variant="secondary"
          className="mt-4"
          onClick={find}
        >
          <Search aria-hidden className="size-4" />
          {state.step === "ready" ? "Find more ideas" : "Try again"}
        </Button>
      )}
    </Card>
  );
}

function FoundIdeaCard({
  found,
  onUse,
}: {
  found: FoundIdea;
  onUse: (idea: Idea) => void;
}) {
  const closest = findIdea(found.closestIdeaId);
  if (!closest) return null;
  return (
    <li className="flex h-full flex-col gap-2 rounded-card border border-line bg-surface p-4">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{found.name}</h3>
        <Badge tone="neutral">{CHANNEL_LABEL[found.channel]}</Badge>
      </span>
      <p className="text-muted">{found.summary}</p>
      <ol className="list-decimal space-y-1 pl-5">
        {found.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="text-sm text-muted">
        From:{" "}
        {found.sources.map((source, index) => (
          <span key={source.url}>
            {index > 0 && "; "}
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              title={source.title}
              className="inline-flex min-h-11 items-center gap-1 text-signal underline underline-offset-4"
            >
              {source.site}
              <ExternalLink aria-hidden className="size-3.5" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </span>
        ))}
      </p>
      <Button
        variant="secondary"
        className="mt-auto"
        onClick={() => onUse(closest)}
      >
        Plan it like “{closest.short}”
      </Button>
    </li>
  );
}
