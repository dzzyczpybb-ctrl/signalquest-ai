import type {
  DataDrivenPropertyValueSpecification,
  StyleSpecification,
} from "maplibre-gl";
import type { CoverageStatus } from "@/lib/map/coverage";

/** The map draws on a canvas, so brand colors are read from the page's tokens. */
function token(name: string): string {
  const color = getComputedStyle(document.documentElement)
    .getPropertyValue(`--color-${name}`)
    .trim();
  // The build shortens #ffffff to #fff.
  return /^#.{3}$/.test(color) ? color.replace(/[^#]/g, "$&$&") : color;
}

/** The same shares as `status-fill` in app/globals.css. */
const STATUS_MIX = {
  none: ["muted", 0.16],
  chosen: ["signal", 0.3],
  marketed: ["signal", 0.58],
  testing: ["signal", 0.92],
} as const;

/** Blends two #rrggbb colors, as CSS color-mix does. */
function mix(color: string, share: number, base: string): string {
  const part = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return `rgb(${[1, 3, 5]
    .map((at) =>
      Math.round(part(color, at) * share + part(base, at) * (1 - share)),
    )
    .join()})`;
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

const isOn = (state: "selected" | "hovered" | "covered") =>
  ["boolean", ["feature-state", state], false] as const;

const NO_DATA = { type: "FeatureCollection" as const, features: [] };

// Names are drawn with the visitor's own fonts, so nothing else is downloaded.
const FONT = ["Geist", "system-ui"];
// The map reads the weight from the first name, then uses the first font it finds.
const BOLD_FONT = ["Geist Bold", ...FONT];

/** Meters, exaggerated so the differences show across a whole city. */
const blockMeters = (scale: number, lift: number) => [
  "*",
  scale,
  ["+", 100 + lift, ["*", 0.1, ["get", "homes"]]],
];
/** Blocks sink up close, so the streets can be read. */
const sinking = (lift = 0) =>
  [
    "interpolate",
    ["linear"],
    ["zoom"],
    11.5,
    blockMeters(1, lift),
    13.5,
    blockMeters(0, lift),
  ] as unknown as Expression<number>;
const SEE_THROUGH = [
  "interpolate",
  ["linear"],
  ["zoom"],
  11.5,
  0.96,
  13.5,
  0.3,
] as unknown as number;

export const VIEWS = {
  "3d": { pitch: 48, bearing: -24 },
  flat: { pitch: 0, bearing: 0 },
  /** One area up close, to mark its streets. */
  streets: { pitch: 0, bearing: 0 },
};
export type MapView = keyof typeof VIEWS;

/** Layers that some views hide. All others are always on. */
export const VIEW_LAYERS: Record<string, MapView[]> = {
  "zones-3d": ["3d"],
  "zones-filled": ["3d"],
  zones: ["flat"],
  "zone-lines": ["flat", "streets"],
  "zone-selected": ["flat", "streets"],
  "zone-names": ["3d", "flat"],
  "street-glow": ["streets"],
  "street-marks": ["streets"],
};
export const isShownIn = (layer: string, view: MapView) =>
  VIEW_LAYERS[layer].includes(view);

export function mapStyle(view: MapView): StyleSpecification {
  const ink = token("ink");
  const muted = token("muted");
  const line = token("line");
  const canvas = token("canvas");
  const surface = token("surface");
  const signal = token("signal");
  const soft = token("signal-soft");
  const statusColor = (lift: number) => {
    const of = (status: CoverageStatus) => {
      const [name, share] = STATUS_MIX[status];
      return mix(token(name), Math.min(share + lift, 1), surface);
    };
    return byStatus({
      none: of("none"),
      chosen: of("chosen"),
      marketed: of("marketed"),
      testing: of("testing"),
    });
  };
  const fill = ["case", isOn("hovered"), statusColor(0.12), statusColor(0)];
  const shown = (layer: string) =>
    ({ visibility: isShownIn(layer, view) ? "visible" : "none" }) as const;
  const isCovered = isOn("covered");
  const kind = (value: string) =>
    ["==", ["get", "kind"], value] as ["==", ["get", string], string];

  return {
    version: 8,
    light: { anchor: "viewport", intensity: 0.4, position: [1.2, 250, 20] },
    sources: {
      states: { type: "geojson", data: "/map/us-states.geojson" },
      base: { type: "geojson", data: "/map/irvine-base.geojson" },
      zones: { type: "geojson", data: NO_DATA, promoteId: "id" },
      blocks: { type: "geojson", data: NO_DATA, promoteId: "id" },
      labels: { type: "geojson", data: NO_DATA },
      filled: { type: "geojson", data: NO_DATA },
      streets: { type: "geojson", data: NO_DATA, promoteId: "id" },
    },
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": line },
      },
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
        layout: shown("zones"),
        paint: {
          "fill-color": fill as unknown as Expression<string>,
          // Lets parks and lakes show through.
          "fill-opacity": 0.85,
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
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            9,
            0.6,
            12,
            2,
            16,
            9,
          ],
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
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            8,
            0.8,
            12,
            2.5,
            16,
            8,
          ],
        },
      },
      {
        id: "zone-lines",
        type: "line",
        source: "zones",
        minzoom: 8,
        layout: shown("zone-lines"),
        paint: {
          "line-color": byStatus({
            none: muted,
            chosen: signal,
            testing: signal,
            marketed: signal,
          }),
          "line-opacity": byStatus({
            none: 0.45,
            chosen: 1,
            testing: 1,
            marketed: 1,
          }),
          "line-width": byStatus({
            none: 0.8,
            chosen: 2,
            testing: 2,
            marketed: 2,
          }),
        },
      },
      {
        id: "zone-selected",
        type: "line",
        source: "zones",
        minzoom: 8,
        layout: shown("zone-selected"),
        paint: {
          "line-color": ink,
          "line-width": 3.5,
          "line-opacity": [
            "case",
            isOn("selected"),
            1,
            0,
          ] as unknown as Expression<number>,
        },
      },
      {
        id: "zones-3d",
        type: "fill-extrusion",
        source: "blocks",
        minzoom: 8,
        layout: shown("zones-3d"),
        paint: {
          "fill-extrusion-color": [
            "case",
            isOn("selected"),
            mix(ink, 0.75, surface),
            fill,
          ] as unknown as Expression<string>,
          "fill-extrusion-height": sinking(),
          "fill-extrusion-opacity": SEE_THROUGH,
        },
      },
      {
        // A little taller than the block, so it lies on top of it.
        id: "zones-filled",
        type: "fill-extrusion",
        source: "filled",
        minzoom: 8,
        layout: shown("zones-filled"),
        paint: {
          "fill-extrusion-color": token("covered"),
          "fill-extrusion-height": sinking(40),
          "fill-extrusion-opacity": SEE_THROUGH,
        },
      },
      {
        id: "street-glow",
        type: "line",
        source: "streets",
        layout: { ...shown("street-glow"), "line-cap": "round" },
        paint: {
          "line-color": token("covered"),
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 8, 16, 26],
          "line-blur": ["interpolate", ["linear"], ["zoom"], 12, 6, 16, 18],
          "line-opacity": [
            "case",
            isCovered,
            0.45,
            0,
          ] as unknown as Expression<number>,
        },
      },
      {
        id: "street-marks",
        type: "line",
        source: "streets",
        layout: {
          ...shown("street-marks"),
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": [
            "case",
            isCovered,
            token("covered"),
            isOn("hovered"),
            ink,
            mix(muted, 0.5, surface),
          ] as unknown as Expression<string>,
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            12,
            2,
            14,
            4,
            17,
            12,
          ],
        },
      },
      {
        id: "street-names",
        type: "symbol",
        source: "base",
        minzoom: 13.5,
        filter: [
          "all",
          ["==", ["geometry-type"], "LineString"],
          ["has", "name"],
        ],
        layout: {
          "symbol-placement": "line",
          "text-field": ["get", "name"],
          "text-font": FONT,
          "text-size": 12,
        },
        paint: {
          "text-color": muted,
          "text-halo-color": surface,
          "text-halo-width": 1.5,
        },
      },
      {
        id: "zone-names",
        type: "symbol",
        source: "labels",
        minzoom: 10,
        layout: {
          ...shown("zone-names"),
          "text-field": ["get", "label"],
          "text-font": BOLD_FONT,
          "text-size": ["interpolate", ["linear"], ["zoom"], 10, 12, 13, 15],
          "text-max-width": 8,
          // When names don't all fit, the owner's own areas win.
          "symbol-sort-key": ["get", "order"],
          "text-padding": 4,
        },
        paint: {
          "text-color": ink,
          "text-halo-color": surface,
          "text-halo-width": 1.8,
        },
      },
      {
        id: "state-names",
        type: "symbol",
        source: "states",
        minzoom: 3,
        maxzoom: 7,
        layout: {
          "text-field": ["get", "name"],
          "text-font": FONT,
          "text-size": 12,
        },
        paint: {
          "text-color": muted,
          "text-halo-color": canvas,
          "text-halo-width": 1.5,
        },
      },
    ],
  };
}
