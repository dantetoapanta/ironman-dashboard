import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { decodePolyline } from "../lib/polyline";
import { mapStyle } from "../lib/mapStyle";

// Vector map styled in the app's palette (see lib/mapStyle.js) with the route drawn as a glowing line.
//
// Phone-friendly by design:
//  - Nothing loads until the map is near the screen (IntersectionObserver), so MapLibre's chunk and tiles
//    don't compete with the first paint.
//  - Thumbnails render once, one at a time, then become a plain image and release their WebGL context.
//    Only the big interactive map stays live (Home used to hold five GL contexts at once).

let loader;
const loadMapLibre = () =>
  (loader ||= Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url")]).then(([mod, worker]) => {
    const maplibregl = mod.Map ? mod : mod.default;
    // The worker is bundled by Vite (?worker&url) so it ships with the build instead of being looked up at runtime.
    maplibregl.setWorkerUrl(worker.default);
    return maplibregl;
  }));

// Thumbnails queue up so only one throwaway map renders at a time.
let queue = Promise.resolve();
const enqueue = (job) => {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
};

function buildMap(maplibregl, container, pts, color, { interactive, snapshot }) {
  const map = new maplibregl.Map({
    container,
    style: mapStyle,
    interactive,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
    scrollZoom: false,
    fadeDuration: 0,
    canvasContextAttributes: snapshot ? { preserveDrawingBuffer: true } : undefined,
  });
  // Thumbnails carry no control; the credit line sits under the grid (RecentRoutes). The big map keeps the standard (i) credit.
  if (interactive) {
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
  }
  const bounds = pts.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0]));
  map.fitBounds(bounds, { padding: interactive ? 44 : 16, duration: 0 });

  map.on("load", () => {
    map.addSource("route", { type: "geojson", data: { type: "Feature", geometry: { type: "LineString", coordinates: pts } } });
    map.addSource("ends", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: [
          { type: "Feature", properties: { end: 0 }, geometry: { type: "Point", coordinates: pts[0] } },
          { type: "Feature", properties: { end: 1 }, geometry: { type: "Point", coordinates: pts[pts.length - 1] } },
        ],
      },
    });
    const line = { "line-cap": "round", "line-join": "round" };
    map.addLayer({ id: "route-glow", type: "line", source: "route", layout: line, paint: { "line-color": color, "line-width": 12, "line-opacity": 0.28, "line-blur": 6 } });
    map.addLayer({ id: "route-casing", type: "line", source: "route", layout: line, paint: { "line-color": "#0a0b0f", "line-width": 6.5, "line-opacity": 0.9 } });
    map.addLayer({ id: "route-line", type: "line", source: "route", layout: line, paint: { "line-color": color, "line-width": 3.5 } });
    map.addLayer({
      id: "route-ends",
      type: "circle",
      source: "ends",
      paint: {
        "circle-radius": 5.5,
        "circle-color": ["case", ["==", ["get", "end"], 0], "#ffffff", color],
        "circle-stroke-color": ["case", ["==", ["get", "end"], 0], "#0a0b0f", "#ffffff"],
        "circle-stroke-width": 2,
      },
    });
  });
  return map;
}

// Resolves once the map has drawn everything (route layers included), or after a timeout.
const whenDrawn = (map, ms = 9000) =>
  new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    const check = () => {
      if (map.getLayer("route-ends") && map.loaded()) {
        clearTimeout(t);
        resolve();
      } else map.once("idle", check);
    };
    map.once("idle", check);
  });

export default function RouteMap({ polyline, color = "#ff4433", interactive = false, className = "h-28" }) {
  const wrap = useRef(null);
  const el = useRef(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [image, setImage] = useState(null);

  // Wait until the map is within ~one screen of the viewport.
  useEffect(() => {
    const node = wrap.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near || !el.current || !polyline) return undefined;
    const pts = decodePolyline(polyline).map(([lat, lng]) => [lng, lat]); // GeoJSON order
    if (pts.length < 2) return undefined;
    let map;
    let cancelled = false;
    const container = el.current;

    if (interactive) {
      loadMapLibre().then((maplibregl) => {
        if (cancelled) return;
        map = buildMap(maplibregl, container, pts, color, { interactive: true, snapshot: false });
        map.once("idle", () => setReady(true));
      });
    } else {
      enqueue(async () => {
        if (cancelled) return;
        const maplibregl = await loadMapLibre();
        if (cancelled) return;
        map = buildMap(maplibregl, container, pts, color, { interactive: false, snapshot: true });
        await whenDrawn(map);
        if (cancelled) return;
        try {
          setImage(map.getCanvas().toDataURL("image/jpeg", 0.88));
        } catch {
          setReady(true); // couldn't read the canvas back: leave the live map in place
          return;
        }
        map.remove();
        map = null;
      });
    }

    return () => {
      cancelled = true;
      if (map) map.remove();
    };
  }, [near, polyline, color, interactive]);

  return (
    <div ref={wrap} className={`route-map relative ${interactive ? "" : "map-thumb"} ${className}`}>
      {image ? (
        <img src={image} alt="" className="h-full w-full object-cover" draggable="false" />
      ) : (
        <div ref={el} className="h-full w-full" />
      )}
      <div
        className={`skeleton !rounded-none pointer-events-none absolute inset-0 transition-opacity duration-300 ${ready || image ? "opacity-0" : ""}`}
        aria-hidden="true"
      />
    </div>
  );
}
