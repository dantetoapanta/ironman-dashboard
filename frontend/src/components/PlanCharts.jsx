import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmtUTC } from "../lib/date";
import { weekColor, WEEK_KIND_COLORS } from "../lib/planKinds";

const TOOLTIP = { background: "#12141a", border: "1px solid rgba(179,212,242,0.22)", fontSize: 12 };
const label = (w) => `W${w.weekNumber}`;

function Card({ title, subtitle, children, height = "h-72" }) {
  return (
    <div className={`card p-4 ${height} flex flex-col`}>
      <div className="mb-2">
        <h3 className="display font-semibold text-white text-sm">{title}</h3>
        {subtitle && <p className="text-[11px] text-gray-500">{subtitle}</p>}
      </div>
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  );
}

export function KindLegend() {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-gray-400">
      {Object.entries(WEEK_KIND_COLORS).map(([k, c]) => (
        <span key={k} className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: c }} />
          {k}
        </span>
      ))}
    </div>
  );
}

// Weekly run miles as bars coloured by week type. `actual` (optional) overlays what the watch recorded.
export function WeeklyVolumeChart({ weeks, actualByWeek, races = [] }) {
  const data = weeks.map((w) => ({
    wk: label(w),
    weekNumber: w.weekNumber,
    kind: w.kind,
    planned: w.runMileage,
    actual: actualByWeek?.[w.weekNumber]?.runMi ?? null,
    date: fmtUTC(w.startDate, { month: "short", day: "numeric" }),
  }));
  const raceWeeks = races
    .map((r) => weeks.find((w) => new Date(r.date) >= new Date(w.startDate) && new Date(r.date) <= new Date(w.endDate)))
    .filter(Boolean);
  return (
    <Card title="Weekly run mileage" subtitle="Bars = plan (colour = week type). Line = recorded on your watch. Red dashed lines = races." height="h-80">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(179,212,242,0.1)" />
          <XAxis dataKey="wk" stroke="#6b7280" fontSize={10} interval={3} />
          <YAxis stroke="#6b7280" fontSize={11} unit=" mi" />
          <Tooltip contentStyle={TOOLTIP} labelFormatter={(_, p) => (p?.[0] ? `${p[0].payload.wk} · ${p[0].payload.date} · ${p[0].payload.kind}` : "")} />
          <Bar dataKey="planned" name="Planned" radius={[2, 2, 0, 0]}>
            {data.map((d) => <Cell key={d.wk} fill={weekColor(d.kind)} />)}
          </Bar>
          <Line dataKey="actual" name="Actual" stroke="#ffffff" strokeWidth={2} dot={{ r: 2 }} connectNulls={false} />
          {raceWeeks.map((w) => <ReferenceLine key={w.weekNumber} x={label(w)} stroke="#ff4433" strokeDasharray="3 3" />)}
        </ComposedChart>
      </ResponsiveContainer>
    </Card>
  );
}

// Bike hours and swim yardage per week (each on its own axis).
export function BikeSwimChart({ weeks, actualByWeek }) {
  const data = weeks.map((w) => ({
    wk: label(w),
    bikeH: w.bikeHours,
    swimK: w.swimYards != null ? Math.round(w.swimYards / 100) / 10 : null,
    actualBikeH: actualByWeek?.[w.weekNumber]?.bikeHours ?? null,
    actualSwimK: actualByWeek?.[w.weekNumber] ? Math.round(actualByWeek[w.weekNumber].swimYd / 100) / 10 : null,
  }));
  return (
    <Card title="Weekly bike hours & swim volume" subtitle="Bike hours (powder-blue bars, left), recorded bike hours (white line), swim thousands of yards (grey line, right)" height="h-80">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 5, right: 0, left: -15, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(179,212,242,0.1)" />
          <XAxis dataKey="wk" stroke="#6b7280" fontSize={10} interval={3} />
          <YAxis yAxisId="l" stroke="#6b7280" fontSize={11} unit="h" />
          <YAxis yAxisId="r" orientation="right" stroke="#6b7280" fontSize={11} unit="k" />
          <Tooltip contentStyle={TOOLTIP} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar yAxisId="l" dataKey="bikeH" name="Bike h (plan)" fill="#b3d4f2" radius={[2, 2, 0, 0]} />
          <Line yAxisId="l" dataKey="actualBikeH" name="Bike h (actual)" stroke="#ffffff" strokeWidth={2} dot={false} />
          <Line yAxisId="r" dataKey="swimK" name="Swim k-yd (plan)" stroke="#8794ad" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </Card>
  );
}

// Total weekly training hours with the 20 h ceiling shown.
export function HoursChart({ weeks }) {
  const data = weeks.map((w) => ({ wk: label(w), hours: w.totalHours, kind: w.kind }));
  return (
    <Card title="Planned training hours per week" subtitle="Includes swim, bike, run and strength. Dashed line = 20 h ceiling.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(179,212,242,0.1)" />
          <XAxis dataKey="wk" stroke="#6b7280" fontSize={10} interval={3} />
          <YAxis stroke="#6b7280" fontSize={11} unit="h" />
          <Tooltip contentStyle={TOOLTIP} />
          <ReferenceLine y={20} stroke="#ff4433" strokeDasharray="4 4" />
          <Bar dataKey="hours" name="Hours" radius={[2, 2, 0, 0]}>
            {data.map((d) => <Cell key={d.wk} fill={weekColor(d.kind)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Card>
  );
}

// Taper view: the last weeks before each A race as a % of the block's peak week.
const TAPER_WINDOWS = [
  { key: "marathon", title: "Clearwater Marathon taper", from: 4, to: 7, raceWeek: 7 },
  { key: "jax", title: "IRONMAN Jacksonville taper", from: 17, to: 22, raceWeek: 22 },
  { key: "fl", title: "IRONMAN Florida taper", from: 41, to: 47, raceWeek: 47 },
];

export function TaperView({ weeks }) {
  const byNum = Object.fromEntries(weeks.map((w) => [w.weekNumber, w]));
  const panels = TAPER_WINDOWS.filter((t) => byNum[t.from] && byNum[t.to]);
  if (!panels.length) return null;
  return (
    <div>
      <h2 className="display text-sm font-semibold text-white mb-2">Taper views</h2>
      <p className="text-[11px] text-gray-500 mb-2">Weekly hours as a % of the highest week in the build before each race. The race week itself includes the race.</p>
      <div className="grid gap-4 md:grid-cols-3">
        {panels.map((t) => {
          const slice = [];
          for (let n = t.from; n <= t.to; n++) if (byNum[n]) slice.push(byNum[n]);
          const peak = Math.max(...slice.filter((w) => w.weekNumber < t.raceWeek).map((w) => w.totalHours || 0), 1);
          const data = slice.map((w) => ({
            wk: label(w),
            pct: Math.round(((w.totalHours || 0) / peak) * 100),
            runPct: Math.round(((w.runMileage || 0) / Math.max(...slice.filter((x) => x.weekNumber < t.raceWeek).map((x) => x.runMileage || 0), 1)) * 100),
            kind: w.kind,
          }));
          return (
            <Card key={t.key} title={t.title} subtitle={`Wk ${t.from}-${t.to}`} height="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(179,212,242,0.1)" />
                  <XAxis dataKey="wk" stroke="#6b7280" fontSize={10} />
                  <YAxis stroke="#6b7280" fontSize={10} unit="%" domain={[0, 110]} />
                  <Tooltip contentStyle={TOOLTIP} />
                  <Bar dataKey="pct" name="Hours % of peak" radius={[2, 2, 0, 0]}>
                    {data.map((d) => <Cell key={d.wk} fill={weekColor(d.kind)} />)}
                  </Bar>
                  <Line dataKey="runPct" name="Run mi % of peak" stroke="#ffffff" />
                </ComposedChart>
              </ResponsiveContainer>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
