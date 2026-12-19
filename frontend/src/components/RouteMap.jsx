import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { decodePolyline } from "../lib/polyline";

// Real map tiles (OpenStreetMap data, darkened to match the theme) with the route drawn on top.
// Thumbnails are static; pass `interactive` for a pan/zoom map.
export default function RouteMap({ polyline, color = "#ff4433", interactive = false, className = "h-28" }) {
  const el = useRef(null);

  useEffect(() => {
    if (!el.current || !polyline) return undefined;
    const pts = decodePolyline(polyline);
    if (pts.length < 2) return undefined;

    const map = L.map(el.current, {
      zoomControl: interactive,
      dragging: interactive,
      touchZoom: interactive,
      doubleClickZoom: interactive,
      scrollWheelZoom: false,
      boxZoom: false,
      keyboard: false,
      attributionControl: false,
    });
    L.control.attribution({ prefix: false }).addTo(map);
    // OpenStreetMap standard tiles (no key); index.css darkens them to match the theme.
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);

    L.polyline(pts, { color, weight: 10, opacity: 0.22, lineCap: "round", lineJoin: "round" }).addTo(map); // glow
    const line = L.polyline(pts, { color, weight: 3.5, opacity: 1, lineCap: "round", lineJoin: "round" }).addTo(map);
    L.circleMarker(pts[0], { radius: 5, color: "#0a0b0f", weight: 2, fillColor: "#ffffff", fillOpacity: 1 }).addTo(map);
    L.circleMarker(pts[pts.length - 1], { radius: 5, color: "#ffffff", weight: 2, fillColor: color, fillOpacity: 1 }).addTo(map);
    map.fitBounds(line.getBounds(), { padding: [interactive ? 36 : 14, interactive ? 36 : 14] });

    return () => map.remove();
  }, [polyline, color, interactive]);

  return <div ref={el} className={`route-map ${className}`} />;
}
