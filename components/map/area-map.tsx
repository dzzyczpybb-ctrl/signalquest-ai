"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { FeatureCollection, Polygon } from "geojson";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/display";
import { formatDate } from "@/lib/format";
import { STATUS_ON_MAP } from "@/lib/labels";
import type { ZoneCoverage } from "@/lib/map/coverage";
import type { StreetShapes } from "@/lib/map/streets";
import { fillFromLeft } from "@/lib/map/fill";
import { irvine } from "@/lib/map/irvine";
import {
  VIEWS,
  VIEW_LAYERS,
  isShownIn,
  mapStyle,
  type MapView,
} from "./map-style";

const [west, south, east, north] = irvine.bounds;
const IRVINE: [number, number, number, number] = [west, south, east, north];
/** The same areas twice: exact edges for the flat map, slightly smaller for 3D. */
const AREA_SOURCES = ["zones", "blocks"] as const;
type Shapes = Record<(typeof AREA_SOURCES)[number], FeatureCollection>;
/** The lower 48 states. Alaska and Hawaii are a short drag away. */
const USA: [number, number, number, number] = [-125, 24.4, -66.9, 49.4];
const FIT = { padding: 16 };
/** Turned sideways, the city leaves the corners empty, so it can come closer. */
const fitIrvine = (view: MapView, width: number) => ({
  padding: view === "3d" ? -Math.max(width - 240, 0) / 5 : 16,
  ...VIEWS[view],
});

const CREDIT =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · U.S. Census Bureau';

async function loadShapes(name: string): Promise<FeatureCollection> {
  const response = await fetch(`/map/irvine-${name}.geojson`);
  if (!response.ok) throw new Error("The map areas didn't load");
  return response.json();
}

/** Marks an area as selected or hovered in both views. */
function setAreaState(
  map: MapLibreMap,
  id: string,
  state: { selected: boolean } | { hovered: boolean },
) {
  for (const source of AREA_SOURCES)
    // The map may already be gone if the visitor left the page.
    if (map.getSource(source)) map.setFeatureState({ source, id }, state);
}

/** The street under the pointer, or the nearest one within a finger's width. */
function streetAt(map: MapLibreMap, { x, y }: { x: number; y: number }) {
  for (const reach of [1, 6, 14]) {
    const [hit] = map.queryRenderedFeatures(
      [
        [x - reach, y - reach],
        [x + reach, y + reach],
      ],
      { layers: ["street-marks"] },
    );
    if (hit) return hit.properties.id as string;
  }
}

export interface StreetsOnMap {
  shapes: StreetShapes | null;
  /** When each covered street was covered. */
  dates: ReadonlyMap<string, string>;
  onToggle: (streetId: string) => void;
}

/**
 * A small picture of the country with one working city. Reports clicks only. The
 * "streets" view shows the selected area up close.
 */
export function AreaMap({
  coverage,
  selectedId,
  onSelect,
  view,
  onChangeView,
  streets,
  children,
}: {
  coverage: ZoneCoverage[];
  selectedId: string | null;
  onSelect: (zoneId: string | null) => void;
  view: MapView;
  onChangeView: (view: MapView) => void;
  streets?: StreetsOnMap;
  /** Details of the selected area, shown over the bottom of the map. */
  children?: ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [shapes, setShapes] = useState<Shapes | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const onSelectRef = useRef(onSelect);
  const viewRef = useRef(view);
  const onToggleStreetRef = useRef(streets?.onToggle);
  /** The street under the pointer, or the last one tapped. */
  const [pointedId, setPointedId] = useState<string | null>(null);
  useEffect(() => {
    onSelectRef.current = onSelect;
    onToggleStreetRef.current = streets?.onToggle;
    viewRef.current = view;
  });

  useEffect(() => {
    let isGone = false;
    let made: MapLibreMap | undefined;
    let marker: Marker | undefined;

    async function start() {
      const [maplibre, zones, blocks] = await Promise.all([
        import("maplibre-gl"),
        ...AREA_SOURCES.map(loadShapes),
      ]);
      if (isGone || !container.current) return;

      maplibre.setWorkerUrl(
        new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url)
          .href,
      );
      const next = new maplibre.Map({
        container: container.current,
        style: mapStyle(viewRef.current),
        ...VIEWS[viewRef.current],
        bounds: IRVINE,
        fitBoundsOptions: fitIrvine(
          viewRef.current,
          container.current!.clientWidth,
        ),
        minZoom: 1.5,
        maxZoom: 17,
        // Scrolling the page past the map shouldn't zoom it.
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: { compact: false, customAttribution: CREDIT },
      });
      made = next;
      next.touchZoomRotate.disableRotation();
      next.keyboard.disableRotation();
      next.addControl(
        new maplibre.NavigationControl({ showCompass: false }),
        "top-right",
      );

      const pin = document.createElement("button");
      pin.type = "button";
      pin.textContent = "Irvine";
      pin.className =
        "min-h-11 rounded-button bg-signal px-3 font-semibold text-surface";
      pin.onclick = () =>
        next.fitBounds(
          IRVINE,
          fitIrvine(viewRef.current, container.current!.clientWidth),
        );
      marker = new maplibre.Marker({
        element: pin,
        anchor: "bottom",
      }).setLngLat([(west + east) / 2, (south + north) / 2]);
      // The pin stands in for the city when its neighborhoods are too small to see.
      const updatePin = () => {
        if (next.getZoom() < 8) marker?.addTo(next);
        else marker?.remove();
      };
      next.on("zoom", updatePin);

      let hovered: string | undefined;
      const hover = (id?: string) => {
        if (id === hovered) return;
        if (hovered) setAreaState(next, hovered, { hovered: false });
        if (id) setAreaState(next, id, { hovered: true });
        hovered = id;
        next.getCanvas().style.cursor = id ? "pointer" : "";
      };
      next.on("mousemove", ["zones", "zones-3d"], ({ features }) =>
        hover(features?.[0]?.properties.id),
      );
      next.on("mouseleave", ["zones", "zones-3d"], () => hover());
      let street: string | undefined;
      const pointAt = (id?: string) => {
        if (id === street) return;
        const source = "streets";
        if (street)
          next.setFeatureState({ source, id: street }, { hovered: false });
        if (id) next.setFeatureState({ source, id }, { hovered: true });
        street = id;
        next.getCanvas().style.cursor = id ? "pointer" : "";
        setPointedId(id ?? null);
      };
      next.on("mousemove", ({ point }) => {
        if (viewRef.current === "streets") pointAt(streetAt(next, point));
      });
      next.on("click", ({ point }) => {
        if (viewRef.current === "streets") {
          const id = streetAt(next, point);
          pointAt(id);
          if (id) onToggleStreetRef.current?.(id);
          return;
        }
        const [hit] = next.queryRenderedFeatures(point, {
          layers: ["zones", "zones-3d"],
        });
        onSelectRef.current(hit?.properties.id ?? null);
      });
      // Without this, a file that didn't arrive would say "Loading" forever.
      // It also fires, harmlessly, when someone leaves before the map is ready.
      let isReady = false;
      next.on("error", () => {
        if (!isGone && !isReady) setHasFailed(true);
      });
      next.on("load", () => {
        isReady = true;
        if (isGone) return;
        setShapes({ zones, blocks });
        setMap(next);
      });
    }

    start().catch(() => {
      if (!isGone) setHasFailed(true);
    });
    return () => {
      isGone = true;
      marker?.remove();
      made?.remove();
    };
  }, []);

  useEffect(() => {
    if (!map || !shapes) return;
    const byId = new Map(coverage.map((item) => [item.zone.id, item]));
    for (const source of AREA_SOURCES)
      map.getSource<GeoJSONSource>(source)?.setData({
        ...shapes[source],
        features: shapes[source].features.map((shape) => {
          const id = shape.properties!.id;
          const item = byId.get(id);
          return {
            ...shape,
            properties: {
              id,
              status: item?.status ?? "none",
              homes: item?.zone.homes ?? 0,
            },
          };
        }),
      });
    map.getSource<GeoJSONSource>("filled")?.setData({
      type: "FeatureCollection",
      features: shapes.blocks.features.flatMap(({ geometry, properties }) => {
        const item = byId.get(properties!.id);
        if (!item?.streets?.covered) return [];
        const { covered, total } = item.streets;
        const coordinates = fillFromLeft(
          geometry.type === "MultiPolygon"
            ? geometry.coordinates
            : [(geometry as Polygon).coordinates],
          covered / total,
        ) as number[][][][];
        return {
          type: "Feature",
          geometry: { type: "MultiPolygon", coordinates },
          properties: { homes: item.zone.homes },
        };
      }),
    });
    map.getSource<GeoJSONSource>("labels")?.setData({
      type: "FeatureCollection",
      features: coverage.map(({ zone, status, streets: count }) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: zone.center },
        properties: {
          label: [
            zone.name,
            status !== "none" && STATUS_ON_MAP[status],
            count !== null &&
              count.covered > 0 &&
              `${count.covered} of ${count.total} streets`,
          ]
            .filter(Boolean)
            .join("\n"),
          order: status === "none" ? 1_000_000 - zone.homes : -zone.homes,
        },
      })),
    });
  }, [map, shapes, coverage]);

  const shapesOfStreets = streets?.shapes ?? null;
  const dates = streets?.dates;
  useEffect(() => {
    if (!map) return;
    map
      .getSource<GeoJSONSource>("streets")
      ?.setData(shapesOfStreets ?? { type: "FeatureCollection", features: [] });
  }, [map, shapesOfStreets]);
  useEffect(() => {
    if (!map?.getSource("streets") || !shapesOfStreets || !dates) return;
    for (const { properties } of shapesOfStreets.features)
      map.setFeatureState(
        { source: "streets", id: properties.id },
        { covered: dates.has(properties.id) },
      );
  }, [map, shapesOfStreets, dates]);

  // The map is made in the view of the time, and follows every change after that.
  const shownView = useRef<{ view: MapView; areaId: string | null } | null>(
    null,
  );
  useEffect(() => {
    if (!map) return;
    const before = shownView.current;
    const areaId = view === "streets" ? selectedId : null;
    if (before?.view === view && before.areaId === areaId) return;
    shownView.current = { view, areaId };
    for (const layer of Object.keys(VIEW_LAYERS))
      map.setLayoutProperty(
        layer,
        "visibility",
        isShownIn(layer, view) ? "visible" : "none",
      );
    const zone = irvine.zones.find(({ id }) => id === areaId);
    if (zone) {
      const [w, s, e, n] = zone.bounds;
      map.fitBounds([w, s, e, n], { padding: 24, ...VIEWS.streets });
    } else if (before?.view === "streets")
      map.fitBounds(IRVINE, fitIrvine(view, map.getContainer().clientWidth));
    else if (before) map.easeTo(VIEWS[view]);
  }, [map, view, selectedId]);

  useEffect(() => {
    if (!map || !selectedId) return;
    setAreaState(map, selectedId, { selected: true });
    const zone = irvine.zones.find(({ id }) => id === selectedId);
    if (zone && viewRef.current !== "streets") {
      // Move only if the area is out of sight or under the details card, so that
      // most clicks leave the map still.
      const { clientWidth: width, clientHeight: height } = map.getContainer();
      const { x, y } = map.project(zone.center);
      const isOutside = x < 0 || y < 0 || x > width || y > height;
      const isUnderCard = y > height - 220 && (width < 640 || x < 360);
      if (map.getZoom() < 10 || isOutside || isUnderCard)
        map.easeTo({
          center: zone.center,
          zoom: Math.max(map.getZoom(), 10.5),
          offset: [0, -height / 4],
        });
    }
    return () => setAreaState(map, selectedId, { selected: false });
  }, [map, selectedId]);

  const pointed = shapesOfStreets?.features.find(
    ({ properties }) => properties.id === pointedId,
  )?.properties;
  const pointedDate = pointed && dates?.get(pointed.id);

  if (hasFailed)
    return (
      <div className="space-y-3">
        <Alert tone="info" title="The map couldn't be shown">
          You can still choose areas from the list.
        </Alert>
        {children}
      </div>
    );

  return (
    <div className="space-y-3">
      <div className="relative h-[26rem] overflow-hidden rounded-card border border-line bg-canvas lg:h-[36rem]">
        <div
          ref={container}
          role="region"
          aria-label={`Map of Irvine ${view === "streets" ? "streets" : "neighborhoods"}. The list has the same choices.`}
          className="size-full"
        />
        {!map && (
          <p
            role="status"
            className="absolute inset-0 grid place-items-center bg-canvas text-muted"
          >
            Loading the map…
          </p>
        )}
        <div
          role="status"
          className="absolute inset-x-3 bottom-9 sm:right-auto sm:w-80"
        >
          {children}
        </div>
        {view === "streets" && pointed && (
          <p
            aria-hidden
            className="pointer-events-none absolute top-3 left-3 max-w-[calc(100%-5.5rem)] rounded-button bg-ink px-3 py-2 text-sm text-surface"
          >
            <span className="block font-semibold">{pointed.name}</span>
            {pointedDate
              ? `Covered ${formatDate(pointedDate)}`
              : "Not covered yet"}
          </p>
        )}
      </div>
      {view !== "streets" && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={!map}
            onClick={() =>
              map?.fitBounds(
                IRVINE,
                fitIrvine(view, map.getContainer().clientWidth),
              )
            }
          >
            Show Irvine
          </Button>
          <Button
            variant="secondary"
            disabled={!map}
            onClick={() => map?.fitBounds(USA, { ...FIT, ...VIEWS.flat })}
          >
            Show the whole USA
          </Button>
          <Button
            variant="secondary"
            disabled={!map}
            onClick={() => onChangeView(view === "3d" ? "flat" : "3d")}
          >
            {view === "3d" ? "Flat view" : "3D view"}
          </Button>
        </div>
      )}
    </div>
  );
}
