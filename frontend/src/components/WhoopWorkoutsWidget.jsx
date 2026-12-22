import { useCallback, useEffect, useState } from "react";
import { getWhoopWorkouts } from "../api/client";
import SportBadge from "./SportBadge";
import { CardSkeleton } from "./Skeleton";
import { EmptyState, ErrorState } from "./StateCards";

function sportLabel(sportName) {
  if (!sportName) return "Activity";
  return sportName.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function WhoopWorkoutsWidget() {
  const [workouts, setWorkouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    getWhoopWorkouts(10)
      .then(setWorkouts)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  if (loading) {
    return <CardSkeleton className="h-56" lines={5} label="Loading Whoop activities" />;
  }

  if (error) return <ErrorState what="Whoop activities" onRetry={load} />;
  if (workouts.length === 0) {
    return (
      <EmptyState title="No Whoop activities yet" to="/fitness" action="Open Fitness">
        Connect Whoop and hit Sync Now. If you connected before workouts were added, disconnect and reconnect once to grant access.
      </EmptyState>
    );
  }

  return (
    <div className="card p-4">
      <h3 className="display font-semibold text-white text-sm mb-3">Whoop Activities</h3>
      {(
        <div className="space-y-2">
          {workouts.map((w) => (
            <div key={w.id} className="flex items-center gap-3 inset px-3 py-2.5">
              <SportBadge sport={w.sportName} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-white">{sportLabel(w.sportName)}</div>
                <div className="text-xs text-gray-500">
                  {new Date(w.start).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {w.durationMin}min
                  {w.avgHr != null ? ` · ${Math.round(w.avgHr)} avg HR` : ""}
                  {w.kilojoule != null ? ` · ${Math.round(w.kilojoule * 0.239)} cal` : ""}
                </div>
              </div>
              {w.strain != null && (
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-usa-blue">{Math.round(w.strain * 10) / 10}</div>
                  <div className="text-xs text-gray-500">strain</div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
