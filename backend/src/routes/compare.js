const express = require("express");
const prisma = require("../lib/prisma");
const { todayUTCMidnight } = require("../lib/dates");
const { resolvePlan, planWhere } = require("../lib/plans");
const { disciplineOf, dedupeActivities, localDay, summarize, MI, YD_PER_M } = require("../lib/activities");

const router = express.Router();

const iso = (d) => d.toISOString().slice(0, 10);
const r1 = (n) => Math.round(n * 10) / 10;

async function activitiesBetween(start, end) {
  // Pad a day each side; the exact day is decided from the watch's local time.
  const acts = await prisma.garminActivity.findMany({
    where: { start: { gte: new Date(start.getTime() - 86400000), lt: new Date(end.getTime() + 2 * 86400000) } },
    orderBy: { start: "asc" },
  });
  return dedupeActivities(acts).filter((a) => {
    const d = localDay(a);
    return d >= iso(start) && d <= iso(end);
  });
}

// Weekly planned vs actual for the whole plan (future weeks have actual = null).
router.get("/weeks", async (req, res) => {
  const plan = await resolvePlan(req.query.plan);
  if (req.query.plan && !plan) return res.status(404).json({ error: "Plan not found" });
  const weeks = await prisma.week.findMany({ where: planWhere(plan), orderBy: { weekNumber: "asc" }, include: { phase: true } });
  if (!weeks.length) return res.json([]);
  const today = todayUTCMidnight();
  const all = await activitiesBetween(weeks[0].startDate, weeks[weeks.length - 1].endDate);
  const out = weeks.map((w) => {
    const started = w.startDate <= today;
    const acts = all.filter((a) => localDay(a) >= iso(w.startDate) && localDay(a) <= iso(w.endDate));
    const actual = started ? summarize(acts) : null;
    return {
      weekNumber: w.weekNumber,
      startDate: w.startDate,
      endDate: w.endDate,
      phase: w.phase?.name,
      kind: w.kind,
      complete: w.endDate < today,
      planned: {
        runMi: w.runMileage,
        bikeMi: w.bikeMileage,
        bikeHours: w.bikeHours,
        swimYd: w.swimYards,
        strength: w.strengthCount,
        hours: w.totalHours,
      },
      actual,
    };
  });
  res.json(out);
});

// Calendar-week (Mon-Sun) totals for the last N weeks ending with the current one, independent of
// any plan. Feeds the Weekly Recap progress chart.
router.get("/history", async (req, res) => {
  const n = Math.min(Math.max(Number(req.query.weeks) || 16, 1), 52);
  const today = todayUTCMidnight();
  const monday = new Date(today.getTime() - ((today.getUTCDay() + 6) % 7) * 86400000);
  const first = new Date(monday.getTime() - (n - 1) * 7 * 86400000);
  const last = new Date(monday.getTime() + 6 * 86400000);
  const all = await activitiesBetween(first, last);
  const out = [];
  for (let i = 0; i < n; i++) {
    const start = new Date(first.getTime() + i * 7 * 86400000);
    const end = new Date(start.getTime() + 6 * 86400000);
    const acts = all.filter((a) => localDay(a) >= iso(start) && localDay(a) <= iso(end));
    out.push({ startDate: iso(start), endDate: iso(end), current: i === n - 1, actual: summarize(acts) });
  }
  res.json(out);
});

// Day-by-day for one week: each planned session next to what was recorded that day.
router.get("/week/:weekNumber", async (req, res) => {
  const plan = await resolvePlan(req.query.plan);
  if (req.query.plan && !plan) return res.status(404).json({ error: "Plan not found" });
  const week = await prisma.week.findFirst({
    where: { weekNumber: Number(req.params.weekNumber), ...planWhere(plan) },
    include: { sessions: { include: { completion: true }, orderBy: [{ date: "asc" }, { order: "asc" }] } },
  });
  if (!week) return res.status(404).json({ error: "Week not found" });
  const today = todayUTCMidnight();
  const acts = await activitiesBetween(week.startDate, week.endDate);

  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date(week.startDate.getTime() + i * 86400000);
    const key = iso(date);
    const planned = week.sessions.filter((s) => iso(s.date) === key);
    const actual = acts.filter((a) => localDay(a) === key);
    const disciplines = [...new Set([...planned.map((s) => s.discipline), ...actual.map((a) => disciplineOf(a.typeKey)).filter(Boolean)])].filter((d) => d !== "RACE");
    const rows = disciplines.map((d) => {
      const ps = planned.filter((s) => s.discipline === d);
      const as = actual.filter((a) => disciplineOf(a.typeKey) === d);
      const plannedMin = ps.reduce((n, s) => n + (s.durationMin || 0), 0);
      const plannedMi = ps.reduce((n, s) => n + (s.distanceMi || 0), 0);
      const actualMin = as.reduce((n, a) => n + (a.durationSec || 0) / 60, 0);
      const actualMi = as.reduce((n, a) => n + (a.distanceMeter || 0) / MI, 0);
      const actualYd = as.reduce((n, a) => n + (a.distanceMeter || 0) * YD_PER_M, 0);
      let status;
      if (!ps.length) status = "extra";
      else if (as.length) {
        const ratio = plannedMin ? actualMin / plannedMin : 1;
        status = ratio >= 0.85 ? "hit" : "partial";
      } else if (ps.every((s) => s.completion?.completed)) status = "hit"; // marked done by hand
      else status = date < today ? "missed" : "upcoming";
      const avgHr = as.length ? Math.round(as.reduce((n, a) => n + (a.avgHr || 0), 0) / as.filter((a) => a.avgHr).length || 0) || null : null;
      return {
        discipline: d,
        status,
        planned: ps.length ? { titles: ps.map((s) => s.title), minutes: plannedMin, miles: r1(plannedMi) } : null,
        actual: as.length ? { minutes: Math.round(actualMin), miles: r1(actualMi), yards: Math.round(actualYd / 25) * 25, avgHr, activities: as.map((a) => a.name) } : null,
      };
    });
    days.push({ date: key, dayOfWeek: date.getUTCDay(), rows });
  }
  res.json({ weekNumber: week.weekNumber, startDate: week.startDate, endDate: week.endDate, days });
});

module.exports = router;
