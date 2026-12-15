// Phase + week specification for the 47-week plan (Mon Dec 14 2026 -> Sun Nov 7 2027).
//
// One row per week. build.js turns each row into dated sessions using the
// builders in sessions.js, so changing a number here changes the whole week.
//
// Week row fields
//   kind   build | recovery | taper | race | test (drives colours + the taper view)
//   run    total miles, long-run miles, long-run kind, quality session (Tue AM), Thu shakeout miles
//   swim   [Mon kind, yd], [Fri kind, yd], optional open water {day, yd}
//   bike   Tue easy spin minutes, Wed PM session, Sat long ride (miles, blocks, over-distance), brick run
//   lift   strength tier for Mon (lower) / Thu (durability) / Fri (upper); omit a day to skip it
//   custom (race/recovery weeks) a function that returns the whole week by hand

const PHASES = [
  { order: 1, name: "Recovery & Re-Base", kind: "RECOVERY", startWeek: 1, endWeek: 2, description: "Absorb the 70.3, then rebuild easy aerobic running on an HR ceiling. Strides return in week 2. No intensity beyond strides." },
  { order: 2, name: "Marathon Build", kind: "BUILD", startWeek: 3, endWeek: 6, description: "Short, focused run build for Clearwater: threshold work on Tuesdays, marathon-pace finishes on Sundays, peak 52 mi / 20-mi long run in week 5. Swim and bike hold at maintenance. Benchmark week 3 (run, swim, FTP)." },
  { order: 3, name: "Marathon Taper & Race", kind: "RACE", startWeek: 7, endWeek: 7, description: "One-week taper and the Clearwater Marathon (Sun Jan 31)." },
  { order: 4, name: "Recover & Half Marathon", kind: "RECOVERY", startWeek: 8, endWeek: 10, description: "Marathon recovery, a quick return to running, a go/no-go decision on Thu Feb 11, then Gasparilla Half (Sun Feb 21): race it or run it steady." },
  { order: 5, name: "Jacksonville Base-Build", kind: "BUILD", startWeek: 11, endWeek: 16, description: "Bike becomes the priority: long ride grows 60 → 100 mi, threshold/sweet-spot on the Kickr, run holds 46-62 mi. Spring-break week in Kansas City is a run-focused block with no UTampa pool. Open water starts in March." },
  { order: 6, name: "Jacksonville Specific", kind: "PEAK", startWeek: 17, endWeek: 19, description: "IRONMAN-specific work: 120+ mi over-distance rides (Apr 10, Apr 24), a 90-mi + run race simulation, IRONMAN-power blocks, open-water sighting practice. Run peaks at 60 mi." },
  { order: 7, name: "Jacksonville Taper & Race", kind: "TAPER", startWeek: 20, endWeek: 22, description: "Three-week taper built around finals (May 4-7): volume down ~25% / ~50% / race week, intensity touches kept short. IRONMAN Jacksonville on Sun May 16." },
  { order: 8, name: "Post-Race Reset", kind: "RECOVERY", startWeek: 23, endWeek: 24, description: "Two weeks to recover from the full distance, then easy return. PROVISIONAL from here: re-plan after Jacksonville once the goal for IRONMAN Florida is set." },
  { order: 9, name: "Florida Base", kind: "BASE", startWeek: 25, endWeek: 32, description: "Eight weeks of aerobic volume (run to 56 mi, long ride to 90 mi), strength 3x/week, a cut-back every 4th week. Benchmark tests in week 32. PROVISIONAL." },
  { order: 10, name: "Florida Build", kind: "BUILD", startWeek: 33, endWeek: 40, description: "Race-specific volume: 100-125 mi rides, 18-mi long runs, brick runs, IRONMAN-power and IRONMAN-run-effort work. PROVISIONAL." },
  { order: 11, name: "Florida Peak", kind: "PEAK", startWeek: 41, endWeek: 44, description: "Final big weeks and race simulations; the last long ride is 3 weeks out (Sat Oct 16). PROVISIONAL." },
  { order: 12, name: "Florida Taper & Race", kind: "TAPER", startWeek: 45, endWeek: 47, description: "Three-week taper into IRONMAN Florida (Sat Nov 6). PROVISIONAL." },
];

// Marathon-pace / IM-effort miles inside long runs, volume etc. are in the rows.
// bike.sat.blocks: { text, dur, speed, hr }
const IM_BLOCK = (dur, mi) => ({ text: `${dur} @ IRONMAN effort (aero, steady)`, dur, speed: "19.5-20.5 mph", hr: "140-150 bpm", mi });

const STD = {
  // Wed PM sessions
  sweet: { k: "sweetspot", min: 75 },
  sweetShort: { k: "sweetspot", min: 60 },
  thr: { k: "threshold", min: 80 },
  vo2: { k: "vo2", min: 70 },
  iron: { k: "ironpower", min: 75 },
  iron90: { k: "ironpower", min: 100 },
  ftp: { k: "ftp_test", min: 60 },
  spin: { k: "spin", min: 45 },
};

// ----- W1..W22: hand-set rows (Dec 14 2026 -> May 16 2027) -----
const WEEKS = [
  { n: 1, ph: 1, kind: "recovery", note: "Recover from the 70.3. Walk/mobility the first days, easy swims, no intensity. Whoop recovery <40 = take the day off.", custom: "w1" },
  { n: 2, ph: 1, kind: "build", note: "Re-base: easy runs on the HR ceiling, first strides. Holiday week: sessions are flexible, keep the Sunday run.", run: { total: 28, long: 9, q: { k: "strides", mi: 5 }, thu: 3 }, swim: { mon: ["aerobic", 2000], fri: ["tech", 2000] }, bike: { tue: 45, wed: { k: "spin", min: 60 }, sat: { mi: 35 } }, lift: { mon: "maintain", fri: "maintain" } },
  { n: 3, ph: 2, kind: "test", note: "Benchmark week: run 30-min TT (Tue Dec 29), swim CSS (Mon Dec 28), FTP (Wed Dec 30). Results re-anchor every pace and power in the plan.", run: { total: 36, long: 13, q: { k: "tt30" }, thu: 3 }, swim: { mon: ["css_test", 2400], fri: ["aerobic", 2500] }, bike: { tue: 45, wed: STD.ftp, sat: { mi: 45 } }, lift: { mon: "maintain", fri: "maintain" } },
  { n: 4, ph: 2, kind: "build", note: "Marathon build: 5x1mi threshold Tuesday, long run with the first marathon-pace finish.", run: { total: 44, long: 16, lk: "mp", ln: 3, q: { k: "cruise", reps: 5, mi: 1 }, thu: 4 }, swim: { mon: ["aerobic", 2500], fri: ["tech", 2500] }, bike: { tue: 45, wed: STD.sweet, sat: { mi: 45 } }, lift: { mon: "maintain", fri: "maintain" } },
  { n: 5, ph: 2, kind: "build", note: "Peak marathon week: 52 mi with the 20-mile long run and 6 mi @ marathon pace. Bike and swim are maintenance; sleep and fueling are the priority.", run: { total: 52, long: 20, lk: "mp", ln: 6, q: { k: "cruise", reps: 3, mi: 1.5, rest: 90 }, thu: 4 }, swim: { mon: ["aerobic", 2500], fri: ["tech", 2500] }, bike: { tue: 45, wed: STD.sweetShort, sat: { mi: 30 } }, lift: { mon: "maintain", fri: "maintain" } },
  { n: 6, ph: 2, kind: "taper", note: "Marathon taper starts (classes begin Tue Jan 19). Volume down ~25%, quality stays short and sharp.", run: { total: 40, long: 14, lk: "mp", ln: 3, q: { k: "cruise", reps: 3, mi: 1, rest: 60 }, thu: 3 }, swim: { mon: ["aerobic", 2500], fri: ["tech", 2200] }, bike: { tue: 45, wed: STD.sweetShort, sat: { mi: 30 } }, lift: { mon: "taper" } },
  { n: 7, ph: 3, kind: "race", note: "Race week: CLEARWATER MARATHON Sun Jan 31. Carb-load Fri-Sat, sodium 500-700 mg/hr plan, flat-lay everything Saturday.", custom: "w7" },
  { n: 8, ph: 4, kind: "recovery", note: "Marathon recovery. No running Mon-Wed, then 3 easy days. Walk, swim and spin only. Check Whoop HRV: it should be back to ~135+ before any quality work.", custom: "w8" },
  { n: 9, ph: 4, kind: "build", note: "Return week. Go/no-go for Gasparilla on Thu Feb 11 (10 days out): race it if HRV is within ~5% of baseline (≈130+ ms), 7-day avg recovery ≥60, and no pain; otherwise run it as a steady long run.", run: { total: 30, long: 10, lk: "steady", q: { k: "fartlek", reps: 6, len: 2 }, thu: 3 }, swim: { mon: ["aerobic", 2500], fri: ["tech", 2500] }, bike: { tue: 45, wed: STD.sweetShort, sat: { mi: 35 } }, lift: { mon: "maintain", fri: "maintain" }, gate: true },
  { n: 10, ph: 4, kind: "race", note: "Gasparilla Half week (Sun Feb 21). Race plan: 1:25 goal (VDOT ~54.5). If you decided to run it steady, the race becomes a 13.1-mi long run at 7:15-7:30/mi.", custom: "w10" },

  { n: 11, ph: 5, kind: "test", note: "Jacksonville build begins. Bike emphasis: FTP retest Wed Feb 24, long ride 60 mi Sat Feb 27.", run: { total: 46, long: 14, lk: "easy", q: { k: "tempo", min: 25 }, thu: 4 }, swim: { mon: ["aerobic", 3000], fri: ["tech", 3000] }, bike: { tue: 60, wed: STD.ftp, sat: { mi: 60 } }, lift: { mon: "build", thu: "durability", fri: "build" } },
  { n: 12, ph: 5, kind: "test", note: "Run threshold retest Tue Mar 2, swim CSS Mon Mar 1. First open water Wed Mar 3 (wetsuit; if the water is below ~64°F swim the pool instead).", run: { total: 50, long: 15, lk: "steady", q: { k: "tt30" }, thu: 4 }, swim: { mon: ["css_test", 3000], fri: ["aerobic", 3000], ow: { day: "WED", yd: 1500 } }, bike: { tue: 60, wed: null, sat: { mi: 75 } }, lift: { mon: "build", thu: "durability", fri: "build" } },
  { n: 13, ph: 5, kind: "build", note: "SPRING BREAK, Kansas City (Mar 7-14): no UTampa pool, probably no trainer. Run-focused block (62 mi, 18-mi long run). Find a YMCA/community pool before you go; gym bike for easy spin only.", run: { total: 62, long: 18, lk: "mp", ln: 4, q: { k: "tempo", min: 40 }, thu: 5 }, swim: { mon: ["aerobic", 3000], fri: ["aerobic", 3000] }, bike: { tue: 0, wed: { k: "spin", min: 60 }, sat: { mi: 40, gym: true } }, lift: { mon: "build", thu: "durability", fri: "build" }, kc: true },
  { n: 14, ph: 5, kind: "build", note: "Back on the bike: IRONMAN-power blocks Wednesday, 85-mi ride Saturday with a 20-min brick run.", run: { total: 54, long: 16, lk: "easy", q: { k: "cruise", reps: 5, mi: 1.5, rest: 75 }, thu: 4 }, swim: { mon: ["threshold", 3000], fri: ["aerobic", 3000] }, bike: { tue: 60, wed: STD.iron, sat: { mi: 85, blocks: IM_BLOCK("2x30min", 20) }, brick: { mi: 2, label: "easy" } }, lift: { mon: "build", thu: "durability", fri: "build" } },
  { n: 15, ph: 5, kind: "build", note: "First 100-mile ride (Sat Mar 27) with IRONMAN-effort blocks, then a 3-mi brick run.", run: { total: 58, long: 18, lk: "iron", ln: 4, q: { k: "cruise", reps: 2, mi: 3, rest: 120 }, thu: 5 }, swim: { mon: ["threshold", 3000], fri: ["aerobic", 3000], ow: { day: "THU", yd: 1500 } }, bike: { tue: 60, wed: STD.thr, sat: { mi: 100, blocks: IM_BLOCK("3x30min", 30) }, brick: { mi: 3, label: "IRONMAN run effort", iron: true } }, lift: { mon: "build", fri: "build" } },
  { n: 16, ph: 5, kind: "recovery", note: "Cut-back (Easter weekend). FTP retest Wed Mar 31. Fewer miles, same frequency.", run: { total: 46, long: 14, lk: "easy", q: { k: "fartlek", reps: 5, len: 2 }, thu: 4 }, swim: { mon: ["aerobic", 2500], fri: ["tech", 2500], ow: { day: "THU", yd: 1500 } }, bike: { tue: 60, wed: STD.ftp, sat: { mi: 70 } }, lift: { mon: "maintain", fri: "maintain" } },
  { n: 17, ph: 6, kind: "test", note: "Specific block starts. Run TT Tue Apr 6, swim CSS Mon Apr 5, then the first over-distance ride: 120 mi Sat Apr 10.", run: { total: 60, long: 18, lk: "iron", ln: 5, q: { k: "tt30" }, thu: 5 }, swim: { mon: ["css_test", 3000], fri: ["aerobic", 2500], ow: { day: "THU", yd: 2000 } }, bike: { tue: 45, wed: STD.iron, sat: { mi: 120, od: true, blocks: IM_BLOCK("3x30min", 30) }, brick: { mi: 2, label: "easy" } }, lift: { mon: "build", fri: "build" } },
  { n: 18, ph: 6, kind: "build", note: "Race simulation weekend: 90-mi ride with 60 min @ IRONMAN power, then 5 mi off the bike at IRONMAN run effort. Lower run volume to absorb last week.", run: { total: 56, long: 16, lk: "easy", q: { k: "tempo", min: 30 }, thu: 4 }, swim: { mon: ["threshold", 3000], fri: ["aerobic", 2500], ow: { day: "WED", yd: 2000 } }, bike: { tue: 60, wed: null, sat: { mi: 90, blocks: IM_BLOCK("60min", 20) }, brick: { mi: 5, label: "IRONMAN run effort", iron: true } }, lift: { mon: "build", fri: "build" } },
  { n: 19, ph: 6, kind: "peak", note: "Last big week: 125-mi over-distance ride Sat Apr 24 (3 weeks out). Run is trimmed so the ride gets your legs. Easy Sunday.", run: { total: 52, long: 12, lk: "easy", q: { k: "tempo", min: 20 }, thu: 4 }, swim: { mon: ["threshold", 3000], fri: ["aerobic", 2500], ow: { day: "THU", yd: 1500 } }, bike: { tue: 60, wed: STD.iron, sat: { mi: 125, od: true, blocks: IM_BLOCK("2x40min", 40) } }, lift: { mon: "build", fri: "maintain" } },
  { n: 20, ph: 7, kind: "taper", note: "Taper 1 (-25%). Open-water rehearsal in the wetsuit. One short race-effort touch each discipline. Strength drops to 1x.", run: { total: 40, long: 12, lk: "easy", q: { k: "iron", min: 20 }, thu: 3 }, swim: { mon: ["aerobic", 3000], fri: ["tech", 2500], ow: { day: "THU", yd: 1500 } }, bike: { tue: 45, wed: { k: "ironpower", min: 60 }, sat: { mi: 60, blocks: IM_BLOCK("2x15min", 15) } }, lift: { mon: "taper" } },
  { n: 21, ph: 7, kind: "taper", note: "Taper 2 (-50%), FINALS WEEK (May 4-7). Every session is short and movable; protect sleep. If an exam lands on a session, skip the session, not the sleep. Last class Mon May 3, commencement Sat May 8.", run: { total: 28, long: 10, lk: "easy", q: { k: "strides", mi: 5 }, thu: 3 }, swim: { mon: ["aerobic", 2500], fri: ["tech", 2000] }, bike: { tue: 40, wed: { k: "spin", min: 45 }, sat: { mi: 40 } }, lift: { mon: "taper" } },
  { n: 22, ph: 7, kind: "race", note: "IRONMAN JACKSONVILLE week. Travel Thu May 13, check-in Fri, race Sun May 16.", custom: "w22" },
];

// ----- W23..W47: Florida build, generated from compact rows (PROVISIONAL) -----
// [n, ph, kind, runTotal, longRun, longKind, swimMon, swimFri, owYd, tueMin, wedKind, satMi, satOD, brickMi, lift]
const FL_ROWS = [
  [23, 8, "recovery", 6, 3, "easy", 1500, 1500, 0, 30, "spin", 0, 0, 0, "recover"],
  [24, 8, "recovery", 26, 8, "easy", 2500, 2500, 0, 45, "spin", 35, 0, 0, "maintain"],
  [25, 9, "build", 38, 12, "easy", 3000, 3000, 0, 45, "sweetspot", 50, 0, 0, "build"],
  [26, 9, "build", 44, 14, "easy", 3500, 3000, 1500, 45, "sweetspot", 60, 0, 0, "build"],
  [27, 9, "build", 48, 15, "steady", 3500, 3500, 2000, 45, "threshold", 70, 0, 0, "build"],
  [28, 9, "recovery", 38, 12, "easy", 3000, 3000, 0, 45, "spin", 50, 0, 0, "maintain"],
  [29, 9, "build", 50, 16, "steady", 3500, 3000, 2000, 45, "sweetspot", 75, 0, 2, "build"],
  [30, 9, "build", 54, 16, "iron", 3500, 3000, 2500, 45, "threshold", 85, 0, 3, "build"],
  [31, 9, "build", 56, 17, "iron", 3500, 3000, 2500, 45, "ironpower", 90, 0, 3, "build"],
  [32, 9, "test", 42, 13, "easy", 3500, 3000, 1500, 45, "ftp_test", 60, 0, 0, "maintain"],
  [33, 10, "build", 56, 17, "iron", 3500, 3000, 2500, 45, "ironpower", 95, 0, 3, "build"],
  [34, 10, "build", 58, 18, "iron", 3500, 3000, 2500, 45, "threshold", 100, 0, 4, "build"],
  [35, 10, "build", 58, 18, "iron", 3500, 3000, 3000, 45, "ironpower", 110, 0, 4, "build"],
  [36, 10, "recovery", 44, 14, "easy", 3500, 3000, 1500, 45, "spin", 60, 0, 0, "maintain"],
  [37, 10, "build", 58, 18, "iron", 3500, 3000, 3000, 45, "ironpower", 115, 0, 5, "build"],
  [38, 10, "build", 60, 18, "iron", 3500, 3000, 3000, 45, "threshold", 120, 1, 4, "build"],
  [39, 10, "recovery", 46, 14, "easy", 3500, 3000, 2000, 45, "spin", 65, 0, 0, "maintain"],
  [40, 10, "build", 60, 18, "iron", 3500, 3000, 3000, 45, "ironpower", 125, 1, 5, "build"],
  [41, 11, "peak", 58, 18, "iron", 3500, 3000, 3000, 45, "ironpower", 100, 0, 6, "build"],
  [42, 11, "peak", 60, 18, "iron", 3500, 3000, 3000, 45, "ironpower", 112, 0, 8, "maintain"],
  [43, 11, "recovery", 46, 14, "easy", 3500, 3000, 2000, 45, "spin", 60, 0, 0, "maintain"],
  [44, 11, "peak", 54, 16, "iron", 3500, 3000, 3000, 45, "ironpower", 100, 0, 6, "maintain"],
  [45, 12, "taper", 44, 12, "easy", 3500, 3000, 2000, 45, "ironpower", 65, 0, 0, "taper"],
  [46, 12, "taper", 32, 10, "easy", 3000, 2500, 1500, 40, "ironpower", 45, 0, 0, "taper"],
  [47, 12, "race", 14, 0, "easy", 2000, 1500, 0, 30, "openers", 0, 0, 0, null],
];

const FL_WEEKS = FL_ROWS.map(([n, ph, kind, total, long, lk, sm, sf, ow, tue, wedKind, satMi, od, brick, lift]) => {
  const wed = wedKind === "spin" ? { k: "spin", min: 45 } : wedKind === "ftp_test" ? STD.ftp : { k: wedKind, min: wedKind === "ironpower" ? 90 : 75 };
  const note = n === 23 ? "PROVISIONAL (re-plan after Jacksonville). Recover from the full distance: no run for 5+ days, easy swim/spin only." : "PROVISIONAL (re-plan after Jacksonville once the Florida goal is set).";
  return {
    n,
    ph,
    kind,
    note,
    provisional: true,
    run: { total, long, lk, ln: lk === "iron" ? Math.min(6, Math.round(long / 3)) : 3, q: n % 4 === 0 ? { k: "tt30" } : { k: lk === "iron" ? "tempo" : "cruise", min: 30, reps: 4, mi: 1.5 }, thu: total >= 40 ? 4 : 3 },
    swim: { mon: [n === 32 ? "css_test" : "aerobic", sm], fri: ["aerobic", sf], ...(ow ? { ow: { day: "THU", yd: ow } } : {}) },
    bike: { tue, wed, sat: { mi: satMi, od: !!od, ...(satMi >= 85 ? { blocks: IM_BLOCK(satMi >= 110 ? "2x45min" : "2x30min", satMi >= 110 ? 45 : 30) } : {}) }, ...(brick ? { brick: { mi: brick, label: "IRONMAN run effort", iron: true } } : {}) },
    lift: lift === "build" ? { mon: "build", thu: "durability", fri: "build" } : lift === "maintain" ? { mon: "maintain", fri: "maintain" } : lift === "taper" ? { mon: "taper" } : lift === "recover" ? { fri: "recover" } : {},
    custom: n === 47 ? "w47" : n === 23 ? "w23" : undefined,
  };
});

// Progression assumptions (provisional; each benchmark test overrides them).
function vdotFor(n) {
  if (n <= 2) return 53;
  if (n <= 6) return 53.5;
  if (n <= 10) return 54;
  if (n <= 16) return 54.5;
  if (n <= 24) return 55;
  if (n <= 32) return 55;
  return 56;
}
function ftpFor(n) {
  if (n <= 10) return 190;
  if (n <= 15) return 198;
  if (n <= 19) return 205;
  if (n <= 24) return 208;
  if (n <= 32) return 208;
  if (n <= 40) return 215;
  return 222;
}
function cssFor(n) {
  if (n <= 16) return 100;
  if (n <= 32) return 98;
  return 97;
}
// Carbs/hr on the bike climb as the gut is trained for IRONMAN fueling.
function carbsFor(n) {
  if (n <= 10) return 60;
  if (n <= 16) return 70;
  if (n <= 24) return 80;
  return 85;
}

module.exports = { PHASES, WEEKS: [...WEEKS, ...FL_WEEKS], vdotFor, ftpFor, cssFor, carbsFor, IM_BLOCK };
