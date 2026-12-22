import { useEffect, useMemo, useState } from "react";
import { getCompareWeek, getCompareWeeks } from "../api/client";
import { fmtUTC, localTodayAsUTCDate } from "../lib/date";
import { disciplineMeta } from "../lib/discipline";
import { BikeSwimChart, KindLegend, WeeklyVolumeChart } from "../components/PlanCharts";
import WeeklyRings from "../components/WeeklyRings";
import ProgressChart from "../components/ProgressChart";
import ScrollTable from "../components/ScrollTable";
import { EmptyState, ErrorState } from "../components/StateCards";
import { PageSkeleton } from "../components/Skeleton";

const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STATUS = {
  hit: { label: "Done", cls: "text-status-done", icon: "✓" },
  partial: { label: "Partial", cls: "text-status-partial", icon: "◐" },
  missed: { label: "Missed", cls: "text-status-missed", icon: "✕" },
  extra: { label: "Extra", cls: "text-status-extra", icon: "+" },
  upcoming: { label: "Upcoming", cls: "text-gray-500", icon: "·" },
};

function pct(actual, planned) {
  if (!planned) return null;
  return Math.round((actual / planned) * 100);
}

function Cell({ planned, actual, unit, future }) {
  if (future || actual == null) return <span className="text-gray-500">{planned ?? "—"}{planned != null && unit}</span>;
  const p = pct(actual, planned);
  const color = p == null ? "text-gray-300" : p >= 90 ? "text-status-done" : p >= 70 ? "text-status-partial" : "text-status-missed";
  return (
    <span>
      <span className={color}>{actual}{unit}</span> <span className="text-gray-500">/ {planned ?? "—"}{unit}</span>
    </span>
  );
}

export default function PlanVsActual() {
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    getCompareWeeks()
      .then((r) => {
        setRows(r);
        const today = localTodayAsUTCDate();
        const cur = r.find((w) => new Date(w.startDate) <= today && new Date(w.endDate) >= today) || r.find((w) => new Date(w.startDate) > today) || r[0];
        if (cur) setSelected(cur.weekNumber);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [attempt]);

  useEffect(() => {
    if (selected == null) return;
    getCompareWeek(selected).then(setDetail).catch(() => setDetail(null));
  }, [selected]);

  const weeks = useMemo(
    () => rows.map((r) => ({ weekNumber: r.weekNumber, startDate: r.startDate, kind: r.kind, runMileage: r.planned.runMi, bikeHours: r.planned.bikeHours, swimYards: r.planned.swimYd, totalHours: r.planned.hours })),
    [rows]
  );
  const actualByWeek = useMemo(() => Object.fromEntries(rows.filter((r) => r.actual && (r.complete || r.actual.count)).map((r) => [r.weekNumber, r.actual])), [rows]);

  if (loading) return <PageSkeleton label="Loading weekly recap" />;
  if (error) return <ErrorState what="your weekly recap" onRetry={() => { setError(false); setLoading(true); setAttempt((n) => n + 1); }} />;
  if (!rows.length) return <EmptyState title="No active plan to compare yet" to="/timeline" action="Open Timeline">Once a plan is active, this page lines it up against what your watch recorded.</EmptyState>;

  const completed = rows.filter((r) => r.complete);
  const totals = completed.reduce(
    (t, r) => ({ pRun: t.pRun + (r.planned.runMi || 0), aRun: t.aRun + (r.actual?.runMi || 0), pBike: t.pBike + (r.planned.bikeHours || 0), aBike: t.aBike + (r.actual?.bikeHours || 0) }),
    { pRun: 0, aRun: 0, pBike: 0, aBike: 0 }
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display gradient-text text-3xl sm:text-4xl font-semibold">Weekly Recap</h1>
        <p className="text-sm text-gray-400 mt-1">
          What the plan asked for next to what your Garmin recorded (Kickr rides arrive through Garmin; duplicate trainer-app rides are merged). Weeks still ahead show the plan only.
        </p>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 no-print">
        {[
          ["recap-week", "This week"],
          ["recap-progress", "Progress"],
          ["recap-plan", "Plan vs actual"],
          ["recap-weeks", "Week by week"],
          ["week-detail", "Day by day"],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => document.getElementById(id)?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
            className="tap shrink-0 rounded-full border border-powder/25 bg-powder/[0.07] px-3.5 py-1.5 text-xs font-medium text-powder"
          >
            {label}
          </button>
        ))}
      </div>

      <div id="recap-week" className="scroll-mt-20"><WeeklyRings rows={rows} /></div>
      <div id="recap-progress" className="scroll-mt-20"><ProgressChart rows={rows} /></div>

      {completed.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          {[
            ["Weeks done", completed.length],
            ["Run miles", `${Math.round(totals.aRun)} / ${Math.round(totals.pRun)}`],
            ["Bike hours", `${Math.round(totals.aBike * 10) / 10} / ${Math.round(totals.pBike * 10) / 10}`],
            ["Run adherence", totals.pRun ? `${Math.round((totals.aRun / totals.pRun) * 100)}%` : "—"],
          ].map(([k, v]) => (
            <div key={k} className="card py-2">
              <div className="text-white font-bold">{v}</div>
              <div className="text-[11px] uppercase text-gray-500">{k}</div>
            </div>
          ))}
        </div>
      )}

      <h2 id="recap-plan" className="section-title scroll-mt-20">Plan vs actual</h2>
      <KindLegend />
      <WeeklyVolumeChart weeks={weeks} actualByWeek={actualByWeek} />
      <BikeSwimChart weeks={weeks} actualByWeek={actualByWeek} />

      <h2 id="recap-weeks" className="section-title scroll-mt-20">Week by week</h2>
      <ScrollTable className="hidden sm:block">
        <table className="sticky-first w-full text-xs border-collapse min-w-[640px]">
          <thead>
            <tr className="text-left text-gray-500 border-b border-border">
              <th className="py-2 pr-3">Wk</th>
              <th className="py-2 pr-3">Starts</th>
              <th className="py-2 pr-3">Run mi (actual / plan)</th>
              <th className="py-2 pr-3">Bike h</th>
              <th className="py-2 pr-3">Swim yd</th>
              <th className="py-2">Strength</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const future = !r.actual;
              return (
                <tr
                  key={r.weekNumber}
                  onClick={() => setSelected(r.weekNumber)}
                  className={`border-b border-border/50 cursor-pointer hover:bg-surface-3 ${selected === r.weekNumber ? "bg-surface-3" : ""}`}
                >
                  <td className="py-1.5 pr-3 text-white font-medium">{r.weekNumber}</td>
                  <td className="py-1.5 pr-3 text-gray-400">{fmtUTC(r.startDate, { month: "short", day: "numeric" })}</td>
                  <td className="py-1.5 pr-3"><Cell planned={r.planned.runMi} actual={r.actual?.runMi} unit="" future={future} /></td>
                  <td className="py-1.5 pr-3"><Cell planned={r.planned.bikeHours} actual={r.actual?.bikeHours} unit="" future={future} /></td>
                  <td className="py-1.5 pr-3"><Cell planned={r.planned.swimYd} actual={r.actual?.swimYd} unit="" future={future} /></td>
                  <td className="py-1.5"><Cell planned={r.planned.strength} actual={r.actual?.lifts} unit="" future={future} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </ScrollTable>

      {/* Phones: one card per week instead of a 640px-wide table. Tap a week to open its day-by-day below. */}
      <div className="space-y-2 sm:hidden">
        {rows.map((r) => {
          const future = !r.actual;
          return (
            <button
              key={r.weekNumber}
              onClick={() => {
                setSelected(r.weekNumber);
                // The day-by-day sits far below 47 cards: bring it into view so the tap visibly does something.
                const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                requestAnimationFrame(() => document.getElementById("week-detail")?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }));
              }}
              className={`card w-full p-3 text-left ${selected === r.weekNumber ? "!border-usa-red/60" : ""}`}
            >
              <div className="mb-2 flex items-baseline justify-between">
                <span className="display text-sm font-semibold text-white">Week {r.weekNumber}</span>
                <span className="text-xs text-gray-400">{fmtUTC(r.startDate, { month: "short", day: "numeric" })}</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-xs">
                {[
                  ["Run mi", r.planned.runMi, r.actual?.runMi],
                  ["Bike h", r.planned.bikeHours, r.actual?.bikeHours],
                  ["Swim yd", r.planned.swimYd, r.actual?.swimYd],
                  ["Strength", r.planned.strength, r.actual?.lifts],
                ].map(([label, planned, actual]) => (
                  <div key={label}>
                    <div className="text-xs text-gray-400">{label}</div>
                    <Cell planned={planned} actual={actual} unit="" future={future} />
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {detail && (
        <div id="week-detail" className="scroll-mt-20 space-y-2">
          <h2 className="display text-sm font-semibold text-white">
            Week {detail.weekNumber} · {fmtUTC(detail.startDate, { month: "short", day: "numeric" })} – {fmtUTC(detail.endDate, { month: "short", day: "numeric" })}
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {detail.days.map((d) => (
              <div key={d.date} className="card p-3">
                <div className="text-xs text-gray-500 mb-1">{DAY[d.dayOfWeek]} {fmtUTC(d.date, { month: "short", day: "numeric" })}</div>
                {d.rows.length === 0 && <div className="text-xs text-gray-500">Rest</div>}
                {d.rows.map((row) => {
                  const meta = disciplineMeta(row.discipline);
                  const st = STATUS[row.status] || STATUS.upcoming;
                  return (
                    <div key={row.discipline} className="text-xs py-1 border-t border-border/50 first:border-t-0">
                      <div className="flex items-center justify-between">
                        <span className={`font-bold uppercase text-[11px] ${meta.color}`}>{meta.label}</span>
                        <span className={`text-xs font-semibold ${st.cls}`}>{st.icon} {st.label}</span>
                      </div>
                      {row.planned && <div className="text-gray-400">Plan: {row.planned.titles.join(" + ")} · {row.planned.minutes}min{row.planned.miles ? ` · ${row.planned.miles}mi` : ""}</div>}
                      {row.actual && (
                        <div className="text-gray-200">
                          Actual: {row.actual.minutes}min{row.actual.miles ? ` · ${row.actual.miles}mi` : ""}{row.actual.yards && row.discipline === "SWIM" ? ` · ${row.actual.yards}yd` : ""}{row.actual.avgHr ? ` · ${row.actual.avgHr}bpm` : ""}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
