import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { decodePolyline } from "../lib/polyline";
import { mapStyle } from "../lib/mapStyle";

// Vector map styled in the app's palette (see lib/mapStyle.js) with the route drawn as a glowing line.
// Thumbnails are static; pass `interactive` for a pan/zoom map. MapLibre loads lazily on first use.
export default function RouteMap({ polyline, color = "#ff4433", interactive = false, className = "h-28" }) {
  const el = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!el.current || !polyline) return undefined;
    const pts = decodePolyline(polyline).map(([lat, lng]) => [lng, lat]); // GeoJSON order
    if (pts.length < 2) return undefined;
    let map;
    let cancelled = false;

    // The worker is bundled by Vite (?worker&url) so it ships with the build instead of being looked up at runtime.
    Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url")]).then(([mod, worker]) => {
      const maplibregl = mod.Map ? mod : mod.default;
      maplibregl.setWorkerUrl(worker.default);
      if (cancelled || !el.current) return;
      map = new maplibregl.Map({
        container: el.current,
        style: mapStyle,
        interactive,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        scrollZoom: false,
      });
      // Thumbnails carry no control; the credit line sits under the grid (RecentRoutes). The big map keeps the standard (i) credit.
      if (interactive) {
        map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
      }

      const bounds = pts.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0]));
      map.fitBounds(bounds, { padding: interactive ? 44 : 16, duration: 0 });

      map.once("idle", () => setReady(true));
      map.on("load", () => {
        map.addSource("route", { type: "geojson", data: { type: "Feature", geometry: { type: "LineString", coordinates: pts } } });
        map.addSource("ends", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [
            { type: "Feature", properties: { end: 0 }, geometry: { type: "Point", coordinates: pts[0] } },
            { type: "Feature", properties: { end: 1 }, geometry: { type: "Point", coordinates: pts[pts.length - 1] } },
          ] },
        });
        const line = { "line-cap": "round", "line-join": "round" };
        map.addLayer({ id: "route-glow", type: "line", source: "route", layout: line, paint: { "line-color": color, "line-width": 12, "line-opacity": 0.28, "line-blur": 6 } });
        map.addLayer({ id: "route-casing", type: "line", source: "route", layout: line, paint: { "line-color": "#0a0b0f", "line-width": 6.5, "line-opacity": 0.9 } });
        map.addLayer({ id: "route-line", type: "line", source: "route", layout: line, paint: { "line-color": color, "line-width": 3.5 } });
        map.addLayer({ id: "route-ends", type: "circle", source: "ends", paint: {
          "circle-radius": 5.5,
          "circle-color": ["case", ["==", ["get", "end"], 0], "#ffffff", color],
          "circle-stroke-color": ["case", ["==", ["get", "end"], 0], "#0a0b0f", "#ffffff"],
          "circle-stroke-width": 2,
        } });
      });
    });

    return () => {
      cancelled = true;
      if (map) map.remove();
    };
  }, [polyline, color, interactive]);

  return (
    <div className={`route-map relative ${interactive ? "" : "map-thumb"} ${className}`}>
      <div ref={el} className="h-full w-full" />
      <div className={`skeleton !rounded-none pointer-events-none absolute inset-0 transition-opacity duration-300 ${ready ? "opacity-0" : ""}`} aria-hidden="true" />
    </div>
  );
}
