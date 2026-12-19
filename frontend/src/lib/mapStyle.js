// Custom MapLibre style in the app's palette: raven-black land, powder-blue roads and water.
// Data: OpenFreeMap vector tiles (OpenMapTiles schema, OpenStreetMap data) - free, no key.

const road = (id, classes, color, widths, extra = {}) => ({
  id,
  type: "line",
  source: "omt",
  "source-layer": "transportation",
  filter: ["all", ["in", ["get", "class"], ["literal", classes]], ["!=", ["get", "brunnel"], "tunnel"]],
  layout: { "line-cap": "round", "line-join": "round" },
  paint: { "line-color": color, "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], ...widths], ...extra },
});

export const mapStyle = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: { omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
  layers: [
    { id: "bg", type: "background", paint: { "background-color": "#0a0b0f" } },
    { id: "landcover", type: "fill", source: "omt", "source-layer": "landcover", filter: ["in", ["get", "class"], ["literal", ["wood", "grass", "farmland"]]], paint: { "fill-color": "#0d141b", "fill-opacity": 0.9 } },
    { id: "park", type: "fill", source: "omt", "source-layer": "park", paint: { "fill-color": "#101a24", "fill-opacity": 0.9 } },
    { id: "landuse", type: "fill", source: "omt", "source-layer": "landuse", filter: ["in", ["get", "class"], ["literal", ["residential", "commercial", "industrial", "retail", "cemetery", "school", "hospital"]]], paint: { "fill-color": "#0d1017", "fill-opacity": 0.9 } },
    { id: "water", type: "fill", source: "omt", "source-layer": "water", paint: { "fill-color": "#16273b" } },
    { id: "waterway", type: "line", source: "omt", "source-layer": "waterway", paint: { "line-color": "#1d3350", "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.5, 16, 3] } },
    { id: "building", type: "fill", source: "omt", "source-layer": "building", minzoom: 14, paint: { "fill-color": "#131822", "fill-outline-color": "#1b2433" } },
    { id: "boundary", type: "line", source: "omt", "source-layer": "boundary", filter: ["<=", ["get", "admin_level"], 6], paint: { "line-color": "#2a3b52", "line-dasharray": [3, 2], "line-width": 1 } },
    road("road-path", ["path", "track", "pedestrian"], "#2b3d54", [12, 0.4, 18, 2], { "line-dasharray": [2, 1.5] }),
    road("road-minor", ["minor", "service", "tertiary"], "#2c3f57", [10, 0.4, 14, 1.2, 18, 7]),
    road("road-secondary", ["secondary", "primary"], "#4a6684", [8, 0.6, 14, 2.2, 18, 11]),
    road("road-major", ["motorway", "trunk"], "#7f9fc2", [6, 0.8, 14, 3, 18, 13]),
    { id: "rail", type: "line", source: "omt", "source-layer": "transportation", filter: ["==", ["get", "class"], "rail"], paint: { "line-color": "#22324a", "line-width": 1, "line-dasharray": [4, 3] } },
    { id: "road-label", type: "symbol", source: "omt", "source-layer": "transportation_name", minzoom: 13, layout: { "symbol-placement": "line", "text-field": ["coalesce", ["get", "name:latin"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": 10 }, paint: { "text-color": "#7f9fc2", "text-halo-color": "#0a0b0f", "text-halo-width": 1.5 } },
    { id: "water-label", type: "symbol", source: "omt", "source-layer": "water_name", layout: { "text-field": ["coalesce", ["get", "name:latin"], ["get", "name"]], "text-font": ["Noto Sans Italic"], "text-size": 11 }, paint: { "text-color": "#4f6f94", "text-halo-color": "#0a0b0f", "text-halo-width": 1.2 } },
    { id: "place-label", type: "symbol", source: "omt", "source-layer": "place", filter: ["in", ["get", "class"], ["literal", ["city", "town", "village", "suburb", "neighbourhood"]]], layout: { "text-field": ["coalesce", ["get", "name:latin"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": ["interpolate", ["linear"], ["zoom"], 8, 10, 14, 13], "text-transform": "uppercase", "text-letter-spacing": 0.12 }, paint: { "text-color": "#b3d4f2", "text-halo-color": "#0a0b0f", "text-halo-width": 1.6 } },
  ],
};

