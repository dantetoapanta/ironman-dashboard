// Shared helpers for turning Garmin activities into plan-comparable numbers.

const MI = 1609.344;
const YD_PER_M = 1.09361;

const RUN_TYPES = new Set(["running", "track_running", "trail_running", "treadmill_running", "virtual_run"]);
const BIKE_TYPES = new Set(["cycling", "indoor_cycling", "virtual_ride", "road_biking", "mountain_biking", "gravel_cycling"]);
const SWIM_TYPES = new Set(["lap_swimming", "open_water_swimming"]);
const LIFT_TYPES = new Set(["strength_training"]);

function disciplineOf(typeKey) {
  if (RUN_TYPES.has(typeKey)) return "RUN";
  if (BIKE_TYPES.has(typeKey)) return "BIKE";
  if (SWIM_TYPES.has(typeKey)) return "SWIM";
  if (LIFT_TYPES.has(typeKey)) return "LIFT";
  return null;
}

// The trainer app records a second "virtual ride" next to the watch's indoor
// activity. Drop an activity with no training load when another one with a load
// started within 5 minutes (same rule as the Garmin activities endpoint).
function dedupeActivities(list) {
  return list.filter(
    (a) =>
      a.trainingLoad != null ||
      !list.some((b) => b !== a && b.trainingLoad != null && Math.abs(new Date(b.start) - new Date(a.start)) <= 5 * 60 * 1000)
  );
}

// "YYYY-MM-DD" from the wall-clock time Garmin recorded (no timezone shift).
const localDay = (a) => (a.startLocal || new Date(a.start).toISOString()).slice(0, 10);

function summarize(activities) {
  const out = { runMi: 0, bikeMi: 0, bikeHours: 0, swimYd: 0, lifts: 0, hours: 0, count: 0 };
  for (const a of dedupeActivities(activities)) {
    const d = disciplineOf(a.typeKey);
    if (!d) continue;
    out.count++;
    const hrs = (a.durationSec || 0) / 3600;
    out.hours += hrs;
    if (d === "RUN") out.runMi += (a.distanceMeter || 0) / MI;
    if (d === "BIKE") {
      out.bikeMi += (a.distanceMeter || 0) / MI;
      out.bikeHours += hrs;
    }
    if (d === "SWIM") out.swimYd += (a.distanceMeter || 0) * YD_PER_M;
    if (d === "LIFT") out.lifts += 1;
  }
  for (const k of ["runMi", "bikeMi", "bikeHours", "hours"]) out[k] = Math.round(out[k] * 10) / 10;
  out.swimYd = Math.round(out.swimYd / 50) * 50;
  return out;
}

module.exports = { disciplineOf, dedupeActivities, localDay, summarize, MI, YD_PER_M };
