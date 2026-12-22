import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getPhases, getPlans, getRaces } from "../api/client";
import { fmtUTC, localTodayAsUTCDate } from "../lib/date";
import { phaseColor } from "../lib/planKinds";
import { BikeSwimChart, HoursChart, KindLegend, TaperView, WeeklyVolumeChart } from "../components/PlanCharts";
import { PageSkeleton } from "../components/Skeleton";
import ScrollTable from "../components/ScrollTable";
import { ErrorState } from "../components/StateCards";

export default function Timeline() {
  const [plans, setPlans] = useState([]);
  const [planKey, setPlanKey] = useState(null); // null = the ACTIVE plan
  const [phases, setPhases] = useState([]);
  const [races, setRaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    getPlans().then(setPlans).catch(() => {});
    getRaces().then(setRaces).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(false);
    getPhases(planKey).then(setPhases).catch(() => setError(true)).finally(() => setLoading(false));
  }, [planKey, attempt]);

  const plan = plans.find((p) => (planKey ? p.key === planKey : p.status === "ACTIVE"));
  const allWeeks = useMemo(() => phases.flatMap((p) => p.weeks.map((w) => ({ ...w, phaseName: p.name }))), [phases]);

  const { totalWeeks, todayPct, todayWeekNumber, endDate, startDate } = useMemo(() => {
    if (!allWeeks.length) return { totalWeeks: 0, todayPct: null, todayWeekNumber: null, endDate: null, startDate: null };
    const start = new Date(allWeeks[0].startDate);
    const end = new Date(allWeeks[allWeeks.length - 1].endDate);
    const today = localTodayAsUTCDate();
    const inside = today >= start && today <= end;
    const pct = inside ? ((today - start) / (end - start)) * 100 : null;
    const currentWeek = allWeeks.find((w) => new Date(w.startDate) <= today && new Date(w.endDate) >= today);
    return { totalWeeks: allWeeks.length, todayPct: pct, todayWeekNumber: currentWeek?.weekNumber, endDate: end, startDate: start };
  }, [allWeeks]);

  const raceMarkers = useMemo(() => {
    if (!startDate) return [];
    return races
      .filter((r) => new Date(r.date) >= startDate && new Date(r.date) <= endDate && r.priority)
      .map((r) => ({ ...r, pct: ((new Date(r.date) - startDate) / (endDate - startDate)) * 100 }));
  }, [races, startDate, endDate]);

  if (error && !phases.length) return <ErrorState what="the timeline" onRetry={() => setAttempt((n) => n + 1)} />;
  if (loading && !phases.length) return <PageSkeleton label="Loading timeline" />;

  const has2027Columns = allWeeks.some((w) => w.totalHours != null);
  const provisionalFrom = allWeeks.find((w) => w.provisional)?.weekNumber;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 max-w-full">
          <h1 className="display gradient-text text-3xl sm:text-4xl font-semibold">{totalWeeks}-Week Plan Timeline</h1>
          <p className="text-sm text-gray-400 mt-1">
            {plan?.name || "Training plan"}
            {startDate && ` · ${fmtUTC(startDate, { month: "short", day: "numeric", year: "numeric" })} → ${fmtUTC(endDate, { month: "short", day: "numeric", year: "numeric" })}`}
            {todayWeekNumber && ` · Currently Week ${todayWeekNumber}`}
          </p>
          {plans.length > 1 && (
            <label className="no-print mt-2 flex max-w-full items-center gap-2 text-xs text-gray-400">
              Plan:
              <select
                value={planKey || ""}
                onChange={(e) => setPlanKey(e.target.value || null)}
                className="min-w-0 flex-1 truncate bg-surface-3 border border-border rounded-lg px-2 py-1.5 text-xs text-white sm:flex-none"
              >
                <option value="">Current ({plans.find((p) => p.status === "ACTIVE")?.name || "active"})</option>
                {plans.filter((p) => p.status !== "ACTIVE").map((p) => (
                  <option key={p.key} value={p.key}>Archived: {p.name}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        <Link
          to={planKey ? `/print/full-plan?plan=${planKey}` : "/print/full-plan"}
          className="no-print shrink-0 bg-surface-3 border border-border text-gray-200 text-xs font-medium rounded-lg px-3 py-1.5 hover:bg-surface-2"
        >
          Export Full Plan
        </Link>
      </div>

      <div className="relative pt-5">
        <div className="flex h-16 rounded-lg overflow-hidden border border-border">
          {phases.map((phase) => {
            const weeksInPhase = phase.endWeek - phase.startWeek + 1;
            const narrow = weeksInPhase / totalWeeks < 0.09;
            return (
              <div
                key={phase.id}
                style={{ width: `${(weeksInPhase / totalWeeks) * 100}%`, backgroundColor: `${phaseColor(phase)}33` }}
                className="relative flex flex-col items-center justify-center border-r border-border last:border-r-0 px-0.5 overflow-hidden"
                title={`${phase.name} · weeks ${phase.startWeek}-${phase.endWeek}`}
              >
                <div className={`text-[10px] font-bold text-white truncate max-w-full ${narrow ? "max-sm:hidden" : ""}`}>{phase.name}</div>
                <div className={`text-[10px] text-gray-400 ${narrow ? "max-sm:hidden" : ""}`}>Wk {phase.startWeek}-{phase.endWeek}</div>
              </div>
            );
          })}
        </div>
        {raceMarkers.map((r) => (
          <div key={r.key} className="absolute bottom-0 top-5 w-px bg-usa-red/80" style={{ left: `${r.pct}%` }} title={`${r.name} · ${fmtUTC(r.date, { month: "short", day: "numeric" })}`}>
            <div className={`absolute -top-5 -translate-x-1/2 text-[10px] font-bold text-usa-red whitespace-nowrap ${r.priority === "A" ? "" : "max-sm:hidden"}`}>{r.name.replace("IRONMAN ", "IM ").replace("Publix ", "").replace(" Marathon", " Mar").replace(" Half Marathon", " Half")}</div>
          </div>
        ))}
        {todayPct != null && (
          <div className="absolute bottom-0 top-5 w-0.5 bg-usa-red shadow-[0_0_8px_rgba(255,68,51,0.8)]" style={{ left: `${todayPct}%` }} title="Today">
            <div className="absolute top-full mt-0.5 -translate-x-1/2 text-[10px] font-bold text-white bg-usa-red px-1.5 py-0.5 rounded whitespace-nowrap">TODAY</div>
          </div>
        )}
      </div>

      {has2027Columns && (
        <div className="space-y-4 pt-3">
          <KindLegend />
          <WeeklyVolumeChart weeks={allWeeks} races={raceMarkers} />
          <div className="grid gap-4 md:grid-cols-2">
            <BikeSwimChart weeks={allWeeks} />
            <HoursChart weeks={allWeeks} />
          </div>
          <TaperView weeks={allWeeks} />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {phases.map((phase) => (
          <div key={phase.id} className="card p-4">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: phaseColor(phase) }} />
              <h2 className="display font-semibold text-white text-sm">{phase.name}</h2>
              <span className="text-xs text-gray-500 ml-auto">Weeks {phase.startWeek}-{phase.endWeek}</span>
            </div>
            <p className="text-xs text-gray-400 mt-2 leading-relaxed">{phase.description}</p>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="display text-sm font-semibold text-white">Weekly volume</h2>
          {todayWeekNumber && (
            <button
              onClick={() => document.getElementById("current-week-row")?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
              className="tap rounded-full border border-powder/25 bg-powder/[0.07] px-3 py-1 text-xs font-medium text-powder"
            >
              Jump to week {todayWeekNumber}
            </button>
          )}
        </div>
        {provisionalFrom && (
          <p className="text-xs text-status-partial mb-2">Weeks {provisionalFrom}+ are provisional: the fall 2027 class schedule and the Jacksonville result will reshape them.</p>
        )}
        <ScrollTable>
          <table className="sticky-first w-full text-xs border-collapse min-w-[700px]">
            <thead>
              <tr className="text-left text-gray-500 border-b border-border">
                <th className="py-2 pr-3">Wk</th>
                <th className="py-2 pr-3">Phase</th>
                <th className="py-2 pr-3">Run (mi)</th>
                {has2027Columns && <th className="py-2 pr-3">Long run</th>}
                <th className="py-2 pr-3">Bike (mi)</th>
                {has2027Columns && <th className="py-2 pr-3">Long ride</th>}
                <th className="py-2 pr-3">Swim (yd)</th>
                {has2027Columns && <th className="py-2 pr-3">Hours</th>}
                <th className="py-2">Dates</th>
              </tr>
            </thead>
            <tbody>
              {allWeeks.map((w) => {
                const isToday = w.weekNumber === todayWeekNumber;
                return (
                  <tr key={w.id} id={isToday ? "current-week-row" : undefined} className={`border-b border-border/50 ${isToday ? "bg-surface-3" : ""}`}>
                    <td className="py-1.5 pr-3 text-white font-medium">{w.weekNumber}</td>
                    <td className="py-1.5 pr-3 text-gray-400">{w.phaseName}{w.kind ? <span className="text-gray-500"> · {w.kind}</span> : null}</td>
                    <td className="py-1.5 pr-3 text-gray-300">{w.runMileage}</td>
                    {has2027Columns && <td className="py-1.5 pr-3 text-gray-300">{w.longRunMi ?? ""}</td>}
                    <td className="py-1.5 pr-3 text-gray-300">{w.bikeMileage}</td>
                    {has2027Columns && <td className="py-1.5 pr-3 text-gray-300">{w.longRideMi || ""}</td>}
                    <td className="py-1.5 pr-3 text-gray-300">{w.swimYards}</td>
                    {has2027Columns && <td className="py-1.5 pr-3 text-gray-300">{w.totalHours}</td>}
                    <td className="py-1.5 text-gray-500">{fmtUTC(w.startDate, { month: "short", day: "numeric" })}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollTable>
      </div>
    </div>
  );
}
