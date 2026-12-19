import { useEffect, useState } from "react";
import { getGarminActivities } from "../api/client";
import SportBadge, { sportKind } from "./SportBadge";

const MI = 1609.344;
const COLOR = { run: "#ff4433", bike: "#b3d4f2" };

const dayLabel = (a) => {
  const [y, m, d] = (a.startLocal || a.start).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
};
const fmtDur = (s) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}`;
const pace = (a) => {
  const sec = a.durationSec / (a.distanceMeter / MI);
  return `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}/mi`;
};

// Map-tile layout. Garmin's personal API only returns each activity's start/end point, not the GPS
// track, so the tile shows the start pin on a grid; `a.route` (an SVG path) will draw the line once
// a route source is connected.
function RouteTile({ a }) {
  const k = sportKind(a.typeKey);
  const color = COLOR[k] || "#b3d4f2";
  return (
    <div className="card card-hover overflow-hidden">
      <div className="relative h-28" style={{ background: "linear-gradient(160deg, rgba(179,212,242,0.16), rgba(10,11,15,0.5))" }}>
        <svg viewBox="0 0 120 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {[20, 40, 60, 80].map((y) => <line key={y} x1="0" x2="120" y1={y} y2={y} stroke="rgba(179,212,242,0.1)" />)}
          {[24, 48, 72, 96].map((x) => <line key={x} y1="0" y2="100" x1={x} x2={x} stroke="rgba(179,212,242,0.1)" />)}
          {a.route && <path d={a.route} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
        <div className="absolute left-3 top-3"><SportBadge sport={a.typeKey} /></div>
        <div className="absolute bottom-2.5 right-3 text-right">
          <div className="num text-3xl font-semibold leading-none text-white">{(a.distanceMeter / MI).toFixed(1)}<span className="ml-1 text-xs font-medium text-gray-300">mi</span></div>
        </div>
        <span className="absolute bottom-3 left-3 h-2.5 w-2.5 rounded-full ring-4" style={{ background: color, boxShadow: `0 0 0 4px ${color}33` }} title="Start" />
      </div>
      <div className="p-3">
        <div className="truncate text-sm font-semibold text-white">{a.name || (k === "run" ? "Run" : "Ride")}</div>
        <div className="mt-0.5 text-[11px] text-gray-400">
          {dayLabel(a)} · {fmtDur(a.durationSec)}
          {k === "run" ? ` · ${pace(a)}` : ""}
          {a.elevationGainM != null ? ` · ${Math.round(a.elevationGainM * 3.281)} ft` : ""}
        </div>
      </div>
    </div>
  );
}

export default function RecentRoutes() {
  const [acts, setActs] = useState(null);
  useEffect(() => {
    getGarminActivities(30).then(setActs).catch(() => setActs([]));
  }, []);
  const recent = (acts || []).filter((a) => ["run", "bike"].includes(sportKind(a.typeKey)) && a.distanceMeter > 400).slice(0, 4);
  if (!recent.length) return null;
  return (
    <div>
      <h2 className="section-title mb-3">Recent routes</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {recent.map((a) => <RouteTile key={a.id} a={a} />)}
      </div>
    </div>
  );
}
