const express = require("express");
const prisma = require("../lib/prisma");

const router = express.Router();

// All plans, newest first. The ACTIVE one drives the dashboard; ARCHIVED ones
// stay viewable via ?plan=<key> on /api/weeks and /api/phases.
router.get("/", async (req, res) => {
  const plans = await prisma.plan.findMany({
    orderBy: { startDate: "desc" },
    include: { _count: { select: { weeks: true, phases: true } } },
  });
  res.json(plans);
});

module.exports = router;
