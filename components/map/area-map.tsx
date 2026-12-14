"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { FeatureCollection } from "geojson";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/display";
import { STATUS_ON_MAP } from "@/lib/labels";
import type { ZoneCoverage } from "@/lib/map/coverage";
import { irvine } from "@/lib/map/irvine";
import { VIEWS, VIEW_LAYERS, mapStyle, type MapView } from "./map-style";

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

/** A small picture of the country with one working city. Reports clicks only. */
export function AreaMap({
  coverage,
  selectedId,
  onSelect,
  view,
  onChangeView,
  children,
}: {
  coverage: ZoneCoverage[];
  selectedId: string | null;
  onSelect: (zoneId: string | null) => void;
  view: MapView;
  onChangeView: (view: MapView) => void;
  /** Details of the selected area, shown over the bottom of the map. */
  children?: ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [shapes, setShapes] = useState<Shapes | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const onSelectRef = useRef(onSelect);
  const viewRef = useRef(view);
  useEffect(() => {
    onSelectRef.current = onSelect;
    viewRef.current = view;
  }, [onSelect, view]);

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
      next.on("click", ({ point }) => {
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
    map.getSource<GeoJSONSource>("labels")?.setData({
      type: "FeatureCollection",
      features: coverage.map(({ zone, status }) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: zone.center },
        properties: {
          label:
            status === "none"
              ? zone.name
              : `${zone.name}\n${STATUS_ON_MAP[status]}`,
          order: status === "none" ? 1_000_000 - zone.homes : -zone.homes,
        },
      })),
    });
  }, [map, shapes, coverage]);

  function changeView(next: MapView) {
    onChangeView(next);
    if (!map) return;
    for (const kind of ["3d", "flat"] as const)
      for (const layer of VIEW_LAYERS[kind])
        map.setLayoutProperty(
          layer,
          "visibility",
          kind === next ? "visible" : "none",
        );
    map.easeTo(VIEWS[next]);
  }

  useEffect(() => {
    if (!map || !selectedId) return;
    setAreaState(map, selectedId, { selected: true });
    const zone = irvine.zones.find(({ id }) => id === selectedId);
    if (zone) {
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
          aria-label="Map of Irvine neighborhoods. The list has the same choices."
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
      </div>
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
          onClick={() => changeView(view === "3d" ? "flat" : "3d")}
        >
          {view === "3d" ? "Flat view" : "3D view"}
        </Button>
      </div>
    </div>
  );
}
