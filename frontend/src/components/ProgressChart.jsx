import { useEffect, useMemo, useState } from "react";
import { getCompareHistory } from "../api/client";
import { CardSkeleton } from "./Skeleton";
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const DISC = {
  run: { label: "Run", color: "#ff4433", unit: "mi", planKey: "runMi", actKey: "runMi" },
  bike: { label: "Bike", color: "#b3d4f2", unit: "mi", planKey: "bikeMi", actKey: "bikeMi" },
  swim: { label: "Swim", color: "#f1f6fc", unit: "yd", planKey: "swimYd", actKey: "swimYd" },
};
const TOOLTIP = { background: "#12141a", border: "1px solid rgba(179,212,242,0.22)", fontSize: 12 };
const fmt = (k, v) => (k === "swim" ? Math.round(v).toLocaleString() : (Math.round(v * 10) / 10).toLocaleString());

// Strava-style progress view: cumulative distance over the last 16 weeks (solid, filled) continuing
// into the next 8 weeks of the plan (dashed), headline numbers on top, weekly bars underneath.
const PAST = 16;
const FUTURE = 8;
const weekLabel = (iso) => new Date(iso.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export default function ProgressChart({ rows }) {
  const [kind, setKind] = useState("run");
  const [history, setHistory] = useState(null);
  const d = DISC[kind];

  useEffect(() => {
    getCompareHistory(PAST).then(setHistory).catch(() => setHistory([]));
  }, []);

  const model = useMemo(() => {
    if (!history?.length) return null;
    const get = (w) => w.actual?.[d.actKey] || 0;
    let cum = 0;
    const series = history.map((w) => {
      cum += get(w);
      return { wk: weekLabel(w.startDate), actual: Math.round(cum * 10) / 10, plan: null };
    });
    const lastIdx = series.length - 1;
    series[lastIdx].plan = series[lastIdx].actual; // projection starts where you are
    const lastStart = history[lastIdx].startDate;
    const upcoming = rows.filter((r) => r.startDate.slice(0, 10) > lastStart).slice(0, FUTURE);
    let proj = cum;
    for (const r of upcoming) {
      proj += r.planned[d.planKey] || 0;
      series.push({ wk: weekLabel(r.startDate), actual: null, plan: Math.round(proj * 10) / 10 });
    }
    const weekly = history.map((w) => ({ wk: weekLabel(w.startDate), actual: Math.round(get(w) * 10) / 10 }));
    const avg = cum / history.length;
    return { series, weekly, total: cum, avg, thisWeek: get(history[lastIdx]), lastWeek: get(history[lastIdx - 1]) };
  }, [history, rows, d]);

  if (!history) return <CardSkeleton className="h-[26rem]" lines={5} label="Loading progress" />;
  if (!model) return null;
  const { series, weekly, total, avg, thisWeek, lastWeek } = model;
  const delta = thisWeek - lastWeek;
  const gid = `grad-${kind}`;

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">Last {PAST} weeks</div>
          <div className="num mt-1 text-4xl font-semibold text-white">
            {fmt(kind, total)}<span className="ml-1.5 text-sm font-medium text-gray-400">{d.unit}</span>
          </div>
          <div className="mt-1 text-xs text-gray-400">
            {fmt(kind, avg)} {d.unit}/week average{" · "}
            <span style={{ color: delta >= 0 ? d.color : "#9db3cc" }}>{delta >= 0 ? "▲" : "▼"} {fmt(kind, Math.abs(delta))} {d.unit} this week vs last</span>
          </div>
        </div>
        <div className="flex gap-1 rounded-full border border-powder/25 bg-powder/[0.07] p-1">
          {Object.entries(DISC).map(([k, v]) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`rounded-full px-4 py-1.5 sm:px-3.5 sm:py-1 text-xs font-semibold transition-[color,background-color,box-shadow] duration-200 ${kind === k ? "bg-powder text-raven shadow-glow-blue" : "text-gray-300 hover:text-white"}`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={series} margin={{ left: 0, right: 8, top: 8 }}>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={d.color} stopOpacity={0.55} />
                <stop offset="100%" stopColor={d.color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(179,212,242,0.1)" vertical={false} />
            <XAxis dataKey="wk" stroke="#8aa1bd" fontSize={11} interval={2} />
            <YAxis stroke="#8aa1bd" fontSize={11} width={44} tickFormatter={(v) => (kind === "swim" ? `${Math.round(v / 1000)}k` : v)} />
            <Tooltip contentStyle={TOOLTIP} formatter={(v, n) => [`${fmt(kind, v)} ${d.unit}`, n === "plan" ? "Plan (projected)" : "Actual"]} />
            <Line type="monotone" dataKey="plan" name="plan" stroke="#9db3cc" strokeWidth={2} strokeDasharray="5 5" dot={false} connectNulls />
            <Area type="monotone" dataKey="actual" name="actual" stroke={d.color} strokeWidth={2.5} fill={`url(#${gid})`} connectNulls={false} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {weekly.length > 0 && (
        <div className="mt-4">
          <div className="eyebrow mb-1">Weekly {d.label.toLowerCase()} {d.unit}</div>
          <div className="h-24">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly} margin={{ left: 0, right: 8 }}>
                <XAxis dataKey="wk" stroke="#8aa1bd" fontSize={11} />
                <Tooltip contentStyle={TOOLTIP} cursor={{ fill: "rgba(179,212,242,0.06)" }} formatter={(v) => [`${fmt(kind, v)} ${d.unit}`, "Actual"]} />
                <Bar dataKey="actual" fill={d.color} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
