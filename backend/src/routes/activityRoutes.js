const express = require("express");
const prisma = require("../lib/prisma");
const { OUTDOOR, syncRoutes } = require("../lib/garminRoutes");

const router = express.Router();

// Newest outdoor runs/rides that have a GPS route. Fetches any missing routes first (a few per call).
router.get("/recent", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 5, 20);
  try {
    await syncRoutes(6);
  } catch (err) {
    console.error("[routes] sync failed:", err.message);
  }
  const rows = await prisma.garminActivity.findMany({
    where: { routePolyline: { not: null }, typeKey: { in: OUTDOOR } },
    orderBy: { start: "desc" },
    take: limit,
    select: { id: true, name: true, typeKey: true, start: true, startLocal: true, distanceMeter: true, durationSec: true, elevationGainM: true, avgHr: true, routePolyline: true },
  });
  res.json(rows);
});

// Backfill: POST /api/routes/sync?limit=20
router.post("/sync", async (req, res) => {
  try {
    res.json(await syncRoutes(Math.min(Number(req.query.limit) || 20, 40)));
  } catch (err) {
    res.status(500).json({ error: "Route sync failed", detail: err.message });
  }
});

module.exports = router;
