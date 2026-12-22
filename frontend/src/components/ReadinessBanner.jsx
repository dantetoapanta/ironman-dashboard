import { CardSkeleton } from "./Skeleton";
import { EmptyState } from "./StateCards";
import { readinessBanner } from "../lib/wearables";
import { localTodayKey } from "../lib/date";

export default function ReadinessBanner({ metrics, loading }) {
  if (loading) return <CardSkeleton className="h-28" lines={2} label="Loading readiness" />;

  if (!metrics.length) {
    return <EmptyState title="No readiness data yet" to="/fitness" action="Connect Whoop">Connect Whoop to see recovery, sleep and strain here.</EmptyState>;
  }

  const todayKey = localTodayKey();
  const todayMetric = metrics.find((m) => m.date.slice(0, 10) === todayKey);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const yesterdayMetric = metrics.find((m) => m.date.slice(0, 10) === yesterday);
  const banner = readinessBanner(todayMetric?.whoopRecoveryScore ?? null);

  return (
    <div className={`card overflow-hidden border ${banner.border} ${banner.bg} px-5 py-4`}>
      <div className={`display text-[15px] font-semibold ${banner.text}`}>{banner.message}</div>
      <div className="flex flex-wrap gap-4 mt-2 text-xs text-gray-300">
        <div>
          <span className="text-gray-500">Recovery: </span>
          <span className="font-semibold text-white">{todayMetric?.whoopRecoveryScore != null ? `${Math.round(todayMetric.whoopRecoveryScore)}%` : "not synced"}</span>
        </div>
        <div>
          <span className="text-gray-500">Sleep: </span>
          <span className="font-semibold text-white">{todayMetric?.whoopSleepScore != null ? `${Math.round(todayMetric.whoopSleepScore)}%` : "not synced"}</span>
        </div>
        <div>
          <span className="text-gray-500">Yesterday's Strain: </span>
          <span className="font-semibold text-white">{yesterdayMetric?.whoopStrain != null ? Math.round(yesterdayMetric.whoopStrain * 10) / 10 : "not synced"}</span>
        </div>
      </div>
    </div>
  );
}
