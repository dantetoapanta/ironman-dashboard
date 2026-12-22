import { useEffect, useState } from "react";
import { getRaces, getWeather } from "../api/client";
import { fmtUTC } from "../lib/date";
import { CardSkeleton } from "./Skeleton";
import { ErrorState } from "./StateCards";

function Goal({ goals, recommended, pill = false }) {
  const a = goals?.A;
  const rec = recommended?.A;
  if (!a && !rec) return null;
  if (pill) {
    return (
      <>
        {a && <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-gray-300">Goal <b className="text-white">{a}</b></span>}
        {rec && a !== rec && <span className="rounded-full border border-powder/25 bg-powder/10 px-3 py-1 text-gray-300">Data says <b className="text-powder">{rec}</b></span>}
      </>
    );
  }
  return (
    <div className="mt-2 text-xs text-gray-400">
      {a && <span>Goal <span className="font-semibold text-white">{a}</span></span>}
      {a && rec && a !== rec && <span> · data says <span className="font-semibold text-powder">{rec}</span></span>}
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
    <div className="mt-3 text-xs text-gray-400">
      Race-day forecast: {Math.round(w.daily.temperature_2m_max[day])}° / {Math.round(w.daily.temperature_2m_min[day])}°F
    </div>
  );
}

// All target races with live day counts. `compact` renders one line per race for headers.
export default function RaceCountdowns({ compact = false }) {
  const [races, setRaces] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    getRaces().then(setRaces).catch(() => { setRaces([]); setError(true); });
  }, [attempt]);
  if (!races) return compact ? null : <CardSkeleton className="h-56 sm:h-64" lines={3} label="Loading races" />;
  if (!races.length) {
    return error && !compact ? <ErrorState what="your races" onRetry={() => { setError(false); setRaces(null); setAttempt((n) => n + 1); }} /> : null;
  }
  const upcoming = races.filter((r) => r.daysUntil >= 0);
  const next = upcoming[0];

  if (compact) {
    return next ? (
      <span>
        {next.name} · {fmtUTC(next.date, { month: "short", day: "numeric", year: "numeric" })} · {next.location}
      </span>
    ) : null;
  }

  const prep = (r) => r.priority !== "A";
  const hero = next;
  const rest = races.filter((r) => !hero || r.key !== hero.key);

  return (
    <div className="space-y-3">
      {hero && (
        <div className="card relative overflow-hidden border-powder/30 bg-gradient-to-br from-powder/[0.34] via-powder/[0.04] to-usa-red/[0.28] p-4 sm:p-7">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-usa-red via-white to-powder" />
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-usa-red/30 blur-3xl" />
          <div className="pointer-events-none absolute -left-24 -bottom-32 h-80 w-80 rounded-full bg-powder/25 blur-3xl" />
          <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <div className="min-w-0">
              <div className="eyebrow !text-usa-red">
                Next up · {prep(hero) ? "Prep race" : "A race"} · {fmtUTC(hero.date, { month: "short", day: "numeric", year: "numeric" })}
              </div>
              <h2 className="display mt-2 text-2xl sm:text-5xl font-semibold text-white leading-tight">{hero.name}</h2>
              <div className="mt-1 text-sm text-gray-400">{hero.location}</div>
              <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
                <Goal goals={hero.goals} recommended={hero.recommended} pill />
                {hero.decisionInDays != null && hero.decisionInDays >= 0 && (
                  <span className="rounded-full border border-usa-red/30 bg-usa-red/10 px-3 py-1 text-usa-red">
                    Go/no-go in {hero.decisionInDays} days · {fmtUTC(hero.decisionDate, { month: "short", day: "numeric" })}
                  </span>
                )}
              </div>
              <RaceForecast race={hero} />
            </div>
            <div className="text-right">
              <div className="num text-6xl sm:text-8xl font-semibold leading-none gradient-text">{hero.daysUntil}</div>
              <div className="eyebrow mt-2 !text-usa-red">days to go</div>
            </div>
          </div>
        </div>
      )}

      {/* Phones: one swipeable row (finished races last) so the race block stays short. */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4">
        {rest.map((r) => {
          const done = r.daysUntil < 0;
          return (
            <div key={r.key} className={`card card-hover min-w-[74%] snap-start p-4 sm:min-w-0 ${done ? "order-last sm:order-none" : ""} ${prep(r) ? "" : "border-usa-red/35 bg-gradient-to-br from-usa-red/[0.10] to-transparent"} ${done ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div className={`eyebrow !text-[11px] ${prep(r) ? "" : "!text-usa-red"}`}>
                  {prep(r) ? "Prep" : "A race"} · {fmtUTC(r.date, { month: "short", day: "numeric" })}
                </div>
                {done ? (
                  <span className="rounded-full bg-powder/15 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-powder">DONE</span>
                ) : (
                  <div className={`num text-3xl font-semibold leading-none ${prep(r) ? "text-powder" : "text-usa-red"}`}>
                    {r.daysUntil}
                    <span className="ml-1 text-xs font-medium text-gray-500">days</span>
                  </div>
                )}
              </div>
              <div className="display mt-3 text-[15px] font-semibold leading-snug text-white">{r.name}</div>
              <div className="text-xs text-gray-500">{r.location}</div>
              {done && r.result ? (
                <div className="mt-2 text-xs text-gray-300">
                  Swim {r.result.swim} · Bike {r.result.bike} · Run {r.result.run}
                </div>
              ) : (
                <Goal goals={r.goals} recommended={r.recommended} />
              )}
              {r.decisionInDays != null && r.decisionInDays >= 0 && (
                <div className="mt-1.5 text-xs text-usa-red">Go/no-go in {r.decisionInDays} days ({fmtUTC(r.decisionDate, { month: "short", day: "numeric" })})</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
