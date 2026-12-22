import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getCurrentWeek, getTodaySessions, getDailyMetrics, getHomeWeather } from "../api/client";
import SessionCard from "../components/SessionCard";
import ReadinessBanner from "../components/ReadinessBanner";
import ReadinessCharts from "../components/ReadinessCharts";
import Vo2MaxGauge from "../components/Vo2MaxGauge";
import RecommendationsList from "../components/RecommendationsList";
import WeatherBoard from "../components/WeatherBoard";
import WhoopWorkoutsWidget from "../components/WhoopWorkoutsWidget";
import GarminActivitiesWidget from "../components/GarminActivitiesWidget";
import WorkoutScheduleWidget from "../components/WorkoutScheduleWidget";
import RaceCountdowns from "../components/RaceCountdowns";
import WeeklyRings from "../components/WeeklyRings";
import RecentRoutes from "../components/RecentRoutes";
import { greeting } from "../lib/date";
import { CardSkeleton } from "../components/Skeleton";
import { EmptyState, ErrorState } from "../components/StateCards";
import { dismissWelcome, useAthleteName, useWelcomeDismissed } from "../lib/athlete";

function WelcomeCard() {
  return (
    <div className="card relative border-powder/30 bg-gradient-to-br from-powder/[0.16] to-usa-red/[0.12] p-4">
      <button onClick={dismissWelcome} aria-label="Dismiss welcome" className="tap absolute right-3 top-3 text-xs text-gray-400 hover:text-white">✕</button>
      <div className="display text-[15px] font-semibold text-white">Welcome. Two quick steps make this yours.</div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
        <Link to="/settings" className="tap rounded-lg bg-usa-red px-3 py-1.5 text-white shadow-glow-red">Add your name</Link>
        <Link to="/fitness" className="tap rounded-lg border border-powder/30 bg-powder/10 px-3 py-1.5 text-powder">Connect Whoop and Garmin</Link>
      </div>
    </div>
  );
}

export default function Home() {
  const name = useAthleteName();
  const welcomeDismissed = useWelcomeDismissed();
  const [week, setWeek] = useState(null);
  const [todaySessions, setTodaySessions] = useState([]);
  const [metrics, setMetrics] = useState([]);
  const [vo2Metrics, setVo2Metrics] = useState([]);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [todayError, setTodayError] = useState(false);
  const [metricsError, setMetricsError] = useState(false);

  const loadToday = useCallback(() => {
    setLoading(true);
    setTodayError(false);
    Promise.all([getCurrentWeek(), getTodaySessions()])
      .then(([w, t]) => {
        setWeek(w);
        setTodaySessions(t);
      })
      .catch(() => setTodayError(true))
      .finally(() => setLoading(false));
  }, []);

  const loadMetrics = useCallback(() => {
    setMetricsLoading(true);
    setMetricsError(false);
    const end = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10);
    getDailyMetrics(start, end)
      .then(setMetrics)
      .catch(() => setMetricsError(true))
      .finally(() => setMetricsLoading(false));

    // VO2 max moves slowly, so it gets a longer window than the 2-week readiness charts.
    const vo2Start = new Date(Date.now() - 119 * 86400000).toISOString().slice(0, 10);
    getDailyMetrics(vo2Start, end)
      .then((rows) => setVo2Metrics(rows.filter((r) => r.garminVo2Max != null)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadToday();
    loadMetrics();
    getHomeWeather()
      .then(setWeather)
      .catch(() => {})
      .finally(() => setWeatherLoading(false));
  }, [loadToday, loadMetrics]);

  function handleSessionChange(sessionId, completion) {
    setTodaySessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, completion } : s)));
  }

  // On phones every block is a direct child of one single-column grid (the wrappers use `contents`) so `order-*`
  // can put today's work first: greeting, readiness, today's training, week rings, races, routes, then the rest.
  // From lg up the wrappers become the normal 3-column layout again.
  return (
    <div className="grid grid-cols-1 gap-4 lg:block lg:space-y-5">
      <div className="order-1 lg:order-none flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow !text-usa-red">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
          <h1 className="display gradient-text mt-1 pb-1 text-4xl sm:text-5xl font-semibold leading-[1.12]">
            {greeting(name)}
            <span className="text-usa-red">.</span>
          </h1>
          {week && (
            <Link to="/today" className="relative z-10 mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-5 text-gray-300 hover:text-white">
              <span className="whitespace-nowrap">Week {week.weekNumber}{week.totalWeeks ? ` of ${week.totalWeeks}` : ""} · {week.phase?.name}</span>
              <span className="whitespace-nowrap"><b className="text-white">{week.completedCount}/{week.totalCount}</b> sessions done <span aria-hidden="true" className="text-usa-red">→</span></span>
            </Link>
          )}
        </div>
      </div>

      {!name && !welcomeDismissed && (
        <div className="order-2 lg:order-none">
          <WelcomeCard />
        </div>
      )}

      <div className="order-2 lg:hidden">
        {metricsError ? <ErrorState what="readiness" onRetry={loadMetrics} /> : <ReadinessBanner metrics={metrics} loading={metricsLoading} />}
      </div>

      <div className="order-5 lg:order-none">
        <RaceCountdowns featured />
      </div>

      <div className="contents lg:grid lg:gap-4 lg:grid-cols-3 lg:grid-rows-[auto_1fr] lg:items-start">
        {/* Main column: today's workouts + recommendations. */}
        <div className="order-3 lg:order-none lg:col-span-2 lg:row-start-1 space-y-4">
          <h2 className="section-title">Today's Training</h2>
          {todayError ? (
            <ErrorState what="today's plan" onRetry={loadToday} />
          ) : loading ? (
            <div className="space-y-2">
              <CardSkeleton className="h-44" lines={3} label="Loading today's plan" />
              <CardSkeleton className="h-36" lines={2} label="Loading today's plan" />
            </div>
          ) : (
            <div className="space-y-2">
              {todaySessions.length > 0 && <WorkoutScheduleWidget sessions={todaySessions} />}
              {todaySessions.length === 0 && <EmptyState icon="rest" title="Rest day">Nothing is scheduled today. Recovery is training too.</EmptyState>}
              {todaySessions.map((s) => (
                <SessionCard key={s.id} session={s} onChange={handleSessionChange} />
              ))}
              {!weatherLoading && todaySessions.length > 0 && <RecommendationsList sessions={todaySessions} weather={weather} />}
            </div>
          )}
        </div>

        {/* Sidebar: readiness (desktop only; phones show it at the top), VO2, weather, whoop + garmin activities. */}
        <div className="order-7 lg:order-none lg:col-span-1 lg:row-start-1 lg:row-span-2 space-y-4">
          <div className="hidden lg:block">
            {metricsError ? <ErrorState what="readiness" onRetry={loadMetrics} /> : <ReadinessBanner metrics={metrics} loading={metricsLoading} />}
          </div>
          <Vo2MaxGauge rows={vo2Metrics} loading={metricsLoading} />
          <WeatherBoard weather={weather} loading={weatherLoading} />
          <WhoopWorkoutsWidget />
          <GarminActivitiesWidget />
        </div>

        <div className="contents lg:block lg:col-span-2 lg:row-start-2 lg:space-y-4">
          <div className="order-4 lg:order-none">
            <WeeklyRings />
          </div>
          <div className="order-6 lg:order-none">
            <RecentRoutes />
          </div>
          <div className="order-8 lg:order-none space-y-4">
            <h2 className="section-title">Readiness Trends</h2>
            {metricsError ? <ErrorState what="readiness trends" onRetry={loadMetrics} /> : <ReadinessCharts metrics={metrics} loading={metricsLoading} />}
          </div>
        </div>
      </div>
    </div>
  );
}
