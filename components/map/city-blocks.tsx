"use client";

import { useEffect, useMemo, useState } from "react";
import { formatNumber } from "@/lib/format";
import { STATUS_ON_MAP } from "@/lib/labels";
import { VIEW, buildBlock, roads, zonesBackToFront } from "@/lib/map/blocks";
import type { CoverageStatus } from "@/lib/map/coverage";
import type { StreetCount } from "@/lib/map/streets";

const GROW_MS = 900;
/** The blocks rise once per visit. After that they'd only slow people down. */
let hasGrown = false;

function useGrowth(): number {
  const [growth, setGrowth] = useState(() => (hasGrown ? 1 : 0));
  useEffect(() => {
    if (hasGrown) return;
    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = requestAnimationFrame(function grow(now) {
      const progress = isCalm
        ? 1
        : Math.min(Math.max(now - start, 0) / GROW_MS, 1);
      setGrowth(1 - (1 - progress) ** 3);
      if (progress < 1) frame = requestAnimationFrame(grow);
      else hasGrown = true;
    });
    // Browsers pause drawing in hidden tabs, and the blocks must not stay flat.
    const finish = setTimeout(() => {
      hasGrown = true;
      setGrowth(1);
    }, GROW_MS + 400);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(finish);
    };
  }, []);
  return growth;
}

/**
 * Irvine as a 3D picture, with block height showing the number of homes. Nothing
 * depends on it alone: the same choices are always in a list or in words nearby.
 */
export function CityBlocks({
  statuses,
  streets,
  focusId,
  onSelect,
}: {
  /** Areas left out are drawn as not chosen. Omit it where nobody has chosen any. */
  statuses?: Record<string, CoverageStatus>;
  /** Streets covered in each area, where those are tracked. */
  streets?: Record<string, StreetCount | null>;
  /** The area to name when the pointer isn't over another one. */
  focusId?: string | null;
  onSelect?: (zoneId: string) => void;
}) {
  const growth = useGrowth();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const blocks = useMemo(
    () => zonesBackToFront.map((zone) => buildBlock(zone, growth)),
    [growth],
  );
  const filled = useMemo(
    () =>
      new Map(
        zonesBackToFront.flatMap((zone) => {
          const count = streets?.[zone.id];
          if (!count?.covered) return [];
          return [
            [zone.id, buildBlock(zone, growth, count.covered / count.total)],
          ];
        }),
      ),
    [growth, streets],
  );
  const named = blocks.find(({ zone }) => zone.id === (hoveredId ?? focusId));
  const streetsNamed = named && streets?.[named.zone.id];
  const statusOf = (id: string) => statuses?.[id] ?? "none";

  return (
    <div
      className="relative w-full"
      style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}` }}
    >
      <svg
        viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}
        role="img"
        aria-label={`3D map of Irvine. Taller blocks have more homes.${
          named ? ` ${named.zone.name} is marked.` : ""
        }`}
        className="size-full"
        onPointerLeave={() => setHoveredId(null)}
      >
        <g className="fill-none stroke-muted/25">
          <path d={roads.main} strokeWidth="1" />
          <path d={roads.freeway} strokeWidth="2.5" />
        </g>
        {blocks.map(({ zone, leftWalls, rightWalls, top }) => (
          <g
            key={zone.id}
            data-zone={zone.id}
            data-status={statusOf(zone.id)}
            className={`status-fill ${onSelect ? "cursor-pointer" : ""}`}
            onPointerEnter={() => setHoveredId(zone.id)}
            onClick={onSelect && (() => onSelect(zone.id))}
          >
            <path
              d={rightWalls}
              className="fill-[color-mix(in_srgb,var(--status)_80%,var(--color-shade))]"
            />
            <path
              d={leftWalls}
              className="fill-[color-mix(in_srgb,var(--status)_65%,var(--color-shade))]"
            />
            <path
              d={top}
              strokeWidth="1"
              className="fill-(--status) stroke-surface"
            />
            {filled.has(zone.id) && (
              <>
                <path
                  d={`${filled.get(zone.id)!.leftWalls}${filled.get(zone.id)!.rightWalls}`}
                  className="fill-[color-mix(in_srgb,var(--color-covered)_80%,var(--color-shade))]"
                />
                <path d={filled.get(zone.id)!.top} className="fill-covered" />
              </>
            )}
          </g>
        ))}
        {named && (
          <path
            d={named.top}
            strokeWidth="2"
            strokeLinejoin="round"
            className="pointer-events-none fill-none stroke-ink"
          />
        )}
      </svg>
      {named && (
        <div
          aria-hidden
          className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center"
          style={{
            left: `${((named.peak[0] - VIEW.x) / VIEW.width) * 100}%`,
            top: `${((named.peak[1] - VIEW.y) / VIEW.height) * 100}%`,
          }}
        >
          <p className="rounded-button bg-ink px-3 py-1.5 text-center text-sm leading-tight whitespace-nowrap text-surface">
            <span className="block font-semibold">{named.zone.name}</span>
            {formatNumber(named.zone.homes)} homes
            {statuses && (
              <span className="hidden sm:inline">
                {" "}
                · {STATUS_ON_MAP[statusOf(named.zone.id)]}
              </span>
            )}
            {streetsNamed && streetsNamed.covered > 0 && (
              <span className="block">
                {streetsNamed.covered} of {streetsNamed.total} streets covered
              </span>
            )}
          </p>
          <span className="h-8 w-px bg-ink" />
        </div>
      )}
    </div>
  );
}
