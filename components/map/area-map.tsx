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
import { mapStyle } from "./map-style";

const [west, south, east, north] = irvine.bounds;
const IRVINE: [number, number, number, number] = [west, south, east, north];
/** The lower 48 states. Alaska and Hawaii are a short drag away. */
const USA: [number, number, number, number] = [-125, 24.4, -66.9, 49.4];
const FIT = { padding: 16 };

const CREDIT =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · U.S. Census Bureau';

/** A small picture of the country with one working city. Reports clicks only. */
export function AreaMap({
  coverage,
  selectedId,
  onSelect,
  children,
}: {
  coverage: ZoneCoverage[];
  selectedId: string | null;
  onSelect: (zoneId: string | null) => void;
  /** Details of the selected area, shown over the bottom of the map. */
  children?: ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [shapes, setShapes] = useState<FeatureCollection | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    let isGone = false;
    let made: MapLibreMap | undefined;
    let marker: Marker | undefined;

    async function start() {
      const [maplibre, response] = await Promise.all([
        import("maplibre-gl"),
        fetch("/map/irvine-zones.geojson"),
      ]);
      if (!response.ok) throw new Error("The map areas didn't load");
      const zones: FeatureCollection = await response.json();
      if (isGone || !container.current) return;

      maplibre.setWorkerUrl(
        new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href,
      );
      const next = new maplibre.Map({
        container: container.current,
        style: mapStyle(),
        bounds: IRVINE,
        fitBoundsOptions: FIT,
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
      next.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");

      const pin = document.createElement("button");
      pin.type = "button";
      pin.textContent = "Irvine";
      pin.className =
        "min-h-11 rounded-button bg-signal px-3 font-medium text-surface";
      pin.onclick = () => next.fitBounds(IRVINE, FIT);
      marker = new maplibre.Marker({ element: pin, anchor: "bottom" }).setLngLat([
        (west + east) / 2,
        (south + north) / 2,
      ]);
      // The pin stands in for the city when its neighborhoods are too small to see.
      const updatePin = () => {
        if (next.getZoom() < 8) marker?.addTo(next);
        else marker?.remove();
      };
      next.on("zoom", updatePin);

      let hovered: string | undefined;
      const hover = (id?: string) => {
        if (id === hovered) return;
        if (hovered) next.setFeatureState({ source: "zones", id: hovered }, { hovered: false });
        if (id) next.setFeatureState({ source: "zones", id }, { hovered: true });
        hovered = id;
        next.getCanvas().style.cursor = id ? "pointer" : "";
      };
      next.on("mousemove", "zones", ({ features }) => hover(features?.[0]?.properties.id));
      next.on("mouseleave", "zones", () => hover());
      next.on("click", ({ point }) => {
        const [hit] = next.queryRenderedFeatures(point, { layers: ["zones"] });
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
        setShapes(zones);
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
    const zones: FeatureCollection = {
      ...shapes,
      features: shapes.features.map((shape) => ({
        ...shape,
        properties: {
          id: shape.properties!.id,
          status: byId.get(shape.properties!.id)?.status ?? "none",
        },
      })),
    };
    map.getSource<GeoJSONSource>("zones")?.setData(zones);
    map.getSource<GeoJSONSource>("labels")?.setData({
      type: "FeatureCollection",
      features: coverage.map(({ zone, status }) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: zone.center },
        properties: {
          label:
            status === "none" ? zone.name : `${zone.name}\n${STATUS_ON_MAP[status]}`,
          order: status === "none" ? 1_000_000 - zone.homes : -zone.homes,
        },
      })),
    });
  }, [map, shapes, coverage]);

  useEffect(() => {
    if (!map || !selectedId) return;
    const feature = { source: "zones", id: selectedId };
    map.setFeatureState(feature, { selected: true });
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
    return () => {
      // The map may already be gone if the visitor left the page.
      if (map.getSource("zones")) map.setFeatureState(feature, { selected: false });
    };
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
          onClick={() => map?.fitBounds(IRVINE, FIT)}
        >
          Show Irvine
        </Button>
        <Button
          variant="secondary"
          disabled={!map}
          onClick={() => map?.fitBounds(USA, FIT)}
        >
          Show the whole USA
        </Button>
      </div>
    </div>
  );
}
