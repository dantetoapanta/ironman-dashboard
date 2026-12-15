// Config + athlete baselines for the Dec 2026 -> Nov 2027 plan.
// Everything the plan engine needs that is a *decision* or a *measurement* lives
// here so it can be reviewed and changed in one place.

const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d)); // m is 1-12 here

const PLAN = {
  key: "2027-jax-fl",
  name: "Marathon → Jacksonville → IRONMAN Florida (Dec 2026 – Nov 2027)",
  start: utc(2026, 12, 14), // Monday after the 70.3 (Sun Dec 13)
  end: utc(2027, 11, 7), // Sunday that closes IRONMAN Florida week
  weeks: 47,
};

// Races. `priority` A/B/C; `goals` are the athlete's own targets, `recommended`
// is what the data supports (see docs/TRAINING_PLAN_2027.md for the reasoning).
const RACES = [
  {
    key: "clearwater-marathon-2027",
    name: "Clearwater Marathon",
    date: utc(2027, 1, 31),
    location: "Clearwater, FL",
    locationKey: "clearwater",
    distance: "26.2 mi",
    priority: "B", // preparation for IRONMAN Jacksonville
    goals: { A: "2:45", B: "2:52", C: "2:58" },
    recommended: { A: "2:58", B: "3:01", C: "3:05 (PR vs 3:06)" },
    notes: "PREPARATION race for IRONMAN Jacksonville: a big run-fitness block, raced at a realistic effort, not at any cost to the Ironman build. Previous marathon: 3:06 with minimal prep. 2:45 needs a VDOT of ~59; current data supports ~53-54.",
  },
  {
    key: "gasparilla-half-2027",
    name: "Publix Gasparilla Half Marathon",
    date: utc(2027, 2, 21),
    location: "Tampa, FL",
    locationKey: "tampa",
    distance: "13.1 mi",
    priority: "C", // preparation / fitness check, optional race
    goals: { A: "1:20" },
    recommended: { A: "1:25", B: "1:27" },
    notes: "PREPARATION race for IRONMAN Jacksonville. Go/no-go decision Thu Feb 11 (10 days out) based on marathon recovery: race it, or run it steady as a long run. If in doubt, run it steady: nothing here is worth a setback before the Ironman build.",
    decisionDate: utc(2027, 2, 11),
  },
  {
    key: "ironman-jacksonville-2027",
    name: "IRONMAN Jacksonville",
    date: utc(2027, 5, 16),
    location: "Jacksonville, FL",
    locationKey: "jacksonville",
    distance: "2.4 mi / 112 mi / 26.2 mi",
    priority: "A",
    goals: { A: "10:30" },
    recommended: { A: "10:45", B: "11:00" },
    notes: "Sub-10:30 needs roughly a 5:25 bike plus a ~3:43 marathon off the bike; the Dec 13 70.3 splits project to about 11:00-11:10. Re-evaluate after the Mar 31 FTP test and Apr 6 run test.",
  },
  {
    key: "ironman-florida-2027",
    name: "IRONMAN Florida",
    date: utc(2027, 11, 6),
    location: "Panama City Beach, FL",
    locationKey: "panama-city-beach",
    distance: "2.4 mi / 112 mi / 26.2 mi",
    priority: "A",
    goals: {},
    recommended: {},
    notes: "Goal to be set after Jacksonville, based on that result.",
  },
];

// Weather coordinates for the new race sites (home bases already exist).
const WEATHER_LOCATIONS = {
  clearwater: { name: "Clearwater, FL (Marathon)", lat: 27.9659, lon: -82.8001, tz: "America/New_York" },
  jacksonville: { name: "Jacksonville, FL (IRONMAN)", lat: 30.3322, lon: -81.6557, tz: "America/New_York" },
  "panama-city-beach": { name: "Panama City Beach, FL (IRONMAN Florida)", lat: 30.1766, lon: -85.8055, tz: "America/Chicago" },
};

// Baselines, derived from the athlete's Garmin/Whoop history (see docs). These
// are *provisional*: the benchmark tests below replace them.
const BASELINES = {
  vdot: 53, // 18:50 5K ~ 53.4; 3:06 marathon with minimal prep ~ 51.5
  ftp: 190, // provisional (Kickr rides: 83 min @ 171 W, HR 146). First test Dec 30.
  cssSecPer100y: 100, // 1:40/100y: Dec-4 pool 1475 yd in 25:00 (1:42), 70.3 swim 36:00 (1:42/100y OW)
  maxHr: 198, // highest HR on file
  easyHrCap: 150, // ~76% of max. 89% of run miles since July averaged >=150 bpm
  squat: 300,
  deadlift: 315,
  bench: 200,
  rdl: 205,
};

// Fueling. Sodium rule from Omaha (cramping was sodium, not carbs): 500-700 mg/hr on the bike.
const FUEL = {
  bikeSodium: { cool: 500, mild: 600, hot: 700 }, // mg/hr by conditions
  runSodium: { cool: 300, mild: 400, hot: 500 }, // extension of the rule to long runs (decision)
  fluidOz: { cool: 20, mild: 24, hot: 32 },
};

// Volume caps. The old 60 mi / 16 mi long-run cap was set for a 70.3 build.
const CAPS = {
  marathonBlock: { weeklyMi: 55, longRunMi: 20 },
  ironmanBlock: { weeklyMi: 62, longRunMi: 18 },
  maxWeeklyHours: 20, // sanity ceiling for a full-time student; test warns above this
};

// SIE exam date was left blank in the brief. Set it (UTC date) and the plan
// eases the exam week + the day before; null = not scheduled yet.
const SIE_EXAM_DATE = null;

// Class blocks (day -> [start,end]) for Spring 2027, 24h clock.
const SPRING_BLOCKS = [
  ...["MON", "WED", "FRI"].flatMap((day) => [
    { day, start: "10:00", end: "11:10", label: "FIN 310" },
    { day, start: "11:30", end: "12:40", label: "MKT 300" },
  ]),
  { day: "TUE", start: "12:00", end: "13:50", label: "ECO 320" },
  { day: "TUE", start: "14:00", end: "15:50", label: "HON 220" },
  { day: "THU", start: "08:00", end: "09:50", label: "FIN 370 (SIE)" },
  { day: "THU", start: "12:00", end: "13:50", label: "ECO 320" },
  { day: "THU", start: "14:00", end: "15:50", label: "HON 220" },
];

const SEMESTER = {
  classesStart: utc(2027, 1, 19),
  springBreakStart: utc(2027, 3, 7),
  springBreakEnd: utc(2027, 3, 14),
  lastClass: utc(2027, 5, 3),
  finalsStart: utc(2027, 5, 4),
  finalsEnd: utc(2027, 5, 7),
};

module.exports = { utc, PLAN, RACES, WEATHER_LOCATIONS, BASELINES, FUEL, CAPS, SIE_EXAM_DATE, SPRING_BLOCKS, SEMESTER };
