import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { fmtUTC } from "../lib/date";
import { CardSkeleton } from "./Skeleton";
import { EmptyState } from "./StateCards";

function TrendChart({ title, data, dataKey, color, unit = "", domain }) {
  const points = data.filter((d) => d[dataKey] != null);
  return (
    <div className="card p-4 h-72">
      <h3 className="display font-semibold text-white text-sm mb-2">{title}</h3>
      {points.length >= 2 ? (
        <ResponsiveContainer width="100%" height="88%">
          <LineChart data={points} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(179,212,242,0.1)" />
            <XAxis dataKey="date" stroke="#8aa1bd" fontSize={11} />
            <YAxis stroke="#8aa1bd" fontSize={11} domain={domain} unit={unit} />
            <Tooltip contentStyle={{ background: "#12141a", border: "1px solid rgba(179,212,242,0.22)", fontSize: 12 }} formatter={(v) => [`${v}${unit}`, title]} />
            <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-full flex items-center justify-center text-sm text-gray-500">Not enough synced data yet</div>
      )}
    </div>
  );
}

export default function ReadinessCharts({ metrics, loading }) {
  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => <CardSkeleton key={i} className="h-72" lines={5} label="Loading trends" />)}
      </div>
    );
  }
  if (!metrics.length) {
    return <EmptyState title="No trends yet" to="/fitness" action="Connect Whoop">Recovery, strain, HRV and sleep charts appear after your first sync.</EmptyState>;
  }

  const trendData = metrics.map((m) => ({
    date: fmtUTC(m.date, { month: "short", day: "numeric" }),
    recovery: m.whoopRecoveryScore,
    strain: m.whoopStrain != null ? Math.round(m.whoopStrain * 10) / 10 : null,
    hrv: m.whoopHrvMilli != null ? Math.round(m.whoopHrvMilli) : null,
    sleep: m.whoopSleepScore,
  }));

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <TrendChart title="Recovery" data={trendData} dataKey="recovery" color="#b3d4f2" unit="%" domain={[0, 100]} />
      <TrendChart title="Strain" data={trendData} dataKey="strain" color="#ff4433" domain={[0, 21]} />
      <TrendChart title="HRV" data={trendData} dataKey="hrv" color="#f1f6fc" unit="ms" domain={["auto", "auto"]} />
      <TrendChart title="Sleep Score" data={trendData} dataKey="sleep" color="#8794ad" unit="%" domain={[0, 100]} />
    </div>
  );
}
