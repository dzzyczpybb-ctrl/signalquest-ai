import { Ban, CircleCheck, Clock, Play } from "lucide-react";
import { Badge } from "@/components/ui/display";
import {
  compareWithForecast,
  observedNet,
  type ForecastComparison,
} from "@/lib/engine";
import { findIdea } from "@/lib/ideas/catalog";
import { CHANNEL_LABEL, STATUS_LABEL } from "@/lib/labels";
import type { Experiment } from "@/lib/workspace/types";

const STATUS = {
  planned: { icon: Clock, tone: "gold" },
  running: { icon: Play, tone: "accent" },
  completed: { icon: CircleCheck, tone: "accent" },
  cancelled: { icon: Ban, tone: "neutral" },
} as const;

export function StatusBadge({ status }: { status: Experiment["status"] }) {
  const { icon, tone } = STATUS[status];
  return (
    <Badge icon={icon} tone={tone}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

export function experimentTitle({
  channel,
  neighborhoodName,
  forecast,
}: Pick<Experiment, "channel" | "neighborhoodName"> & {
  forecast?: { idea?: string };
}): string {
  const idea = findIdea(forecast?.idea);
  return `${idea?.short ?? CHANNEL_LABEL[channel]} in ${neighborhoodName}`;
}

export const COMPARISON_TEXT: Record<ForecastComparison, string> = {
  below: "Below the forecast range",
  within: "Within the forecast range",
  above: "Above the forecast range",
};

/** Actual net for an experiment, and where it fell against the forecast. */
export function netOutcome({ result, forecast }: Experiment) {
  const actual = result ? observedNet(result) : null;
  const { low, base, high } = forecast.evaluation.scenarios;
  return {
    actual,
    comparison: compareWithForecast(actual, [
      low.netCents,
      base.netCents,
      high.netCents,
    ]),
  };
}
