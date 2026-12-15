const express = require("express");
const prisma = require("../lib/prisma");
const { resolvePlan, planWhere } = require("../lib/plans");

const router = express.Router();

router.get("/", async (req, res) => {
  const plan = await resolvePlan(req.query.plan);
  if (req.query.plan && !plan) return res.status(404).json({ error: "Plan not found" });
  const phases = await prisma.phase.findMany({
    where: planWhere(plan),
    orderBy: { order: "asc" },
    include: { weeks: { orderBy: { weekNumber: "asc" } } },
  });
  res.json(phases);
});

// Reference "template" week for a phase: the plan's own middle week, sessions included.
router.get("/:order/template", async (req, res) => {
  const plan = await resolvePlan(req.query.plan);
  if (req.query.plan && !plan) return res.status(404).json({ error: "Plan not found" });
  const order = Number(req.params.order);
  const phase = await prisma.phase.findFirst({ where: { order, ...planWhere(plan) }, include: { weeks: { orderBy: { weekNumber: "asc" } } } });
  if (!phase) return res.status(404).json({ error: "Phase not found" });
  const midWeek = phase.weeks[Math.floor(phase.weeks.length / 2)];
  const week = await prisma.week.findFirst({
    where: { weekNumber: midWeek.weekNumber, planId: phase.planId },
    include: { sessions: { orderBy: [{ date: "asc" }, { order: "asc" }] } },
  });
  res.json({ phase, templateWeek: week });
});

module.exports = router;
