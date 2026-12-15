"use client";

import { Sparkle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ExplainReply } from "@/app/api/ai/explain/route";
import { Button } from "@/components/ui/button";
import { Alert, Badge, Card, SectionTitle } from "@/components/ui/display";
import type { Explanation } from "@/lib/ai/explain";
import type { Comparison, Neighborhood } from "@/lib/workspace/types";

type State =
  | { step: "ready" }
  | { step: "writing" }
  | { step: "done"; explanation: Explanation }
  | { step: "problem"; message: string };

const PROBLEMS: Record<Exclude<ExplainReply["status"], "ok">, string> = {
  off: "The AI helper is turned off here. Everything else works the same.",
  busy: "That's the limit for now. Try again in an hour.",
  failed:
    "The AI couldn't write this one without getting a number wrong, so we didn't show it. Try again, or read the numbers below.",
  invalid: "These tests can't be explained yet. Compare them again first.",
};

/**
 * Plain-words explanation of the comparison, written by AI on request. The
 * numbers on the page come from the app; this only rewords them.
 */
export function AiExplain({
  comparison,
  neighborhoods,
}: {
  comparison: Comparison;
  neighborhoods: Neighborhood[];
}) {
  const [state, setState] = useState<State>({ step: "ready" });
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);

  async function explain() {
    stop.current?.abort();
    const controller = new AbortController();
    stop.current = controller;
    setState({ step: "writing" });
    const { economics, limits, candidates } = comparison;
    const used = new Set(candidates.map(({ neighborhoodId }) => neighborhoodId));
    try {
      const response = await fetch("/api/ai/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          economics,
          limits,
          candidates,
          areas: neighborhoods
            .filter(({ id }) => used.has(id))
            .map(({ id, name }) => ({ id, name })),
        }),
      });
      const reply = (await response.json()) as ExplainReply;
      setState(
        reply.status === "ok"
          ? { step: "done", explanation: reply.explanation }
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
    <Card labelledBy="ai-explain-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle id="ai-explain-title">In plain words</SectionTitle>
        {state.step === "done" && <Badge tone="neutral">Written by AI</Badge>}
      </div>

      <div aria-live="polite" className="mt-2">
        {state.step === "ready" && (
          <p className="text-muted">
            Get a short explanation of these results. The AI only rewords the
            numbers below; it doesn&apos;t change them or the ranking.
          </p>
        )}
        {state.step === "writing" && (
          <p className="text-muted">
            Writing&hellip; This can take up to a minute on this computer.
          </p>
        )}
        {state.step === "done" && (
          <div className="space-y-3">
            <p>{state.explanation.summary}</p>
            <ul className="list-disc space-y-1 pl-5">
              {state.explanation.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <p className="text-sm text-muted">
              Estimates, not promises. Written by AI from the app&apos;s numbers,
              and checked so it uses only those numbers. Read it before relying
              on it.
            </p>
          </div>
        )}
        {state.step === "problem" && (
          <Alert tone="warning" title="No explanation this time">
            {state.message}
          </Alert>
        )}
      </div>

      {state.step !== "done" && (
        <div className="mt-4">
          <Button
            variant="secondary"
            onClick={explain}
            disabled={state.step === "writing"}
          >
            <Sparkle aria-hidden className="size-4" />
            {state.step === "problem" ? "Try again" : "Explain this in plain words"}
          </Button>
        </div>
      )}
    </Card>
  );
}
