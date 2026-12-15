const express = require("express");
const prisma = require("../lib/prisma");
const { todayUTCMidnight } = require("../lib/dates");
const { LOCATIONS } = require("./weather");

const router = express.Router();

const calendarDaysUntil = (d) => Math.round((new Date(d) - todayUTCMidnight()) / 86400000);

const parse = (s) => {
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};

const shape = (r) => ({
  ...r,
  goals: parse(r.goals),
  recommended: parse(r.recommended),
  result: parse(r.result),
  daysUntil: calendarDaysUntil(r.date),
  decisionInDays: r.decisionDate ? calendarDaysUntil(r.decisionDate) : null,
  weatherLocation: r.locationKey && LOCATIONS[r.locationKey] ? { key: r.locationKey, ...LOCATIONS[r.locationKey] } : null,
});

// Every target race in date order (past ones keep their result).
router.get("/", async (req, res) => {
  const races = await prisma.race.findMany({ orderBy: [{ date: "asc" }, { sortOrder: "asc" }] });
  res.json(races.map(shape));
});

// The next race that has not happened yet.
router.get("/next", async (req, res) => {
  const race = await prisma.race.findFirst({ where: { date: { gte: todayUTCMidnight() } }, orderBy: { date: "asc" } });
  if (!race) return res.status(404).json({ error: "No upcoming race" });
  res.json(shape(race));
});

// Record a result or edit goals (e.g. set the IRONMAN Florida goal after Jacksonville).
router.patch("/:key", async (req, res) => {
  const existing = await prisma.race.findUnique({ where: { key: req.params.key } });
  if (!existing) return res.status(404).json({ error: "Race not found" });
  const { goals, recommended, result, notes, priority } = req.body;
  const data = {};
  if (goals !== undefined) data.goals = JSON.stringify(goals);
  if (recommended !== undefined) data.recommended = JSON.stringify(recommended);
  if (result !== undefined) data.result = JSON.stringify(result);
  if (notes !== undefined) data.notes = notes;
  if (priority !== undefined) data.priority = priority;
  res.json(shape(await prisma.race.update({ where: { key: req.params.key }, data })));
});

module.exports = router;
