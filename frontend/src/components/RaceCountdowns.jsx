import { useEffect, useState } from "react";
import { getRaces, getWeather } from "../api/client";
import { fmtUTC } from "../lib/date";

function Goal({ goals, recommended }) {
  const a = goals?.A;
  const rec = recommended?.A;
  if (!a && !rec) return null;
  return (
    <div className="text-[11px] text-gray-400 mt-1">
      {a && <span>Goal <span className="text-white font-semibold">{a}</span></span>}
      {a && rec && a !== rec && <span> · data says <span className="text-usa-blue font-semibold">{rec}</span></span>}
    </div>
  );
}

// Forecast for the next race once it is inside the 7-day forecast the weather route returns.
function RaceForecast({ race }) {
  const [w, setW] = useState(null);
  useEffect(() => {
    if (race.daysUntil < 0 || race.daysUntil > 6 || !race.locationKey) return;
    getWeather(race.locationKey).then(setW).catch(() => {});
  }, [race]);
  const day = w?.daily?.time?.findIndex((t) => t === new Date(race.date).toISOString().slice(0, 10));
  if (!w || day == null || day < 0) return null;
  return (
    <div className="text-[11px] text-gray-300 mt-1">
      Race-day forecast: {Math.round(w.daily.temperature_2m_max[day])}° / {Math.round(w.daily.temperature_2m_min[day])}°F
    </div>
  );
}

// All target races with live day counts. `compact` renders one line per race for headers.
export default function RaceCountdowns({ compact = false }) {
  const [races, setRaces] = useState(null);
  useEffect(() => {
    getRaces().then(setRaces).catch(() => setRaces([]));
  }, []);
  if (!races?.length) return null;
  const upcoming = races.filter((r) => r.daysUntil >= 0);
  const next = upcoming[0];

  if (compact) {
    return next ? (
      <span>
        {next.name} · {fmtUTC(next.date, { month: "short", day: "numeric", year: "numeric" })} · {next.location}
      </span>
    ) : null;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {races.map((r) => {
        const done = r.daysUntil < 0;
        const isNext = next && r.key === next.key;
        return (
          <div
            key={r.key}
            className={`rounded-xl border p-3 ${isNext ? "border-usa-red/60 bg-usa-red/10" : "border-border bg-surface-2"} ${done ? "opacity-60" : ""}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-[10px] uppercase tracking-wider text-gray-500">{r.priority === "A" ? "A race" : "Prep race"} · {fmtUTC(r.date, { month: "short", day: "numeric", year: "numeric" })}</div>
              {!done && <div className={`text-xl font-bold leading-none ${isNext ? "text-usa-red" : "text-white"}`}>{r.daysUntil}<span className="text-[10px] text-gray-500 ml-1">days</span></div>}
              {done && <div className="text-[10px] text-green-400 font-semibold">DONE</div>}
            </div>
            <div className="text-sm font-semibold text-white mt-1">{r.name}</div>
            <div className="text-[11px] text-gray-500">{r.location}</div>
            {done && r.result ? (
              <div className="text-[11px] text-gray-300 mt-1">
                Swim {r.result.swim} · Bike {r.result.bike} · Run {r.result.run}
              </div>
            ) : (
              <Goal goals={r.goals} recommended={r.recommended} />
            )}
            {r.decisionInDays != null && r.decisionInDays >= 0 && (
              <div className="text-[11px] text-yellow-300 mt-1">Go/no-go call in {r.decisionInDays} days ({fmtUTC(r.decisionDate, { month: "short", day: "numeric" })})</div>
            )}
            {isNext && <RaceForecast race={r} />}
          </div>
        );
      })}
    </div>
  );
}
