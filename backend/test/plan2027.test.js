const test = require("node:test");
const assert = require("node:assert/strict");
const { buildPlan } = require("../prisma/plan2027/build");
const cfg = require("../prisma/plan2027/config");
const { runPaces, vdotFromRace, raceTimeMin } = require("../prisma/plan2027/paces");

const plan = buildPlan();
const DAY = 86400000;
const iso = (d) => d.toISOString().slice(0, 10);
const byWeek = (n) => plan.sessions.filter((s) => s.weekNumber === n);
const week = (n) => plan.weeks.find((w) => w.weekNumber === n);
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

test("47 contiguous Mon-Sun weeks from Dec 14 2026 to Nov 7 2027", () => {
  assert.equal(plan.weeks.length, 47);
  assert.equal(iso(plan.weeks[0].startDate), "2026-12-14");
  assert.equal(iso(plan.weeks[46].endDate), "2027-11-07");
  plan.weeks.forEach((w, i) => {
    assert.equal(w.startDate.getUTCDay(), 1, `week ${w.weekNumber} starts Monday`);
    assert.equal(w.endDate.getUTCDay(), 0, `week ${w.weekNumber} ends Sunday`);
    if (i) assert.equal(w.startDate - plan.weeks[i - 1].startDate, 7 * DAY);
  });
});

test("the Ironmans are the A races; the marathon and half are preparation (B/C)", () => {
  const pr = Object.fromEntries(cfg.RACES.map((r) => [r.key.split("-")[0] === "ironman" ? r.key : r.key.split("-")[0], r.priority]));
  assert.equal(pr.clearwater, "B");
  assert.equal(pr.gasparilla, "C");
  assert.equal(pr["ironman-jacksonville-2027"], "A");
  assert.equal(pr["ironman-florida-2027"], "A");
});

test("phases cover every week exactly once and the races sit in the right phases", () => {
  const covered = new Set();
  for (const p of plan.phases) for (let n = p.startWeek; n <= p.endWeek; n++) covered.add(n);
  assert.equal(covered.size, 47);
  assert.equal(week(7).phaseOrder, 3); // marathon week
  assert.equal(plan.phases.find((p) => p.order === 12).endWeek, 47);
});

test("each of the four races has a RACE session on its exact date", () => {
  for (const r of cfg.RACES) {
    const hit = plan.sessions.find((s) => s.discipline === "RACE" && iso(s.date) === iso(r.date));
    assert.ok(hit, `${r.name} on ${iso(r.date)}`);
    assert.ok(hit.title.toUpperCase().includes(r.name.split(" ").slice(-1)[0].toUpperCase()) || hit.title.toUpperCase().includes(r.name.toUpperCase().slice(0, 8)), `${hit.title} matches ${r.name}`);
  }
  // Race dates are Sun, Sun, Sun, Sat as published.
  assert.deepEqual(cfg.RACES.map((r) => r.date.getUTCDay()), [0, 0, 0, 6]);
});

test("no session overlaps a class block (Spring 2027 grid) or another session, and all fit 05:30-21:30", () => {
  const profiles = plan.scheduleProfiles;
  const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  let checkedClassDays = 0;
  for (const s of plan.sessions) {
    if (s.discipline === "RACE") continue;
    const win = s._details.window;
    const a = toMin(win.start);
    const b = toMin(win.end);
    assert.ok(a >= 5.5 * 60 && b <= 21.5 * 60, `${iso(s.date)} ${s.title} ${win.start}-${win.end} inside the day`);
    const prof = profiles.find((p) => p.startDate <= s.date && p.endDate >= s.date);
    const blocks = (prof?.blocks || []).filter((bl) => bl.day === DAYS[s.dayOfWeek]);
    if (blocks.length) checkedClassDays++;
    for (const bl of blocks) {
      const c = toMin(bl.start);
      const d = toMin(bl.end);
      assert.ok(b <= c || a >= d, `${iso(s.date)} ${s.title} ${win.start}-${win.end} collides with ${bl.label} ${bl.start}-${bl.end}`);
    }
  }
  assert.ok(checkedClassDays > 100, "the class grid was actually exercised");
  // Sessions on the same day never overlap.
  const days = new Map();
  for (const s of plan.sessions) {
    const k = iso(s.date);
    if (!days.has(k)) days.set(k, []);
    days.get(k).push(s);
  }
  for (const [d, list] of days) {
    const sorted = [...list].sort((x, y) => x._startMin - y._startMin);
    for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i]._startMin >= sorted[i - 1]._endMin, `${d}: ${sorted[i - 1].title} overlaps ${sorted[i].title}`);
  }
});

test("class grid matches the brief (spot checks)", () => {
  const spring = plan.scheduleProfiles.find((p) => p.name === "Spring 2027");
  const has = (day, start, end) => spring.blocks.some((b) => b.day === day && b.start === start && b.end === end);
  assert.ok(has("MON", "10:00", "11:10") && has("MON", "11:30", "12:40"));
  assert.ok(has("TUE", "12:00", "13:50") && has("TUE", "14:00", "15:50"));
  assert.ok(has("THU", "08:00", "09:50") && has("THU", "12:00", "13:50") && has("THU", "14:00", "15:50"));
  assert.equal(iso(spring.startDate), "2027-01-19");
  const brk = plan.scheduleProfiles.find((p) => p.name.startsWith("Spring Break"));
  assert.equal(iso(brk.startDate), "2027-03-07");
  assert.equal(iso(brk.endDate), "2027-03-14");
});

test("weekly skeleton: Mon AM swim, Tue AM quality run + PM spin, Sat long ride, Sun long run (regular build weeks)", () => {
  for (const n of [4, 5, 12, 14, 15, 17]) {
    const s = byWeek(n);
    const on = (dow, d) => s.filter((x) => x.dayOfWeek === dow && (!d || x.discipline === d));
    assert.ok(on(1, "SWIM").length === 1 && on(1, "SWIM")[0]._startMin < 9.5 * 60, `W${n} Monday swim before 9:30`);
    assert.ok(on(2, "RUN")[0]._startMin < 11.5 * 60, `W${n} Tuesday quality run before 11:30`);
    assert.ok(on(2, "BIKE")[0]._startMin >= 16 * 60 + 15, `W${n} Tuesday spin after 4:15`);
    assert.ok(on(6, "BIKE").length >= 1, `W${n} Saturday ride`);
    assert.ok(on(0, "RUN").length === 1, `W${n} Sunday long run`);
    assert.ok(on(5, "SWIM").length === 1 && on(5, "LIFT").length === 1, `W${n} Friday swim + strength`);
  }
});

test("volume caps: run, long run, weekly hours", () => {
  const raceWeeks = new Set(plan.weeks.filter((w) => w.kind === "race").map((w) => w.weekNumber));
  for (const w of plan.weeks) {
    const raceMi = byWeek(w.weekNumber).filter((s) => s.discipline === "RACE").reduce((a, s) => a + (s._details.race?.runMi || 0), 0);
    const trainingMi = w.runMileage - raceMi;
    const cap = w.weekNumber <= 10 ? cfg.CAPS.marathonBlock.weeklyMi : cfg.CAPS.ironmanBlock.weeklyMi;
    assert.ok(trainingMi <= cap + 1, `W${w.weekNumber} run ${trainingMi} <= ${cap}`);
    const longCap = w.weekNumber <= 10 ? cfg.CAPS.marathonBlock.longRunMi : cfg.CAPS.ironmanBlock.longRunMi;
    if (!raceWeeks.has(w.weekNumber)) assert.ok(w.longRunMi <= longCap, `W${w.weekNumber} long run ${w.longRunMi} <= ${longCap}`);
    assert.ok(w.totalHours <= 24, `W${w.weekNumber} ${w.totalHours}h <= 24h`);
  }
  // The plan reaches the stated 60+ mile target for Jacksonville at least twice, and 20-mile marathon long run once.
  assert.ok(plan.weeks.filter((w) => w.weekNumber >= 11 && w.weekNumber <= 22 && w.runMileage >= 60 && !raceWeeks.has(w.weekNumber)).length >= 2);
  assert.equal(Math.max(...plan.weeks.filter((w) => w.weekNumber <= 7).map((w) => w.longRunMi)), 20);
});

test("long rides: three 100+ mi rides (two 120+) before Jacksonville, last long ride 3 weeks out", () => {
  const rides = plan.sessions.filter((s) => s.discipline === "BIKE" && s.distanceMi >= 100 && s.date < cfg.RACES[2].date);
  assert.ok(rides.length >= 3, `${rides.length} rides >= 100`);
  assert.ok(rides.filter((s) => s.distanceMi >= 120).length >= 2);
  const lastBig = Math.max(...rides.map((s) => s.date));
  assert.ok((cfg.RACES[2].date - lastBig) / DAY >= 21, "last 100+ ride at least 21 days before the race");
  rides.forEach((s) => assert.equal(s.dayOfWeek, 6, "long rides on Saturday"));
});

test("sodium rule: every bike session >=45 min prescribes 500-700 mg/hr", () => {
  let n = 0;
  for (const s of plan.sessions.filter((x) => x.discipline === "BIKE" && (x.durationMin || 0) >= 45)) {
    const f = s._details.nutrition;
    assert.ok(f, `${iso(s.date)} ${s.title} has nutrition`);
    assert.ok(f.sodiumMgPerHr >= 500 && f.sodiumMgPerHr <= 700, `${iso(s.date)} ${s.title} sodium ${f.sodiumMgPerHr}`);
    n++;
  }
  assert.ok(n > 100);
});

test("every run/bike/swim session carries a numeric target (pace, power, speed or HR)", () => {
  for (const s of plan.sessions) {
    if (!["RUN", "BIKE", "SWIM"].includes(s.discipline)) continue;
    const t = s._details.targets;
    assert.ok(t && Object.values(t).some(Boolean), `${iso(s.date)} ${s.title} has targets`);
    assert.ok(s.description && s.description.length > 20);
  }
  const lifts = plan.sessions.filter((s) => s.discipline === "LIFT");
  assert.ok(lifts.every((s) => s._details.strengthFocus));
});

test("strength: 2-3x in build weeks, 1x in taper weeks", () => {
  for (const w of plan.weeks) {
    if (w.kind === "taper") assert.ok(w.strengthCount <= 1, `W${w.weekNumber} taper strength`);
    if ((w.kind === "build" || w.kind === "test" || w.kind === "peak") && w.weekNumber >= 2 && w.weekNumber <= 44) assert.ok(w.strengthCount >= 2 && w.strengthCount <= 3, `W${w.weekNumber} build strength ${w.strengthCount}`);
  }
});

test("taper views: volume steps down into each A race", () => {
  const hrs = (n) => week(n).totalHours;
  assert.ok(week(20).runMileage < week(19).runMileage && week(21).runMileage < week(20).runMileage);
  assert.ok(week(5).runMileage > week(6).runMileage);
  assert.ok(hrs(20) < hrs(19) && hrs(21) < hrs(20) && hrs(21) <= 0.55 * hrs(19), "Jacksonville taper reaches ~half volume in finals week");
  assert.ok(week(45).runMileage < week(44).runMileage && week(46).runMileage < week(45).runMileage);
});

test("finals week (May 4-7) and the Jacksonville taper are lined up", () => {
  const w = week(21);
  assert.equal(iso(w.startDate), "2027-05-03");
  assert.ok(/FINALS/i.test(w.focus));
  assert.equal(iso(week(22).endDate), "2027-05-16");
});

test("spring break week: no long ride, no UTampa-pool dependence in the notes, KC flagged", () => {
  const w = week(13);
  assert.equal(iso(w.startDate), "2027-03-08");
  assert.ok(/Kansas City/.test(w.focus) && /pool/i.test(w.focus));
  assert.equal(w.longRideMi, 0);
});

test("Gasparilla go/no-go gate is on Thu Feb 11 and in the week text", () => {
  assert.equal(iso(cfg.RACES[1].decisionDate), "2027-02-11");
  assert.equal(cfg.RACES[1].decisionDate.getUTCDay(), 4);
  assert.ok(/Feb 11/.test(week(9).focus));
});

test("benchmark tests are scheduled with dates (run TT, swim CSS, FTP) and repeat", () => {
  const b = plan.benchmarks;
  const dates = (t) => b.filter((x) => x.type === t).map((x) => iso(x.date));
  assert.deepEqual(dates("RUN_THRESHOLD").slice(0, 3), ["2026-12-29", "2027-03-02", "2027-04-06"]);
  assert.deepEqual(dates("SWIM_CSS").slice(0, 3), ["2026-12-28", "2027-03-01", "2027-04-05"]);
  assert.deepEqual(dates("FTP").slice(0, 3), ["2026-12-30", "2027-02-24", "2027-03-31"]);
});

test("open water: never before March, daylight hours, never on a day that collides with class", () => {
  const ow = plan.sessions.filter((s) => s._details.openWater && s.title === "Open-Water Swim");
  assert.ok(ow.length >= 6);
  for (const s of ow) {
    assert.ok(s.date >= cfg.utc(2027, 3, 1), `${iso(s.date)} open water starts in spring`);
    assert.ok(toMin(s._details.window.start) >= 10 * 60 + 15 && toMin(s._details.window.end) <= 18 * 60, "daylight");
    assert.ok(s._details.safety && s._details.safety.length >= 4);
  }
});

test("SIE exam hook eases the exam week when a date is set", () => {
  const sieDate = cfg.utc(2027, 4, 14); // a Wednesday in week 19; stand-in for the real date
  const baseCount = plan.sessions.length;
  cfg.SIE_EXAM_DATE = sieDate;
  try {
    const eased = buildPlan();
    const examDay = eased.sessions.filter((s) => iso(s.date) === iso(sieDate));
    assert.equal(examDay.length, 1);
    assert.match(examDay[0].title, /SIE EXAM/);
    const wk = eased.weeks.find((w) => w.startDate <= sieDate && w.endDate >= sieDate);
    assert.equal(wk.strengthCount, 0, "no strength in the exam week");
    assert.ok(eased.sessions.length <= baseCount);
  } finally {
    cfg.SIE_EXAM_DATE = null;
  }
  assert.equal(buildPlan().sessions.length, baseCount, "dormant again once unset");
});

test("pace math: VDOT round-trips and goals map to the expected VDOT", () => {
  assert.ok(Math.abs(vdotFromRace(5000, 18 + 50 / 60) - 53.4) < 0.2);
  assert.ok(Math.abs(vdotFromRace(42195, 165) - 59.3) < 0.2); // 2:45 marathon
  assert.ok(Math.abs(vdotFromRace(21097.5, 80) - 58.4) < 0.2); // 1:20 half
  assert.ok(Math.abs(raceTimeMin(42195, 54) - 178.7) < 1);
  const p = runPaces(54);
  assert.match(p.marathon, /^6:49/);
  assert.match(p.threshold, /^6:2/);
});
