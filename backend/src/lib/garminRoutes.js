// Route lines for outdoor runs/rides. Garmin's personal API has no GPS endpoint, but it will hand over
// each activity's original file (zip -> .fit), which carries the GPS track. We decode it, thin it to a
// few hundred points, trim the start/end for privacy (the app has no login), and store the polyline.
const AdmZip = require("adm-zip");
const FitParser = require("fit-file-parser").default || require("fit-file-parser");
const prisma = require("./prisma");
const garmin = require("./garmin");
const { encode, trimEnds } = require("./polyline");

// Outdoor types only. Indoor/virtual rides either have no GPS or carry the trainer app's fake world coordinates.
const OUTDOOR = ["running", "trail_running", "track_running", "cycling", "road_biking", "gravel_cycling", "mountain_biking"];
const MAX_POINTS = 300;
const MIN_METERS = 800;

function parseFit(buffer) {
  const parser = new FitParser({ force: true, lengthUnit: "m", mode: "list" });
  return new Promise((resolve, reject) => parser.parse(buffer, (err, data) => (err ? reject(err) : resolve(data))));
}

// Zip (as downloaded from Garmin) -> trimmed encoded polyline, or null when the activity has no usable GPS.
async function routeFromZip(zipBuffer) {
  const entry = new AdmZip(zipBuffer).getEntries().find((e) => /\.fit$/i.test(e.entryName));
  if (!entry) return null;
  const data = await parseFit(entry.getData());
  const pts = (data.records || [])
    .filter((r) => typeof r.position_lat === "number" && typeof r.position_long === "number")
    .map((r) => [r.position_lat, r.position_long]);
  if (pts.length < 20) return null;
  const step = Math.max(1, Math.floor(pts.length / MAX_POINTS));
  const thin = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
  return trimEnds(encode(thin)) || null;
}

let inflight = null;

// Fetch routes for the newest outdoor activities that haven't been checked yet.
function syncRoutes(limit = 6) {
  if (inflight) return inflight;
  inflight = (async () => {
    if (!garmin.isConfigured()) return { checked: 0, withRoute: 0 };
    const todo = await prisma.garminActivity.findMany({
      where: { routeChecked: false, typeKey: { in: OUTDOOR }, distanceMeter: { gte: MIN_METERS } },
      orderBy: { start: "desc" },
      take: limit,
    });
    let withRoute = 0;
    for (const a of todo) {
      try {
        const zip = await garmin.downloadActivityFile(a.garminId);
        const polyline = await routeFromZip(zip);
        await prisma.garminActivity.update({ where: { id: a.id }, data: { routePolyline: polyline, routeChecked: true } });
        if (polyline) withRoute++;
      } catch (err) {
        console.error(`[routes] activity ${a.garminId}: ${err.message}`); // leave unchecked; retried next time
      }
    }
    return { checked: todo.length, withRoute };
  })().finally(() => { inflight = null; });
  return inflight;
}

module.exports = { OUTDOOR, routeFromZip, syncRoutes };
