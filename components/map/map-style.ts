import type {
  DataDrivenPropertyValueSpecification,
  StyleSpecification,
} from "maplibre-gl";
import type { CoverageStatus } from "@/lib/map/coverage";

/** The map draws on a canvas, so brand colors are read from the page's tokens. */
function token(name: string): string {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(`--color-${name}`)
    .trim();
}

type Expression<T> = DataDrivenPropertyValueSpecification<T>;

const byStatus = <T>(values: Record<CoverageStatus, T>) =>
  [
    "match",
    ["get", "status"],
    "marketed",
    values.marketed,
    "testing",
    values.testing,
    "chosen",
    values.chosen,
    values.none,
  ] as unknown as Expression<T>;

const isOn = (state: "selected" | "hovered") =>
  ["boolean", ["feature-state", state], false] as const;

const NO_DATA = { type: "FeatureCollection" as const, features: [] };

// Names are drawn with the visitor's own fonts, so nothing else is downloaded.
const FONT = ["Geist", "system-ui"];
// The map reads the weight from the first name, then uses the first font it finds.
const BOLD_FONT = ["Geist Bold", ...FONT];

export function mapStyle(): StyleSpecification {
  const ink = token("ink");
  const muted = token("muted");
  const line = token("line");
  const canvas = token("canvas");
  const surface = token("surface");
  const signal = token("signal");
  const soft = token("signal-soft");
  const kind = (value: string) =>
    ["==", ["get", "kind"], value] as ["==", ["get", string], string];

  return {
    version: 8,
    sources: {
      states: { type: "geojson", data: "/map/us-states.geojson" },
      base: { type: "geojson", data: "/map/irvine-base.geojson" },
      zones: { type: "geojson", data: NO_DATA, promoteId: "id" },
      labels: { type: "geojson", data: NO_DATA },
    },
    layers: [
      { id: "background", type: "background", paint: { "background-color": line } },
      {
        id: "states",
        type: "fill",
        source: "states",
        paint: { "fill-color": canvas },
      },
      {
        id: "state-lines",
        type: "line",
        source: "states",
        maxzoom: 10,
        paint: { "line-color": muted, "line-opacity": 0.5, "line-width": 0.8 },
      },
      {
        id: "parks",
        type: "fill",
        source: "base",
        minzoom: 9,
        filter: kind("park"),
        paint: { "fill-color": soft },
      },
      {
        id: "water",
        type: "fill",
        source: "base",
        minzoom: 9,
        filter: kind("water"),
        paint: { "fill-color": line },
      },
      {
        id: "zones",
        type: "fill",
        source: "zones",
        minzoom: 8,
        paint: {
          "fill-color": byStatus({
            none: muted,
            chosen: signal,
            testing: signal,
            marketed: signal,
          }),
          "fill-opacity": [
            "+",
            byStatus({ none: 0.08, chosen: 0.15, testing: 0.32, marketed: 0.55 }),
            ["case", isOn("hovered"), 0.1, 0],
          ] as unknown as Expression<number>,
        },
      },
      {
        id: "streets",
        type: "line",
        source: "base",
        minzoom: 12.5,
        filter: ["in", ["get", "kind"], ["literal", ["local", "minor"]]],
        paint: {
          "line-color": surface,
          "line-width": ["interpolate", ["linear"], ["zoom"], 12.5, 0.6, 16, 6],
        },
      },
      {
        id: "main-roads",
        type: "line",
        source: "base",
        minzoom: 9,
        filter: kind("main"),
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": surface,
          "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.6, 12, 2, 16, 9],
        },
      },
      {
        id: "freeways",
        type: "line",
        source: "base",
        minzoom: 8,
        filter: kind("freeway"),
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": muted,
          "line-opacity": 0.45,
          "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.8, 12, 2.5, 16, 8],
        },
      },
      {
        id: "zone-lines",
        type: "line",
        source: "zones",
        minzoom: 8,
        paint: {
          "line-color": byStatus({
            none: muted,
            chosen: signal,
            testing: signal,
            marketed: signal,
          }),
          "line-opacity": byStatus({ none: 0.45, chosen: 1, testing: 1, marketed: 1 }),
          "line-width": byStatus({ none: 0.8, chosen: 2, testing: 2, marketed: 2 }),
        },
      },
      {
        id: "zone-selected",
        type: "line",
        source: "zones",
        minzoom: 8,
        paint: {
          "line-color": ink,
          "line-width": 3.5,
          "line-opacity": ["case", isOn("selected"), 1, 0] as unknown as Expression<number>,
        },
      },
      {
        id: "street-names",
        type: "symbol",
        source: "base",
        minzoom: 13.5,
        filter: ["all", ["==", ["geometry-type"], "LineString"], ["has", "name"]],
        layout: {
          "symbol-placement": "line",
          "text-field": ["get", "name"],
          "text-font": FONT,
          "text-size": 12,
        },
        paint: { "text-color": muted, "text-halo-color": surface, "text-halo-width": 1.5 },
      },
      {
        id: "zone-names",
        type: "symbol",
        source: "labels",
        minzoom: 10,
        layout: {
          "text-field": ["get", "label"],
          "text-font": BOLD_FONT,
          "text-size": ["interpolate", ["linear"], ["zoom"], 10, 12, 13, 15],
          "text-max-width": 8,
          // When names don't all fit, the owner's own areas win.
          "symbol-sort-key": ["get", "order"],
          "text-padding": 4,
        },
        paint: { "text-color": ink, "text-halo-color": surface, "text-halo-width": 1.8 },
      },
      {
        id: "state-names",
        type: "symbol",
        source: "states",
        minzoom: 3,
        maxzoom: 7,
        layout: { "text-field": ["get", "name"], "text-font": FONT, "text-size": 12 },
        paint: { "text-color": muted, "text-halo-color": canvas, "text-halo-width": 1.5 },
      },
    ],
  };
}
