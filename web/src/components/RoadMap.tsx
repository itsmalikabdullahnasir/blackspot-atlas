"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MapType, MapLayerMouseEvent } from "maplibre-gl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BASE } from "@/lib/site";

export type Dot = { lon: number; lat: number; title: string; text: string; deaths: number; rough?: boolean; public?: boolean; t?: number };
export type Spot = { lon: number; lat: number; title: string; text: string; crashes: number; slug: string; t?: number };
/** How many days a new crash keeps its ring in the film. */
const FRESH = 24;
const PK: [[number, number], [number, number]] = [[60.7, 23.5], [77.3, 37.2]];
const points = (rows: (Dot | Spot)[]) => ({
  type: "FeatureCollection" as const,
  features: rows.map((r) => ({ type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [r.lon, r.lat] }, properties: { ...r } })),
});

export function RoadMap({ dots, spots, centre, zoom, onPick, picked, label, until }: {
  dots: Dot[]; spots: Spot[]; centre?: [number, number]; zoom?: number; onPick?: (lon: number, lat: number) => void; picked?: [number, number] | null; label: string;
  /** Day number the film has reached. Nothing after it is drawn. */
  until?: number | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapType | null>(null);
  const pick = useRef(onPick);
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [start] = useState({ centre, zoom, picking: !!onPick });
  useEffect(() => { pick.current = onPick; });

  useEffect(() => {
    let gone = false;
    let made: MapType | undefined;
    (async () => {
      const gl = await import("maplibre-gl");
      if (gone || !box.current) return;
      gl.setWorkerUrl(`${BASE}/map/maplibre-gl-worker.mjs`);
      made = new gl.Map({
        container: box.current,
        style: { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#2a2d31" } }] },
        ...(start.centre ? { center: start.centre, zoom: start.zoom ?? 10 } : { bounds: PK, fitBoundsOptions: { padding: 20 } }),
        cooperativeGestures: true, attributionControl: false, maxZoom: 14,
      });
      map.current = made;
      made.addControl(new gl.NavigationControl({ showCompass: false }), "top-right");
      const tip = new gl.Popup({ closeButton: false, closeOnClick: false, offset: 14, maxWidth: "260px" });
      made.on("load", () => {
        const m = made!;
        const dpr = Math.min(3, Math.ceil(window.devicePixelRatio || 1));
        const side = 40 * dpr; // the yellow diamond of a warning sign, with a black spot
        const c = Object.assign(document.createElement("canvas"), { width: side, height: side }).getContext("2d")!;
        c.scale(dpr, dpr);
        c.beginPath(); c.moveTo(20, 2); c.lineTo(38, 20); c.lineTo(20, 38); c.lineTo(2, 20); c.closePath();
        c.fillStyle = "#ffc91f"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#1f2226"; c.stroke();
        c.beginPath(); c.arc(20, 20, 6.5, 0, 7); c.fillStyle = "#1f2226"; c.fill();
        m.addImage("diamond", c.getImageData(0, 0, side, side), { pixelRatio: dpr });
        m.addSource("areas", { type: "geojson", data: `${BASE}/data/districts.geojson` });
        m.addLayer({ id: "areas", type: "fill", source: "areas", paint: { "fill-color": "#383c42" } });
        m.addLayer({ id: "edges", type: "line", source: "areas", paint: { "line-color": "#2a2d31", "line-width": 1 } });
        m.addSource("roads", { type: "geojson", data: `${BASE}/data/roads.geojson` });
        const width = (a: number, b: number) => ["interpolate", ["linear"], ["zoom"], 4, a, 12, b] as never;
        m.addLayer({ id: "other", type: "line", source: "roads", minzoom: 6, filter: ["==", ["get", "kind"], "other"], paint: { "line-color": "#6d727a", "line-width": width(0.5, 3) } });
        m.addLayer({ id: "main", type: "line", source: "roads", filter: ["==", ["get", "kind"], "main"], paint: { "line-color": "#a9adb3", "line-width": width(0.9, 6) } });
        m.addLayer({ id: "motorway", type: "line", source: "roads", filter: ["==", ["get", "kind"], "motorway"], paint: { "line-color": "#ffffff", "line-width": width(1.3, 8) } });
        for (const id of ["dots", "spots", "picked"]) m.addSource(id, { type: "geojson", data: points([]) });
        for (const [id, colour] of [["dots", "#ff8a80"], ["spots", "#ffc91f"]]) m.addLayer({ id: `${id}-new`, type: "circle", source: id, layout: { visibility: "none" }, paint: { "circle-color": colour, "circle-stroke-color": colour } });
        m.addLayer({
          id: "dots", type: "circle", source: "dots",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["get", "deaths"], 0, 3.5, 5, 7, 20, 12],
            "circle-color": ["case", ["boolean", ["get", "public"], false], "#5cc8ff", [">", ["get", "deaths"], 0], "#ff5a52", "#ffffff"],
            "circle-opacity": ["case", ["boolean", ["get", "rough"], false], 0.35, 0.9],
            "circle-stroke-color": "#2a2d31", "circle-stroke-width": 1,
          },
        });
        m.addLayer({ id: "spots", type: "symbol", source: "spots", layout: { "icon-image": "diamond", "icon-allow-overlap": true, "icon-size": ["interpolate", ["linear"], ["get", "crashes"], 2, 0.62, 6, 1.15], "symbol-sort-key": ["get", "crashes"] } });
        m.addLayer({ id: "picked", type: "symbol", source: "picked", layout: { "icon-image": "diamond", "icon-size": 1.1, "icon-allow-overlap": true } });
        const show = (e: MapLayerMouseEvent) => {
          const f = e.features![0];
          m.getCanvas().style.cursor = f.layer.id === "spots" ? "pointer" : "";
          const el = document.createElement("div");
          el.append(Object.assign(document.createElement("strong"), { textContent: f.properties.title }), Object.assign(document.createElement("div"), { textContent: f.properties.text }));
          tip.setLngLat((f.geometry as unknown as { coordinates: [number, number] }).coordinates).setDOMContent(el).addTo(m);
        };
        for (const id of ["dots", "spots"]) {
          m.on("mousemove", id, show);
          m.on("mouseleave", id, () => { m.getCanvas().style.cursor = start.picking ? "crosshair" : ""; tip.remove(); });
        }
        if (start.picking) {
          m.getCanvas().style.cursor = "crosshair";
          m.on("click", (e) => pick.current?.(e.lngLat.lng, e.lngLat.lat));
        } else {
          m.on("click", "spots", (e: MapLayerMouseEvent) => router.push(`/spot/${e.features![0].properties.slug}`));
          m.on("click", "dots", show);
        }
        setReady(true);
      });
    })().catch(() => setFailed(true));
    return () => { gone = true; made?.remove(); map.current = null; };
  }, [router, start]);

  useEffect(() => {
    if (!ready || !map.current) return;
    (map.current.getSource("dots") as GeoJSONSource).setData(points(dots));
    (map.current.getSource("spots") as GeoJSONSource).setData(points(spots));
    (map.current.getSource("picked") as GeoJSONSource).setData(points(picked ? [{ lon: picked[0], lat: picked[1], title: "", text: "", deaths: 0 }] : []));
  }, [ready, dots, spots, picked]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    const film = until !== null && until !== undefined;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const id of ["dots", "spots"]) {
      m.setFilter(id, film ? ["<=", ["get", "t"], until] : null);
      m.setLayoutProperty(`${id}-new`, "visibility", film ? "visible" : "none");
      if (!film) continue;
      m.setFilter(`${id}-new`, ["all", ["<=", ["get", "t"], until], [">", ["get", "t"], until - FRESH]]);
      const age = ["-", until, ["get", "t"]];
      const big = id === "spots" ? 60 : ["interpolate", ["linear"], ["get", "deaths"], 0, 16, 5, 34, 20, 64];
      const paint = (name: string, value: unknown) => m.setPaintProperty(`${id}-new`, name as never, value as never);
      // people who ask for less motion get a ring that fades and does not grow
      paint("circle-radius", calm ? (id === "spots" ? 26 : 13) : ["interpolate", ["linear"], age, 0, 4, FRESH, big]);
      paint("circle-opacity", ["interpolate", ["linear"], age, 0, 0.55, FRESH, 0]);
      paint("circle-stroke-width", id === "spots" ? 3 : 1.5);
      paint("circle-stroke-opacity", ["interpolate", ["linear"], age, 0, 1, FRESH, 0]);
    }
  }, [ready, until]);

  return (
    <div className="relative h-full w-full bg-tar">
      <div ref={box} role="region" aria-label={label} className="h-full w-full" />
      {failed && <p role="alert" className="absolute inset-0 grid place-items-center text-chalk">The map did not load. The lists on this site have the same facts.</p>}
    </div>
  );
}
