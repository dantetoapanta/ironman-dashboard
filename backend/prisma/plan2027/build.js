// Assembles the dated plan (phases, weeks, sessions, races, schedule profiles)
// from the week table. Pure: no database, no network. `seed-plan-2027.js`
// writes the result to Postgres; the tests in backend/test check it.

const cfg = require("./config");
const { runPaces, swimPaces } = require("./paces");
const S = require("./sessions");
const { PHASES, WEEKS, vdotFor, ftpFor, cssFor, carbsFor } = require("./weeks");

const DAY_MS = 86400000;
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const DOW = { MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6, SUN: 0 };
const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

// ---------------------------------------------------------------------------
// Time slots: where each session sits in the day, given the Spring class grid.
// Mon/Wed/Fri: free before ~9:30 and after ~1:00. Tue: before ~11:30, after ~4:15.
// Thu: free 10:00-12:00 and after ~4:15. Weekends fully free.
// ---------------------------------------------------------------------------
function slotStart(day, slot, hot) {
  const weekend = day === "SAT" || day === "SUN";
  if (slot === "AM") {
    if (weekend) return hot ? 6 * 60 : 7 * 60;
    if (day === "TUE") return hot ? 7 * 60 : 7 * 60 + 30;
    return hot ? 6 * 60 + 30 : 7 * 60;
  }
  if (slot === "MID") return 10 * 60 + 15; // Thursday's 10:00-12:00 gap
  // PM
  if (weekend) return 15 * 60;
  if (day === "TUE" || day === "THU") return 16 * 60 + 30;
  return 13 * 60 + 30; // Mon/Wed/Fri after the 12:40 class
}

function ctxFor(n, start) {
  const wed = new Date(start.getTime() + 2 * DAY_MS);
  const month = wed.getUTCMonth() + 1;
  return {
    n,
    paces: runPaces(vdotFor(n)),
    vdot: vdotFor(n),
    ftp: ftpFor(n),
    css: cssFor(n),
    swim: S.swimPaces(cssFor(n)),
    season: S.seasonFor(wed),
    carbsPerHr: carbsFor(n),
    indoorNote: "Fan on, window open; weigh before/after once to learn your sweat rate.",
    waterCold: month <= 3 || month === 12,
  };
}

// ---------------------------------------------------------------------------
// Week composers
// ---------------------------------------------------------------------------

function standardWeek(ctx, w) {
  const out = [];
  const add = (day, slot, s) => s && out.push({ day, slot, s });
  const { run, swim, bike, lift } = w;
  const build = w.kind === "build" || w.kind === "test" || w.kind === "peak";

  const q = S.qualityRun(ctx, run.q);
  const long = S.longRun(ctx, run.long, { k: run.lk, n: run.ln });
  const thu = run.thu || 0;
  const brickMi = bike.brick ? bike.brick.mi : 0;
  const rem = Math.max(run.total - long.distanceMi - q.distanceMi - thu - brickMi, 0);
  const mon = Math.max(S.half(rem * 0.28), 3);
  const wed = Math.max(S.half(rem * 0.36), 3);
  const fri = Math.max(S.half(rem - mon - wed), 3);

  // Monday: swim AM, easy run + lower-body strength PM
  if (swim.mon) add("MON", "AM", S.swimSession(ctx, swim.mon[0], swim.mon[1]));
  add("MON", "PM", S.easyRun(ctx, mon));
  if (lift.mon) add("MON", "PM", S.lift(ctx, "lower", lift.mon));

  // Tuesday: quality run AM, easy Kickr spin PM
  add("TUE", "AM", q);
  if (bike.tue) add("TUE", "PM", S.bikeSpin(ctx, bike.tue));

  // Wednesday: easy run AM, bike intervals OR open water PM
  add("WED", "AM", S.easyRun(ctx, wed, build ? { strides: 4 } : {}));
  if (bike.wed) add("WED", "PM", bike.wed.k === "spin" ? S.bikeSpin(ctx, bike.wed.min, w.kc ? "Kansas City: gym bike is fine." : "") : S.bikeIntervals(ctx, bike.wed.k, bike.wed.min));
  if (swim.ow && swim.ow.day === "WED") add("WED", "PM", S.openWater(ctx, swim.ow.yd));

  // Thursday: shakeout (or rest), optional durability lift, optional open water in the 10-12 window
  const owThu = swim.ow && swim.ow.day === "THU";
  if (owThu) add("THU", "MID", S.openWater(ctx, swim.ow.yd));
  if (thu) add("THU", owThu ? "PM" : "MID", S.shakeout(ctx, thu));
  if (lift.thu) add("THU", "PM", S.lift(ctx, "durability", lift.thu));

  // Friday: swim AM, easy run + upper-body strength PM
  if (swim.fri) add("FRI", "AM", S.swimSession(ctx, swim.fri[0], swim.fri[1]));
  add("FRI", "PM", S.easyRun(ctx, fri));
  if (lift.fri) add("FRI", "PM", S.lift(ctx, "upper", lift.fri));

  // Saturday: long ride (+ brick run on key weeks)
  if (bike.sat && bike.sat.mi) {
    if (bike.sat.gym) add("SAT", "AM", S.bikeSpin(ctx, 90, "Kansas City: no trainer? Use a gym bike or spin class, or ride outdoors if you have a bike with you."));
    else add("SAT", "AM", S.longRide(ctx, bike.sat.mi, { blocks: bike.sat.blocks, overdistance: bike.sat.od }));
    if (bike.brick) add("SAT", "AM", S.brickRun(ctx, bike.brick.mi, bike.brick.iron ? ctx.paces.ironRun : ctx.paces.easy, bike.brick.label));
  }

  // Sunday: long run
  add("SUN", "AM", long);
  return out;
}

function customWeek(ctx, w) {
  const out = [];
  const add = (day, slot, s) => s && out.push({ day, slot, s });
  const p = ctx.paces;
  switch (w.custom) {
    case "w1":
      add("MON", "AM", S.swimSession(ctx, "recovery", 1500));
      add("MON", "PM", S.recoveryDay("Recovery Walk + Mobility", "Day-after-race: 30min easy walk and 10min mobility. Eat, hydrate, sleep. Whoop recovery under 40 means this is the whole day."));
      add("TUE", "PM", S.bikeSpin(ctx, 30, "Only if legs feel fine; otherwise a walk."));
      add("WED", "AM", S.easyRun(ctx, 3, { note: "First run back: stop at 3 mi even if it feels great." }));
      add("FRI", "AM", S.swimSession(ctx, "recovery", 1800));
      add("FRI", "PM", S.easyRun(ctx, 3));
      add("FRI", "PM", S.lift(ctx, "upper", "recover"));
      add("SAT", "AM", S.bikeSpin(ctx, 60, "Outdoors or Kickr, whichever feels better. Zone 1-2 only."));
      add("SUN", "AM", S.easyRun(ctx, 5, { title: "Easy Run", note: "Relaxed. This is the longest run of the week." }));
      break;
    case "w7": {
      const goalPace = p.marathon;
      add("MON", "AM", S.swimSession(ctx, "aerobic", 2000));
      add("MON", "PM", S.easyRun(ctx, 5, { strides: 4 }));
      add("MON", "PM", S.lift(ctx, "lower", "taper"));
      add("TUE", "AM", S.qualityRun(ctx, { k: "mp", reps: 1, mi: 3, note: "Sharpener: this is what the first 3 miles of race day should feel like." }));
      add("TUE", "PM", S.bikeSpin(ctx, 30));
      add("WED", "AM", S.easyRun(ctx, 4));
      add("THU", "MID", S.shakeout(ctx, 3));
      add("FRI", "AM", S.swimSession(ctx, "recovery", 1200));
      add("SAT", "AM", S.shakeout(ctx, 2, "Pick up bib, then feet up. Lay out kit, gels and sodium."));
      add(
        "SUN",
        "AM",
        S.raceDay(
          "CLEARWATER MARATHON",
          `26.2 mi, Sun Jan 31. Plan A (data-supported): ~2:58-3:01, even/negative split: 13.1 @ ${goalPace} (≈${p.marathonFinish} pace at VDOT ${ctx.vdot}), then hold or drop 5 s/mi. Do NOT start at 2:45 pace (6:17/mi): that is ~30 s/mi faster than your current marathon fitness. Fuel: ~60 g carbs/hr (gel every 30 min), 400-500 mg sodium/hr, water at every aid station. Race-morning: 3 hr before eat the same breakfast as long-run days. Whoop check Fri/Sat night.`,
          { estHours: 3.0, race: { runMi: 26.2 }, goals: cfg.RACES[0].goals, recommended: cfg.RACES[0].recommended }
        )
      );
      break;
    }
    case "w8":
      add("MON", "AM", S.swimSession(ctx, "recovery", 2000));
      add("MON", "PM", S.recoveryDay("Recovery Walk + Mobility", "No running Mon-Wed. 30min walk + 10min mobility. Legs should feel lighter each day."));
      add("TUE", "PM", S.bikeSpin(ctx, 40));
      add("WED", "PM", S.bikeSpin(ctx, 45));
      add("THU", "MID", S.easyRun(ctx, 3, { note: "First run back. Walk-run it if anything is sore." }));
      add("FRI", "AM", S.swimSession(ctx, "recovery", 2000));
      add("FRI", "PM", S.easyRun(ctx, 3));
      add("FRI", "PM", S.lift(ctx, "upper", "recover"));
      add("SAT", "AM", S.bikeSpin(ctx, 60, "Outdoors, flat and easy."));
      add("SUN", "AM", S.easyRun(ctx, 6, { note: "If HRV is still >10% below your ~135 ms baseline, make this a bike instead." }));
      break;
    case "w10":
      add("MON", "AM", S.swimSession(ctx, "aerobic", 2000));
      add("MON", "PM", S.easyRun(ctx, 5, { strides: 4 }));
      add("MON", "PM", S.lift(ctx, "lower", "taper"));
      add("TUE", "AM", S.qualityRun(ctx, { k: "hmp", reps: 3, mi: 1, note: "Race-week sharpener." }));
      add("TUE", "PM", S.bikeSpin(ctx, 40));
      add("WED", "AM", S.easyRun(ctx, 4));
      add("WED", "PM", S.bikeIntervals(ctx, "openers", 45));
      add("THU", "MID", S.shakeout(ctx, 3));
      add("FRI", "AM", S.swimSession(ctx, "openers", 1200));
      add("SAT", "AM", S.shakeout(ctx, 2, "Bib pickup, gear laid out."));
      add(
        "SUN",
        "AM",
        S.raceDay(
          "GASPARILLA HALF MARATHON (race or steady)",
          `13.1 mi, Sun Feb 21, Tampa. RACE option (if the Feb 11 check passes): goal 1:25 (≈${p.half}-6:30/mi at VDOT 54; 1:20 needs VDOT ~58.4 and is not supported by the data). STEADY option: 13.1 mi @ 7:15-7:30/mi, treated as a long run. Fuel: 1 gel at mile 6, sodium 300-400 mg/hr, water at every station.`,
          { estHours: 1.5, race: { runMi: 13.1 }, goals: cfg.RACES[1].goals, recommended: cfg.RACES[1].recommended }
        )
      );
      break;
    case "w22": {
      add("MON", "AM", S.swimSession(ctx, "aerobic", 2000));
      add("MON", "PM", S.easyRun(ctx, 4, { strides: 4 }));
      add("TUE", "AM", S.easyRun(ctx, 4, { note: "Add 3x1min @ IRONMAN run effort in the middle." }));
      add("TUE", "PM", S.bikeSpin(ctx, 30, "Include 3x1min @ IRONMAN power."));
      add("WED", "AM", S.easyRun(ctx, 3));
      add("WED", "PM", S.bikeIntervals(ctx, "openers", 40));
      add("THU", "MID", S.shakeout(ctx, 2, "Travel day to Jacksonville. Carry race kit and nutrition in your own bag."));
      add("FRI", "AM", S.openWater(ctx, 1000, { title: "Course-Familiarization Swim", note: "easy, practice sighting and the exit" }));
      add("FRI", "PM", S.bikeSpin(ctx, 20, "Quick bike check: gears, brakes, tires; then rack-ready. Hydrate: 500-700 mg sodium/hr rule starts on the bike Sunday."));
      add("SAT", "AM", S.shakeout(ctx, 1.5, "10-12 min jog. Check bike in, final gear check, early dinner, bed by 8:30."));
      add(
        "SUN",
        "AM",
        S.raceDay(
          "IRONMAN JACKSONVILLE",
          "2.4 mi swim / 112 mi bike / 26.2 mi run, Sun May 16. Realistic plan A: ~10:45 (swim 1:13, T1 0:05, bike 5:35 at ~20.0 mph, T2 0:04, run 3:48). Stretch 10:30 needs a ~5:25 bike (20.7 mph) AND a ~3:43 marathon: only if the Mar/Apr tests show FTP ≥ 215 W. Bike: 70-76% FTP effort (HR 140-150), 500-700 mg sodium/hr, 80-90 g carbs/hr, 24-32 oz fluid/hr in the heat. Run: first 6 mi @ IRONMAN run effort, walk aid stations, 300-500 mg sodium/hr.",
          { estHours: 10.75, race: { swimYd: 4224, bikeMi: 112, runMi: 26.2 }, goals: cfg.RACES[2].goals, recommended: cfg.RACES[2].recommended }
        )
      );
      break;
    }
    case "w23":
      add("MON", "PM", S.recoveryDay("Post-IRONMAN Walk + Mobility", "Walk, hydrate, eat. Nothing structured."));
      add("TUE", "AM", S.swimSession(ctx, "recovery", 1500));
      add("WED", "PM", S.bikeSpin(ctx, 30));
      add("FRI", "AM", S.swimSession(ctx, "recovery", 1500));
      add("FRI", "PM", S.easyRun(ctx, 3, { note: "Only if walking feels normal." }));
      add("SAT", "AM", S.bikeSpin(ctx, 45, "Outdoors, flat, easy."));
      add("SUN", "AM", S.easyRun(ctx, 3));
      break;
    case "w47":
      add("MON", "AM", S.swimSession(ctx, "aerobic", 2000));
      add("MON", "PM", S.easyRun(ctx, 4, { strides: 4 }));
      add("TUE", "AM", S.easyRun(ctx, 4, { note: "Add 3x1min @ IRONMAN run effort in the middle." }));
      add("TUE", "PM", S.bikeSpin(ctx, 30, "Include 3x1min @ IRONMAN power."));
      add("WED", "AM", S.shakeout(ctx, 2, "Travel day to Panama City Beach."));
      add("THU", "AM", S.openWater(ctx, 1000, { title: "Course-Familiarization Swim", note: "easy, practice sighting and the exit" }));
      add("THU", "PM", S.bikeSpin(ctx, 20, "Quick bike check, then rack-ready."));
      add("FRI", "AM", S.shakeout(ctx, 1.5, "10-12 min jog. Check bike in, final gear check, early dinner."));
      add(
        "SAT",
        "AM",
        S.raceDay("IRONMAN FLORIDA", "2.4 mi swim / 112 mi bike / 26.2 mi run, Sat Nov 6. Goal to be set after Jacksonville. Same fueling rules: 500-700 mg sodium/hr on the bike, 80-90 g carbs/hr.", {
          estHours: 11,
          race: { swimYd: 4224, bikeMi: 112, runMi: 26.2 },
          goals: cfg.RACES[3].goals,
        })
      );
      add("SUN", "PM", S.recoveryDay("Post-Race Walk + Mobility", "Walk, hydrate, eat."));
      break;
    default:
      throw new Error(`Unknown custom week ${w.custom}`);
  }
  return out;
}

// SIE exam: ease the exam week and clear the exam day. Dormant until config.SIE_EXAM_DATE is set.
function applySie(items, weekStart, sieDate) {
  if (!sieDate) return items;
  const sieDay = Math.round((sieDate - weekStart) / DAY_MS);
  if (sieDay < -1 || sieDay > 6) return items;
  const examDay = DAYS[sieDay] || null;
  return items
    .filter((i) => !(i.s.discipline === "LIFT" && i.s.details?.tier))
    .filter((i) => !(examDay && i.day === examDay))
    .concat(examDay ? [{ day: examDay, slot: "AM", s: S.recoveryDay("SIE EXAM DAY: no training", "Sleep, eat well, walk if you want. Nothing else today.", 20) }] : [])
    .map((i) => (i.s.title.includes("Threshold") || i.s.title.includes("Cruise") || i.s.title.includes("Tempo") ? { ...i, s: { ...i.s, description: `${i.s.description} (SIE exam week: drop to easy effort.)` } } : i));
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

function placeAndOrder(items, weekStart, hot) {
  // Group by day, order slots AM < MID < PM, then lay sessions out sequentially with a 15 min buffer.
  const slotRank = { AM: 0, MID: 1, PM: 2 };
  const sessions = [];
  for (const day of DAYS) {
    const dayItems = items.filter((i) => i.day === day).sort((a, b) => slotRank[a.slot] - slotRank[b.slot]);
    let prevEnd = null;
    for (const it of dayItems) {
      const dur = it.s.durationMin || 30;
      const start = Math.max(slotStart(day, it.slot, hot), prevEnd == null ? 0 : prevEnd + 15);
      prevEnd = start + dur;
      sessions.push({ day, slot: it.slot, startMin: start, endMin: prevEnd, ...it.s });
    }
  }
  return sessions.map((s, i) => ({ ...s, order: i }));
}

function buildWeek(w, planStart) {
  const start = new Date(planStart.getTime() + (w.n - 1) * 7 * DAY_MS);
  const ctx = ctxFor(w.n, start);
  const hot = ctx.season === "hot";
  let items = w.custom ? customWeek(ctx, w) : standardWeek(ctx, w);
  items = applySie(items, start, cfg.SIE_EXAM_DATE);
  const placed = placeAndOrder(items, start, hot);

  const sessions = placed.map((s) => {
    const dayIdx = DAYS.indexOf(s.day);
    const date = new Date(start.getTime() + dayIdx * DAY_MS);
    const details = {
      ...(s.details || {}),
      window: { start: hhmm(s.startMin), end: hhmm(s.endMin) },
    };
    return {
      weekNumber: w.n,
      date,
      dayOfWeek: DOW[s.day],
      discipline: s.discipline,
      order: s.order,
      title: s.title,
      description: s.description,
      details: JSON.stringify(details, (k, v) => (v === undefined ? undefined : v)),
      durationMin: s.durationMin ?? null,
      distanceMi: s.distanceMi ?? null,
      _day: s.day,
      _slot: s.slot,
      _startMin: s.startMin,
      _endMin: s.endMin,
      _details: details,
    };
  });

  // Weekly aggregates (computed from the sessions so the table can never drift from the days).
  let runMi = 0;
  let bikeMi = 0;
  let bikeHrs = 0;
  let swimYd = 0;
  let hours = 0;
  let strength = 0;
  let longRun = 0;
  let longRide = 0;
  for (const s of sessions) {
    const d = s._details;
    if (s.discipline === "RUN") {
      runMi += s.distanceMi || 0;
      longRun = Math.max(longRun, s.distanceMi || 0);
    }
    if (s.discipline === "BIKE") {
      const h = (s.durationMin || 0) / 60;
      bikeHrs += h;
      const mi = s.distanceMi || h * 17;
      bikeMi += mi;
      longRide = Math.max(longRide, s.distanceMi || 0);
    }
    if (s.discipline === "SWIM") swimYd += d.totalYards || 0;
    if (s.discipline === "LIFT" && d.tier) strength += 1;
    if (s.discipline === "RACE") {
      const r = d.race || {};
      runMi += r.runMi || 0;
      bikeMi += r.bikeMi || 0;
      swimYd += r.swimYd || 0;
      hours += d.estHours || 0;
      if (r.bikeMi) bikeHrs += 5.7;
    }
    hours += (s.durationMin || 0) / 60;
  }
  const phase = PHASES.find((p) => w.n >= p.startWeek && w.n <= p.endWeek);
  return {
    week: {
      weekNumber: w.n,
      startDate: start,
      endDate: new Date(start.getTime() + 6 * DAY_MS),
      phaseOrder: phase.order,
      kind: w.kind,
      runMileage: Math.round(runMi * 10) / 10,
      bikeMileage: Math.round(bikeMi),
      bikeHours: Math.round(bikeHrs * 10) / 10,
      swimYards: Math.round(swimYd / 50) * 50,
      longRunMi: Math.round(longRun * 10) / 10,
      longRideMi: Math.round(longRide),
      strengthCount: strength,
      totalHours: Math.round(hours * 10) / 10,
      focus: (w.provisional ? "[PROVISIONAL] " : "") + w.note,
      provisional: !!w.provisional,
    },
    sessions,
  };
}

function benchmarks(sessions) {
  const label = { RUN_THRESHOLD: "Run threshold (30-min TT)", FTP: "Bike FTP (20-min test)", SWIM_CSS: "Swim CSS (400 + 200 TT)" };
  return sessions
    .filter((s) => s._details.test)
    .map((s) => {
      const t = s._details.test === "SWIM_CSS" ? "SWIM_CSS" : s._details.test === "RUN_THRESHOLD" ? "RUN_THRESHOLD" : "FTP";
      return { type: t, label: label[t], date: s.date, weekNumber: s.weekNumber, title: s.title };
    })
    .sort((a, b) => a.date - b.date);
}

function scheduleProfiles() {
  const day = (d) => new Date(d.getTime() + 86400000 - 1000); // end of that UTC day
  const { utc, SEMESTER, SPRING_BLOCKS } = cfg;
  return [
    { name: "Winter Break", active: false, startDate: utc(2026, 12, 14), endDate: day(utc(2027, 1, 18)), blocks: [] },
    { name: "Spring 2027", active: false, startDate: SEMESTER.classesStart, endDate: day(utc(2027, 3, 6)), blocks: SPRING_BLOCKS },
    { name: "Spring Break (Kansas City)", active: false, startDate: SEMESTER.springBreakStart, endDate: day(SEMESTER.springBreakEnd), blocks: [] },
    { name: "Spring 2027 (2nd half)", active: false, startDate: utc(2027, 3, 15), endDate: day(SEMESTER.finalsEnd), blocks: SPRING_BLOCKS },
    { name: "Summer 2027", active: false, startDate: utc(2027, 5, 8), endDate: day(utc(2027, 8, 22)), blocks: [] },
  ];
}

function buildPlan() {
  const built = WEEKS.map((w) => buildWeek(w, cfg.PLAN.start));
  const sessions = built.flatMap((b) => b.sessions);
  return {
    plan: { ...cfg.PLAN },
    phases: PHASES,
    weeks: built.map((b) => b.week),
    sessions,
    races: cfg.RACES,
    benchmarks: benchmarks(sessions),
    scheduleProfiles: scheduleProfiles(),
    weatherLocations: cfg.WEATHER_LOCATIONS,
  };
}

module.exports = { buildPlan, ctxFor, slotStart, hhmm, toMin };
