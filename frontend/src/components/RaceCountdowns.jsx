import { useEffect, useState } from "react";
import { getRaces, getWeather } from "../api/client";
import { fmtUTC } from "../lib/date";
import { CardSkeleton } from "./Skeleton";
import { ErrorState } from "./StateCards";

// Home-page featured races: shown first as two large photo cards.
// `start` times are ESTIMATES until IRONMAN publishes the official 2027 start times - update them here once known.
// `focus` is the CSS object-position that keeps the bridge / the pier in frame when the photo is cropped.
const FEATURED_RACES = [
  { key: "ironman-jacksonville-2027", photo: "/races/ironman-jacksonville.jpg", focus: "24% 60%", start: "2027-05-16T07:30:00-04:00" },
  { key: "ironman-florida-2027", photo: "/races/ironman-florida.jpg", focus: "58% 62%", start: "2027-11-06T06:00:00-05:00" },
];
// Finished races hidden from the home page. UI only - nothing is removed from the database.
const HIDDEN_ON_HOME = ["703-florida-2026"];

function useCountdown(startISO) {
  const startMs = new Date(startISO).getTime();
  const [now, setNow] = useState(() => Date.now());
  const left = startMs - now;
  const finished = left <= 0;
  useEffect(() => {
    if (finished) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id); // cleared on unmount (or once the race starts)
  }, [finished]);
  const total = Math.max(0, Math.floor(left / 1000));
  return { finished, days: Math.floor(total / 86400), hours: Math.floor((total % 86400) / 3600), minutes: Math.floor((total % 3600) / 60), seconds: total % 60 };
}

function Countdown({ start }) {
  const c = useCountdown(start);
  if (c.finished) return <div className="num gradient-text text-4xl font-semibold leading-none sm:text-5xl">Race day</div>;
  const units = [
    ["days", c.days, 1],
    ["hrs", c.hours, 2],
    ["min", c.minutes, 2],
    ["sec", c.seconds, 2],
  ];
  return (
    <div role="timer" aria-label="Time until the race starts" className="flex gap-2 sm:gap-2.5">
      {units.map(([label, value, pad]) => (
        <div key={label} className="min-w-[3.4rem] flex-1 rounded-xl border border-white/10 bg-raven/55 px-1 py-2 text-center backdrop-blur-[2px] sm:min-w-[4rem] sm:flex-none sm:px-2.5 sm:py-2.5">
          <div className="num text-2xl font-semibold leading-none text-white sm:text-3xl">{String(value).padStart(pad, "0")}</div>
          <div className="eyebrow mt-1.5 !text-[10.5px] !text-powder">{label}</div>
        </div>
      ))}
    </div>
  );
}

function FeaturedCard({ race, cfg }) {
  return (
    <div className="card relative isolate flex min-h-[20rem] flex-col justify-end overflow-hidden border-powder/25 p-4 sm:min-h-[26rem] sm:p-6">
      <img src={cfg.photo} alt="" decoding="async" className="absolute inset-0 -z-20 h-full w-full object-cover" style={{ objectPosition: cfg.focus }} />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-raven/95 via-raven/45 via-55% to-transparent" />
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-usa-red via-white to-powder" />
      <div className="eyebrow self-start rounded-full bg-raven/75 px-2.5 py-1 !text-usa-red">A race · {fmtUTC(race.date, { month: "short", day: "numeric", year: "numeric" })}</div>
      <h2 className="display mt-2.5 text-2xl font-semibold leading-tight text-white [text-shadow:0_2px_14px_rgb(0_0_0/0.55)] sm:text-4xl">{race.name}</h2>
      <div className="mt-0.5 text-sm text-gray-200">{race.location}</div>
      <div className="mt-4">
        <Countdown start={cfg.start} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
        <Goal goals={race.goals} recommended={race.recommended} pill />
        {race.decisionInDays != null && race.decisionInDays >= 0 && (
          <span className="rounded-full border border-usa-red/30 bg-usa-red/10 px-3 py-1 text-usa-red">
            Go/no-go in {race.decisionInDays} days · {fmtUTC(race.decisionDate, { month: "short", day: "numeric" })}
          </span>
        )}
      </div>
      <RaceForecast race={race} />
    </div>
  );
}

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
export default function RaceCountdowns({ compact = false, featured = false }) {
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

  // Home page: the two featured races become large photo cards; the other upcoming races stay as small cards below.
  const bigCards = featured ? FEATURED_RACES.map((cfg) => ({ cfg, race: races.find((r) => r.key === cfg.key) })).filter((x) => x.race) : [];
  const bigKeys = bigCards.map((x) => x.race.key);
  const hero = featured ? null : next;
  const rest = featured
    ? races.filter((r) => !bigKeys.includes(r.key) && !HIDDEN_ON_HOME.includes(r.key))
    : races.filter((r) => !hero || r.key !== hero.key);

  return (
    <div className="space-y-3">
      {bigCards.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
          {bigCards.map(({ race, cfg }) => (
            <FeaturedCard key={race.key} race={race} cfg={cfg} />
          ))}
        </div>
      )}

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
      <div className={`-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 ${featured ? "" : "lg:grid-cols-4"}`}>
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
              {featured && !done && <RaceForecast race={r} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
