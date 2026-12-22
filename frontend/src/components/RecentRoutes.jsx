import { useEffect, useState } from "react";
import { getGarminActivities, getRecentRoutes } from "../api/client";
import RouteMap from "./RouteMap";
import SportBadge, { sportKind } from "./SportBadge";
import { CardSkeleton } from "./Skeleton";

const MI = 1609.344;
const COLOR = { run: "#ff4433", bike: "#b3d4f2" };

const dayLabel = (a) => {
  const [y, m, d] = (a.startLocal || a.start).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
};
const fmtDur = (s) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}`;
const paceOf = (sec, meters) => {
  const p = sec / (meters / MI);
  return `${Math.floor(p / 60)}:${String(Math.round(p % 60)).padStart(2, "0")}/mi`;
};

// Normalises Garmin activity rows (with or without a route) to one shape.
const normalise = (a) => ({ id: `g${a.id}`, kind: sportKind(a.typeKey), name: a.name, when: a, meters: a.distanceMeter, sec: a.durationSec, climbM: a.elevationGainM, hr: a.avgHr, typeKey: a.typeKey, polyline: a.routePolyline || null });

function stats(r) {
  return [
    `${dayLabel(r.when)} · ${fmtDur(r.sec)}`,
    r.kind === "run" ? paceOf(r.sec, r.meters) : null,
    r.climbM != null ? `${Math.round(r.climbM * 3.281)} ft` : null,
  ].filter(Boolean).join(" · ");
}

// Real-map tile.
function MapTile({ r, selected, onSelect }) {
  return (
    <button onClick={onSelect} className={`card card-hover overflow-hidden text-left ${selected ? "!border-usa-red/70 shadow-glow-red" : ""}`}>
      <div className="relative">
        <RouteMap polyline={r.polyline} color={COLOR[r.kind]} className="h-28 pointer-events-none" />
        <div className="absolute bottom-2 right-3 z-[500] rounded-md bg-surface/70 px-2 py-0.5 backdrop-blur">
          <span className="num text-lg font-semibold text-white">{(r.meters / MI).toFixed(1)}</span>
          <span className="ml-1 text-[10px] text-gray-300">mi</span>
        </div>
      </div>
      <div className="p-3">
        <div className="truncate text-sm font-semibold text-white">{r.name}</div>
        <div className="mt-0.5 text-[11px] text-gray-400">{stats(r)}</div>
      </div>
    </button>
  );
}

// Fallback when no outdoor route exists yet: same layout with the start pin on a grid.
function PlainTile({ r }) {
  const color = COLOR[r.kind] || "#b3d4f2";
  return (
    <div className="card card-hover overflow-hidden">
      <div className="relative h-28" style={{ background: "linear-gradient(160deg, rgba(179,212,242,0.16), rgba(10,11,15,0.5))" }}>
        <svg viewBox="0 0 120 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {[20, 40, 60, 80].map((y) => <line key={y} x1="0" x2="120" y1={y} y2={y} stroke="rgba(179,212,242,0.1)" />)}
          {[24, 48, 72, 96].map((x) => <line key={x} y1="0" y2="100" x1={x} x2={x} stroke="rgba(179,212,242,0.1)" />)}
        </svg>
        <div className="absolute left-3 top-3"><SportBadge sport={r.typeKey} /></div>
        <div className="absolute bottom-2.5 right-3 text-right">
          <div className="num text-3xl font-semibold leading-none text-white">{(r.meters / MI).toFixed(1)}<span className="ml-1 text-xs font-medium text-gray-300">mi</span></div>
        </div>
        <span className="absolute bottom-3 left-3 h-2.5 w-2.5 rounded-full" style={{ background: color, boxShadow: `0 0 0 4px ${color}33` }} title="Start" />
      </div>
      <div className="p-3">
        <div className="truncate text-sm font-semibold text-white">{r.name || (r.kind === "run" ? "Run" : "Ride")}</div>
        <div className="mt-0.5 text-[11px] text-gray-400">{stats(r)}</div>
      </div>
    </div>
  );
}

export default function RecentRoutes() {
  const [routes, setRoutes] = useState(null);
  const [fallback, setFallback] = useState(null);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    getRecentRoutes(5)
      .then((rows) => {
        const mapped = rows.map(normalise);
        setRoutes(mapped);
        if (!mapped.length) {
          getGarminActivities(30)
            .then((a) => setFallback(a.filter((x) => ["run", "bike"].includes(sportKind(x.typeKey)) && x.distanceMeter > 400).slice(0, 4).map(normalise)))
            .catch(() => setFallback([]));
        }
      })
      .catch(() => setRoutes([]));
  }, []);

  if (routes?.length) {
    const big = routes[Math.min(selected, routes.length - 1)];
    return (
      <div>
        <h2 className="section-title mb-3">Recent routes</h2>
        <div className="card mb-3 overflow-hidden">
          <RouteMap key={big.id} polyline={big.polyline} color={COLOR[big.kind]} interactive className="h-64 sm:h-80" />
          <div className="flex flex-wrap items-center justify-between gap-2 p-4">
            <div className="min-w-0">
              <div className="eyebrow !text-usa-red">{big.kind === "run" ? "Run" : "Ride"} · {dayLabel(big.when)}</div>
              <div className="display truncate text-lg font-semibold text-white">{big.name}</div>
            </div>
            <div className="flex gap-5 text-right">
              <div><div className="num text-2xl font-semibold text-white">{(big.meters / MI).toFixed(1)}<span className="ml-1 text-xs text-gray-400">mi</span></div><div className="eyebrow !text-[9px]">Distance</div></div>
              <div><div className="num text-2xl font-semibold text-white">{fmtDur(big.sec)}</div><div className="eyebrow !text-[9px]">Time</div></div>
              {big.kind === "run" && <div><div className="num text-2xl font-semibold text-white">{paceOf(big.sec, big.meters).replace("/mi", "")}</div><div className="eyebrow !text-[9px]">Pace /mi</div></div>}
              {big.climbM != null && <div><div className="num text-2xl font-semibold text-white">{Math.round(big.climbM * 3.281)}<span className="ml-1 text-xs text-gray-400">ft</span></div><div className="eyebrow !text-[9px]">Climb</div></div>}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {routes.slice(0, 4).map((r, i) => <MapTile key={r.id} r={r} selected={i === selected} onSelect={() => setSelected(i)} />)}
        </div>
        <p className="mt-2 text-[10px] text-gray-500">Map data © OpenStreetMap contributors · tiles by OpenFreeMap · © OpenMapTiles. Route start and end are trimmed for privacy.</p>
      </div>
    );
  }

  // Still fetching (routes, or the fallback list when there are none): hold the section's space.
  if (routes === null || (routes.length === 0 && fallback === null)) {
    return (
      <div>
        <h2 className="section-title mb-3">Recent routes</h2>
        <CardSkeleton className="mb-3 h-[22rem] sm:h-[26rem]" lines={2} label="Loading routes" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <CardSkeleton key={i} className="h-44" lines={2} label="Loading routes" />)}
        </div>
      </div>
    );
  }
  if (!fallback?.length) return null;
  return (
    <div>
      <h2 className="section-title mb-3">Recent routes</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {fallback.map((r) => <PlainTile key={r.id} r={r} />)}
      </div>
    </div>
  );
}
