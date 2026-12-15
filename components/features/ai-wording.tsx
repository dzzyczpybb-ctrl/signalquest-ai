"use client";

import { Check, Copy, Sparkle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { WordingReply } from "@/app/api/ai/wording/route";
import { Button } from "@/components/ui/button";
import { Alert, Badge, Card, SectionTitle } from "@/components/ui/display";
import { TextAreaField, TextField } from "@/components/ui/fields";
import { composeWording } from "@/lib/ai/wording";
import type { Channel } from "@/lib/engine";
import type { Experiment } from "@/lib/workspace/types";

const WHAT: Record<Channel, { thing: string; button: string }> = {
  flyer: { thing: "flyer", button: "Write my flyer" },
  referral: { thing: "message", button: "Write my message" },
  digital_ad: { thing: "ad", button: "Write my ad" },
};

const PROBLEMS: Record<Exclude<WordingReply["status"], "ok">, string> = {
  off: "The AI helper is turned off here. Everything else works the same.",
  busy: "That's the limit for now. Try again in an hour.",
  failed:
    "The AI's wording made a claim you didn't, or used a number, so we didn't show it. Try again.",
  invalid: "We couldn't write wording for this test.",
};

type State =
  | { step: "ready" }
  | { step: "writing" }
  | { step: "done"; text: string }
  | { step: "problem"; message: string };

/**
 * Wording for a planned or running test, written by AI on request. Nothing is
 * saved: the owner edits it here and copies it.
 */
export function AiWording({
  experiment,
  businessName,
  serviceType,
}: {
  experiment: Experiment;
  businessName: string;
  serviceType: string;
}) {
  const { channel, promoCode, neighborhoodName, forecast } = experiment;
  const what = WHAT[channel];
  const [highlight, setHighlight] = useState("");
  const [state, setState] = useState<State>({ step: "ready" });
  const [copied, setCopied] = useState(false);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);

  async function write() {
    stop.current?.abort();
    const controller = new AbortController();
    stop.current = controller;
    const again = state.step === "done";
    setState({ step: "writing" });
    setCopied(false);
    try {
      const response = await fetch("/api/ai/wording", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          channel,
          ideaId: forecast.idea ?? null,
          serviceType,
          areaName: neighborhoodName,
          highlight: highlight.trim(),
          again,
        }),
      });
      const reply = (await response.json()) as WordingReply;
      setState(
        reply.status === "ok"
          ? {
              step: "done",
              text: composeWording(reply.wording, {
                channel,
                promoCode,
                economics: forecast.economics,
                businessName,
              }),
            }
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

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Card labelledBy="ai-wording-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle id="ai-wording-title">Wording for your {what.thing}</SectionTitle>
        {state.step === "done" && <Badge tone="neutral">Written by AI</Badge>}
      </div>
      <p className="mt-1 max-w-prose text-muted">
        The AI writes the words. Your price and promo code are added by the app,
        exactly as saved in this plan.
      </p>

      <div className="mt-4 max-w-xl">
        <TextField
          label="Anything true that sets you apart? (optional)"
          hint="Such as “Family-owned” or “Same-day service”. The AI won't claim anything else about you."
          value={highlight}
          maxLength={150}
          onChange={(event) => setHighlight(event.target.value)}
        />
      </div>

      <div aria-live="polite" className="mt-4">
        {state.step === "writing" && (
          <p className="text-muted">
            Writing&hellip; This can take up to a minute on this computer.
          </p>
        )}
        {state.step === "done" && (
          <div className="max-w-xl space-y-2">
            <TextAreaField
              label={`Your ${what.thing}, ready to edit`}
              rows={10}
              value={state.text}
              onChange={(event) =>
                setState({ step: "done", text: event.target.value })
              }
            />
            <p className="text-sm text-muted">
              Written by AI. Check every word is true for your business, add how
              to reach you, then copy it. Nothing here is saved.
            </p>
          </div>
        )}
        {state.step === "problem" && (
          <Alert tone="warning" title="No wording this time">
            {state.message}
          </Alert>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <Button
          variant="secondary"
          onClick={write}
          disabled={state.step === "writing"}
        >
          <Sparkle aria-hidden className="size-4" />
          {state.step === "done" ? "Try different wording" : what.button}
        </Button>
        {state.step === "done" && (
          <Button variant="secondary" onClick={() => copy(state.text)}>
            {copied ? (
              <Check aria-hidden className="size-4" />
            ) : (
              <Copy aria-hidden className="size-4" />
            )}
            {copied ? "Copied" : "Copy"}
          </Button>
        )}
        <span className="sr-only" aria-live="polite">
          {copied ? "Copied" : ""}
        </span>
      </div>
    </Card>
  );
}
