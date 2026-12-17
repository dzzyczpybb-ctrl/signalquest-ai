"use client";

import { Printer } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert, Badge, Card, SectionTitle } from "@/components/ui/display";
import { TextField } from "@/components/ui/fields";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { formatNumber } from "@/lib/format";
import { CONTACT_MAX, totalScans, type FlyerLink } from "@/lib/scans/shared";
import type { Experiment } from "@/lib/workspace/types";
import { QrCode } from "./qr-code";
import type { FlyerState } from "./use-flyer";

type SaveStatus = "idle" | "saving" | "saved" | "failed";

/** Makes, previews and prints a live test's flyer, and shows its scans so far. */
export function FlyerCard({
  experiment,
  state,
  onChange,
  onPrint,
}: {
  experiment: Experiment;
  state: FlyerState;
  onChange: (link: FlyerLink) => void;
  onPrint: () => void;
}) {
  const { scans } = useWorkspace();
  const [typed, setTyped] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [isMaking, setIsMaking] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  if (!scans) return null;

  async function make() {
    setIsMaking(true);
    setHasFailed(false);
    const link = await scans!.load(experiment.id, true).catch(() => null);
    setIsMaking(false);
    if (link) onChange(link);
    else setHasFailed(true);
  }

  const intro = (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTitle id="flyer-title">Flyer with a scan code</SectionTitle>
        {scans.isSimulated && <Badge tone="gold">Simulated scans</Badge>}
      </div>
      <p className="mt-1 max-w-prose text-muted">
        Print a flyer with your prices, this test&apos;s promo code and a code
        neighbors scan with their phone camera. Each scan adds one to that
        day&apos;s count. We never record who scanned.
      </p>
    </>
  );

  if (state.status === "loading")
    return (
      <Card labelledBy="flyer-title">
        {intro}
        <p className="mt-4 text-muted">Looking for this test&apos;s scan code…</p>
      </Card>
    );

  if (state.status === "failed" || !state.link)
    return (
      <Card labelledBy="flyer-title">
        {intro}
        {(state.status === "failed" || hasFailed) && (
          <Alert tone="error" className="mt-4">
            We couldn&apos;t reach your scan code. Try again in a moment.
          </Alert>
        )}
        <Button className="mt-4" disabled={isMaking} onClick={make}>
          {isMaking ? "Making the flyer…" : "Make the flyer"}
        </Button>
      </Card>
    );

  const link = state.link;
  const total = totalScans(link.days);
  const isRunning = experiment.status === "running";
  const contact = typed ?? link.contact;
  const isChanged = contact.trim() !== link.contact;

  async function save() {
    setSaveStatus("saving");
    const text = contact.trim();
    const isSaved = await scans!.saveContact(experiment.id, text).catch(() => false);
    if (isSaved) {
      onChange({ ...link, contact: text });
      setTyped(null);
    }
    setSaveStatus(isSaved ? "saved" : "failed");
  }

  async function simulate() {
    const next = await scans!.simulate?.(experiment.id);
    if (next) onChange(next);
  }

  return (
    <Card labelledBy="flyer-title">
      {intro}
      <div className="mt-4 flex flex-wrap gap-6">
        <QrCode
          value={link.url}
          label="Preview of this test's scan code"
          className="size-32 shrink-0 rounded-button border border-line"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <p>
            <span className="text-section font-semibold">{formatNumber(total)}</span>{" "}
            {total === 1 ? "scan" : "scans"} so far
            {scans.isSimulated && total > 0 && ", all made up in this demo"}
          </p>
          <p className="max-w-prose text-sm text-muted">
            {isRunning
              ? "Counted while the test runs, once every 6 hours for each phone. A scan isn't a customer, so the results count only customers."
              : "Scans count once you start the test. A scan isn't a customer, so the results count only customers."}
          </p>
          {scans.isSimulated && isRunning && (
            <Button variant="secondary" onClick={simulate}>
              Add a made-up scan
            </Button>
          )}
          <p>
            <a
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-signal underline underline-offset-4"
            >
              {scans.isSimulated ? "See a sample scan page" : "See the page a scan opens"}
            </a>
          </p>
        </div>
      </div>

      <div className="mt-4 max-w-md">
        <TextField
          label="Contact line on the flyer"
          hint="Your phone number or website, printed on the flyer and its scan page. Never a customer's details."
          value={contact}
          maxLength={CONTACT_MAX}
          onChange={(event) => {
            setTyped(event.target.value);
            setSaveStatus("idle");
          }}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          disabled={!isChanged || saveStatus === "saving"}
          onClick={save}
        >
          {saveStatus === "saving" ? "Saving…" : "Save contact line"}
        </Button>
        <p role="status" className="text-muted">
          {saveStatus === "saved" && "Saved."}
          {saveStatus === "failed" && "That didn't save. Try again."}
        </p>
      </div>

      <p className="mt-4 max-w-prose text-sm text-muted">
        Hand flyers out or leave them on doors. Never put them in mailboxes, and
        never stick anything on trash bins.
      </p>
      <Button className="mt-4" onClick={onPrint}>
        <Printer aria-hidden className="size-4" />
        Print the flyer
      </Button>
    </Card>
  );
}
