import { useEffect, useState } from "react";
import { getCompareWeeks } from "../api/client";
import { localTodayAsUTCDate } from "../lib/date";
import { CardSkeleton } from "./Skeleton";

const DISC = {
  swim: { label: "Swim", color: "#f1f6fc", unit: "yd" },
  bike: { label: "Bike", color: "#b3d4f2", unit: "mi" },
  run: { label: "Run", color: "#ff4433", unit: "mi" },
};

export function currentWeekRow(rows) {
  const today = localTodayAsUTCDate();
  return rows.find((w) => new Date(w.startDate) <= today && new Date(w.endDate) >= today) || rows.find((w) => new Date(w.startDate) > today) || rows[0];
}

// Apple-style rings: first lap in the discipline colour, a second white lap once you pass plan.
function Ring({ kind, actual, planned }) {
  const d = DISC[kind];
  const pct = planned ? actual / planned : 0;
  const r = 44;
  const c = 2 * Math.PI * r;
  const shown = kind === "swim" ? Math.round(actual).toLocaleString() : actual.toFixed(1);
  return (
    <div className="flex flex-col items-center text-center">
      <svg viewBox="0 0 110 110" className="h-28 w-28 sm:h-32 sm:w-32">
        <circle cx="55" cy="55" r={r} fill="none" stroke="rgba(179,212,242,0.12)" strokeWidth="9" />
        <circle cx="55" cy="55" r={r} fill="none" stroke={d.color} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={`${Math.min(pct, 1) * c} ${c}`} transform="rotate(-90 55 55)" style={{ filter: `drop-shadow(0 0 5px ${d.color}66)` }} />
        {pct > 1 && (
          <circle cx="55" cy="55" r={r} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="4" strokeLinecap="round"
            strokeDasharray={`${Math.min(pct - 1, 1) * c} ${c}`} transform="rotate(-90 55 55)" />
        )}
        <text x="55" y="54" textAnchor="middle" className="num" fill="#fff" fontSize="22" fontWeight="600">{shown}</text>
        <text x="55" y="70" textAnchor="middle" fill="#9db3cc" fontSize="10">{d.unit}</text>
      </svg>
      <div className="eyebrow mt-1" style={{ color: kind === "run" ? "#ff4433" : undefined }}>{d.label}</div>
      <div className="text-[11px] text-gray-400">
        {planned ? `${Math.round(pct * 100)}% of ${Math.round(planned).toLocaleString()} ${d.unit}` : "no plan"}
      </div>
    </div>
  );
}

// `rows` (from /compare/weeks) can be passed in; otherwise the component fetches them itself.
export default function WeeklyRings({ rows: given }) {
  const [fetched, setFetched] = useState(null);
  useEffect(() => {
    if (given) return;
    getCompareWeeks().then(setFetched).catch(() => setFetched([]));
  }, [given]);
  const rows = given || fetched;
  if (!rows) return <CardSkeleton className="h-72" lines={4} label="Loading this week" />;
  if (!rows.length) return null;
  const w = currentWeekRow(rows);
  if (!w) return null;
  const a = w.actual || { runMi: 0, bikeMi: 0, swimYd: 0 };
  return (
    <div className="card p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="section-title">This week</h2>
        <div className="text-[11px] text-gray-400">Week {w.weekNumber} · {w.phase}</div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Ring kind="swim" actual={a.swimYd} planned={w.planned.swimYd} />
        <Ring kind="bike" actual={a.bikeMi} planned={w.planned.bikeMi} />
        <Ring kind="run" actual={a.runMi} planned={w.planned.runMi} />
      </div>
      <p className="mt-3 text-[11px] text-gray-500">Rings fill toward this week's plan. A white second lap means you've gone past it.</p>
    </div>
  );
}
