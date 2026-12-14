"use client";

import { MapPin, X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { AreaMap } from "@/components/map/area-map";
import type { MapView } from "@/components/map/map-style";
import { StatusKey } from "@/components/map/status-key";
import { useLook } from "@/components/shell/look";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, SectionTitle } from "@/components/ui/display";
import { CheckboxField, SelectField, TextField } from "@/components/ui/fields";
import { Metric, MetricStrip } from "@/components/ui/progress";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { formatNumber, plural } from "@/lib/format";
import { newId } from "@/lib/id";
import { COVERAGE_LABEL, STATUS_ON_MAP } from "@/lib/labels";
import { chooseZone, coverageOf, type ZoneCoverage } from "@/lib/map/coverage";
import { irvine } from "@/lib/map/irvine";
import { knownTotal } from "@/lib/workspace/selectors";

type Filter = "all" | "mine" | "marketed" | "new";

const FILTERS: Record<Filter, (item: ZoneCoverage) => boolean> = {
  all: () => true,
  mine: ({ isChosen }) => isChosen,
  marketed: ({ status }) => status === "marketed" || status === "testing",
  new: ({ status }) => status === "none" || status === "chosen",
};

function shareText(share: number): string {
  if (share > 0 && share < 0.01) return "less than 1%";
  return `up to ${Math.round(share * 100)}%`;
}

function reachText({ homesReached, share, status }: ZoneCoverage): string {
  if (homesReached === null)
    return status === "marketed" || status === "testing"
      ? "Homes reached: not logged"
      : "No homes reached yet";
  const reached = `${plural(homesReached, "home")} reached`;
  return share === null
    ? reached
    : `${reached}, ${shareText(share)} of the area`;
}

function ZoneDetails({
  item,
  onToggle,
  onClose,
}: {
  item: ZoneCoverage;
  onToggle: () => void;
  onClose: () => void;
}) {
  const { basePath } = useWorkspace();
  const { zone, status, isChosen, pastTests, area } = item;
  return (
    <div className="relative rounded-card border-2 border-signal bg-surface p-3">
      <Button
        variant="quiet"
        className="absolute top-1 right-1 px-3"
        aria-label="Close details"
        onClick={onClose}
      >
        <X aria-hidden className="size-5" />
      </Button>
      <h3 className="pr-12 font-semibold">{zone.name}</h3>
      {area && area.name !== zone.name && (
        <p className="text-muted">You call it {area.name}.</p>
      )}
      <p className="pr-12">
        {COVERAGE_LABEL[status]}
        {status === "marketed" && !isChosen && ", but you're not using it now"}
      </p>
      <p className="text-sm text-muted">
        {plural(zone.homes, "home")} in 2020
        {pastTests > 0 && ` · ${plural(pastTests, "past test")}`} ·{" "}
        {reachText(item)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {isChosen && (
          <ButtonLink href={`${basePath}/lab`}>Plan a test</ButtonLink>
        )}
        <Button variant={isChosen ? "secondary" : "primary"} onClick={onToggle}>
          {isChosen ? "Stop using" : "Use this area"}
        </Button>
      </div>
    </div>
  );
}

/** Opens the area named in the address, which is how search points here. */
function AreaFromLink({ onFind }: { onFind: (zoneId: string) => void }) {
  const id = useSearchParams().get("area");
  const path = usePathname();
  useEffect(() => {
    if (!id) return;
    if (irvine.zones.some((zone) => zone.id === id)) onFind(id);
    // Cleared, so that searching for the same area again works.
    window.history.replaceState(null, "", path);
  }, [id, path, onFind]);
  return null;
}

export function CoverageMap() {
  const { state, dispatch } = useWorkspace();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<MapView>("3d");
  const look = useLook();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const coverage = useMemo(() => coverageOf(state, irvine.zones), [state]);
  const selected = coverage.find(({ zone }) => zone.id === selectedId);
  const chosen = coverage.filter(({ isChosen }) => isChosen);
  const marketed = coverage.filter(({ status }) => status === "marketed");
  const reached = knownTotal(coverage.map(({ homesReached }) => homesReached));
  const shown = coverage.filter(
    (item) =>
      FILTERS[filter](item) &&
      item.zone.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function toggle({ zone, area, isChosen }: ZoneCoverage) {
    dispatch({
      type: "saveNeighborhood",
      neighborhood:
        area && isChosen
          ? { ...area, excluded: true }
          : chooseZone(state, zone, newId),
    });
  }

  return (
    <div className="space-y-6">
      <Suspense>
        <AreaFromLink onFind={setSelectedId} />
      </Suspense>
      <MetricStrip label="Your coverage">
        <Metric
          label="Areas chosen"
          value={`${chosen.length} of ${coverage.length}`}
          note={irvine.city}
        />
        <Metric
          label="Homes in them"
          value={formatNumber(
            chosen.reduce((sum, { zone }) => sum + zone.homes, 0),
          )}
          note="2020 count, with apartments"
        />
        <Metric
          label="Areas marketed"
          value={marketed.length}
          note="With a finished test"
        />
        <Metric
          label="Homes reached"
          value={formatNumber(reached.total ?? 0)}
          note="By flyers you logged"
        />
      </MetricStrip>
      <Card labelledBy="map-title">
        <SectionTitle id="map-title">Map of {irvine.city}</SectionTitle>
        <p className="mt-1 max-w-prose text-muted">
          Select an area on the map, or tick it in the list, to say you want to
          market there. The shading shows where you&apos;ve already been.
        </p>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-3">
            <AreaMap
              coverage={coverage}
              selectedId={selectedId}
              onSelect={setSelectedId}
              view={view}
              onChangeView={setView}
              // The map reads its colors once, so a new look needs a new map.
              key={look}
            >
              {selected && (
                <ZoneDetails
                  item={selected}
                  onToggle={() => toggle(selected)}
                  onClose={() => setSelectedId(null)}
                />
              )}
            </AreaMap>
            <StatusKey hasHeights={view === "3d"} />
          </div>

          <div className="min-w-0 space-y-3">
            <TextField
              label="Find an Irvine area"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <SelectField
              label="Show"
              value={filter}
              onChange={(event) => setFilter(event.target.value as Filter)}
            >
              <option value="all">All areas</option>
              <option value="mine">Areas I chose</option>
              <option value="marketed">Marketed or being tested</option>
              <option value="new">Not marketed yet</option>
            </SelectField>
            <p role="status" className="text-sm text-muted">
              {plural(shown.length, "area")}
            </p>
            {shown.length > 0 && (
              <ul className="max-h-[26rem] divide-y divide-line overflow-y-auto rounded-button border border-line">
                {shown.map((item) => (
                  <li
                    key={item.zone.id}
                    className="flex items-center gap-2 py-1 pr-1 pl-3"
                  >
                    <div className="min-w-0 flex-1">
                      <CheckboxField
                        label={item.zone.name}
                        checked={item.isChosen}
                        onChange={() => {
                          toggle(item);
                          setSelectedId(item.zone.id);
                        }}
                      />
                      <p className="-mt-1 pb-1 pl-7 text-sm text-muted">
                        {plural(item.zone.homes, "home")}
                        {item.status !== "none" &&
                          ` · ${STATUS_ON_MAP[item.status]}`}
                      </p>
                    </div>
                    <Button
                      variant="quiet"
                      className="px-3"
                      aria-label={`Show ${item.zone.name} on the map`}
                      aria-pressed={item.zone.id === selectedId}
                      onClick={() => setSelectedId(item.zone.id)}
                    >
                      <MapPin aria-hidden className="size-5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <details className="mt-4 text-sm text-muted">
          <summary className="flex min-h-11 w-fit cursor-pointer items-center underline underline-offset-4">
            Where this map comes from
          </summary>
          <div className="max-w-prose space-y-2">
            <p>
              Edges are approximate. They group Census blocks around the
              neighborhood names in OpenStreetMap, so they may differ from what
              the city or a homeowners&apos; association uses.
            </p>
            <p>
              Homes are from the 2020 Census. They include apartments and
              condos, and leave out anything built since, so newer areas such as
              Great Park have more homes now.
            </p>
            <p>
              Homes reached can count the same home twice if you went back, so
              the share is the most it could be.
            </p>
          </div>
        </details>
      </Card>
    </div>
  );
}
