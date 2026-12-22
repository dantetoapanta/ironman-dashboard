import { useEffect, useState } from "react";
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

const ATHLETE_NAME = "Dante";

export default function Home() {
  const [todaySessions, setTodaySessions] = useState([]);
  const [metrics, setMetrics] = useState([]);
  const [vo2Metrics, setVo2Metrics] = useState([]);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [weatherLoading, setWeatherLoading] = useState(true);

  useEffect(() => {
    Promise.all([getCurrentWeek(), getTodaySessions()])
      .then(([, t]) => setTodaySessions(t))
      .finally(() => setLoading(false));

    const end = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10);
    getDailyMetrics(start, end)
      .then(setMetrics)
      .catch(() => {})
      .finally(() => setMetricsLoading(false));

    // VO2 max moves slowly, so it gets a longer window than the 2-week readiness charts.
    const vo2Start = new Date(Date.now() - 119 * 86400000).toISOString().slice(0, 10);
    getDailyMetrics(vo2Start, end)
      .then((rows) => setVo2Metrics(rows.filter((r) => r.garminVo2Max != null)))
      .catch(() => {});

    getHomeWeather()
      .then(setWeather)
      .catch(() => {})
      .finally(() => setWeatherLoading(false));
  }, []);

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
          <h1 className="display gradient-text mt-1 text-4xl sm:text-5xl font-semibold">
            {greeting(ATHLETE_NAME)}
            <span className="text-usa-red">.</span>
          </h1>
        </div>
      </div>

      <div className="order-2 lg:hidden">
        <ReadinessBanner metrics={metrics} loading={metricsLoading} />
      </div>

      <div className="order-5 lg:order-none">
        <RaceCountdowns />
      </div>

      <div className="contents lg:grid lg:gap-4 lg:grid-cols-3 lg:grid-rows-[auto_1fr] lg:items-start">
        {/* Main column: today's workouts + recommendations. */}
        <div className="order-3 lg:order-none lg:col-span-2 lg:row-start-1 space-y-4">
          <h2 className="section-title">Today's Training</h2>
          {loading ? (
            <div className="space-y-2">
              <CardSkeleton className="h-44" lines={3} label="Loading today's plan" />
              <CardSkeleton className="h-36" lines={2} label="Loading today's plan" />
            </div>
          ) : (
            <div className="space-y-2">
              {todaySessions.length > 0 && <WorkoutScheduleWidget sessions={todaySessions} />}
              {todaySessions.length === 0 && <div className="text-sm text-gray-500">No sessions scheduled today. Rest up.</div>}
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
            <ReadinessBanner metrics={metrics} loading={metricsLoading} />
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
            <ReadinessCharts metrics={metrics} loading={metricsLoading} />
          </div>
        </div>
      </div>
    </div>
  );
}
