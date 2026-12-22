import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getWeeks, getPlans } from "../api/client";
import SessionCard from "../components/SessionCard";
import PrintButton from "../components/PrintButton";
import { fmtUTC } from "../lib/date";
import { PageSkeleton } from "../components/Skeleton";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function PrintFullPlan() {
  const [weeks, setWeeks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [params] = useSearchParams();
  const planKey = params.get("plan");
  const [planName, setPlanName] = useState("");

  useEffect(() => {
    getWeeks(planKey).then(setWeeks).finally(() => setLoading(false));
    getPlans().then((ps) => setPlanName((ps.find((p) => (planKey ? p.key === planKey : p.status === "ACTIVE")) || {}).name || "")).catch(() => {});
  }, [planKey]);

  if (loading) return <PageSkeleton label="Loading full plan" />;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between no-print">
        <div>
          <h1 className="display gradient-text text-3xl sm:text-4xl font-semibold">Full {weeks.length}-Week Plan</h1>
          <p className="text-sm text-gray-400 mt-1">{planName ? `${planName} — printable` : "Printable view of the entire training block."}</p>
        </div>
        <PrintButton label="Print Full Plan" />
      </div>

      {weeks.map((week) => (
        <div key={week.id} className="break-inside-avoid">
          <div className="border-b border-border pb-1 mb-2">
            <h2 className="display font-bold text-white">
              Week {week.weekNumber} · {week.phase.name}
            </h2>
            <p className="text-xs text-gray-500">
              {fmtUTC(week.startDate, { month: "short", day: "numeric" })} –{" "}
              {fmtUTC(week.endDate, { month: "short", day: "numeric" })} · Run {week.runMileage}mi · Bike {week.bikeMileage}mi · Swim {week.swimYards}yd
            </p>
            {week.focus && <p className="text-xs text-gray-400 mt-1">{week.focus}</p>}
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {week.sessions.map((s) => (
              <SessionCard key={s.id} session={s} readOnly compact />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
