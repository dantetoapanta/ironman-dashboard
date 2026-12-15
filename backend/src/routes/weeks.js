const express = require("express");
const prisma = require("../lib/prisma");
const { todayUTCMidnight } = require("../lib/dates");
const { resolvePlan, planWhere } = require("../lib/plans");

const router = express.Router();

function withCompliance(week) {
  const total = week.sessions.filter((s) => s.discipline !== "RACE").length;
  const done = week.sessions.filter((s) => s.discipline !== "RACE" && s.completion?.completed).length;
  return {
    ...week,
    completionPct: total === 0 ? 0 : Math.round((done / total) * 100),
    completedCount: done,
    totalCount: total,
  };
}

// ?plan=<key> selects an archived/other plan; the default is the ACTIVE plan.
async function planFor(req, res) {
  const plan = await resolvePlan(req.query.plan);
  if (req.query.plan && !plan) {
    res.status(404).json({ error: "Plan not found" });
    return undefined;
  }
  return plan || null;
}

router.get("/", async (req, res) => {
  const plan = await planFor(req, res);
  if (plan === undefined) return;
  const weeks = await prisma.week.findMany({
    where: planWhere(plan),
    include: { phase: true, sessions: { include: { completion: true }, orderBy: [{ date: "asc" }, { order: "asc" }] } },
    orderBy: { weekNumber: "asc" },
  });
  res.json(weeks.map(withCompliance));
});

router.get("/current", async (req, res) => {
  const plan = await planFor(req, res);
  if (plan === undefined) return;
  const today = todayUTCMidnight();
  const include = { phase: true, sessions: { include: { completion: true }, orderBy: [{ date: "asc" }, { order: "asc" }] } };
  const inRange = { startDate: { lte: today }, endDate: { gte: today } };
  let week = await prisma.week.findFirst({ where: { ...inRange, ...planWhere(plan) }, include });
  if (!week && !req.query.plan) week = await prisma.week.findFirst({ where: inRange, include }); // between plans
  if (!week) return res.status(404).json({ error: "No week found for today's date" });
  const totalWeeks = await prisma.week.count({ where: week.planId ? { planId: week.planId } : {} });
  res.json({ ...withCompliance(week), totalWeeks });
});

router.get("/:weekNumber", async (req, res) => {
  const plan = await planFor(req, res);
  if (plan === undefined) return;
  const weekNumber = Number(req.params.weekNumber);
  const week = await prisma.week.findFirst({
    where: { weekNumber, ...planWhere(plan) },
    include: { phase: true, sessions: { include: { completion: true }, orderBy: [{ date: "asc" }, { order: "asc" }] } },
  });
  if (!week) return res.status(404).json({ error: "Week not found" });
  res.json(withCompliance(week));
});

module.exports = router;
