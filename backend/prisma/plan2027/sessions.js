// Session builders. Each returns { discipline, title, description, details, durationMin, distanceMi }.
// `details` stays inside the existing Session.details JSON column, extended
// (backward compatibly) with: targets {pace,power,speed,hr}, nutrition {...}, window, strengthFocus.

const { FUEL, BASELINES } = require("./config");
const { watts, power, swimPaces } = require("./paces");

const round = (n, step = 1) => Math.round(n / step) * step;
const r5 = (n) => round(n, 5);
const half = (n) => Math.round(n * 2) / 2;
const mins = (n) => `${Math.round(n)}min`;

// Average pace assumptions used only to turn distance into duration.
const EASY_MIN_PER_MI = 8.7;
const LONG_MIN_PER_MI = 8.3;
const BIKE_MIN_PER_MI = 3.24; // ~18.5 mph outdoors
const SWIM_MIN_PER_100Y = 2.2; // includes rest

function seasonFor(date) {
  const m = date.getUTCMonth() + 1;
  if (m === 12 || m <= 2) return "cool";
  if (m === 3 || m === 4 || m === 11) return "mild";
  return "hot";
}

// ---------------------------------------------------------------------------
// Nutrition
// ---------------------------------------------------------------------------

function bikeFuel(ctx, minutes) {
  const s = ctx.season;
  if (minutes < 45) {
    return { sodiumMgPerHr: 0, carbsGPerHr: 0, fluidOzPerHr: 16, text: "Water only (1 bottle). Sodium optional for sessions under 45 min." };
  }
  const sodium = FUEL.bikeSodium[s];
  const carbs = minutes < 75 ? 30 : ctx.carbsPerHr;
  const fluid = FUEL.fluidOz[s];
  return {
    sodiumMgPerHr: sodium,
    carbsGPerHr: carbs,
    fluidOzPerHr: fluid,
    text: `${sodium} mg sodium/hr (rule: 500-700 mg/hr, sodium not extra carbs), ~${carbs} g carbs/hr, ~${fluid} oz fluid/hr. Total ≈ ${Math.round((sodium * minutes) / 60 / 25) * 25} mg sodium over the session.`,
  };
}

function runFuel(ctx, minutes) {
  if (minutes < 75) return null;
  const s = ctx.season;
  const sodium = FUEL.runSodium[s];
  const carbs = minutes >= 120 ? 60 : 45;
  const fluid = Math.round(FUEL.fluidOz[s] * 0.7);
  return {
    sodiumMgPerHr: sodium,
    carbsGPerHr: carbs,
    fluidOzPerHr: fluid,
    text: `${sodium} mg sodium/hr, ${carbs} g carbs/hr, ~${fluid} oz fluid/hr. Rehearse the exact race-day products.`,
  };
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

const hrNote = (ctx) => `HR ceiling ${BASELINES.easyHrCap} bpm. If pace and HR disagree, HR wins (heat inflates HR).`;

function easyRun(ctx, mi, opts = {}) {
  const p = ctx.paces;
  const strides = opts.strides ? ` + ${opts.strides}x20s strides @ ${p.rep} (walk back, full recovery)` : "";
  const dur = Math.round(mi * EASY_MIN_PER_MI) + (opts.strides ? 5 : 0);
  return {
    discipline: "RUN",
    title: opts.title || (opts.strides ? "Easy Run + Strides" : "Easy Run"),
    description: `${mi} mi easy @ ${p.easy}${strides}. ${hrNote(ctx)} ${opts.note || ""}`.trim(),
    details: {
      paceZone: "easy",
      targetPace: p.easy,
      targets: { pace: p.easy, hr: `≤${BASELINES.easyHrCap} bpm` },
      strides: opts.strides ? `${opts.strides}x20s @ ${p.rep}` : undefined,
    },
    durationMin: dur,
    distanceMi: mi,
  };
}

function shakeout(ctx, mi, note = "") {
  return {
    ...easyRun(ctx, mi, { title: "Shakeout Run", strides: 4, note }),
    title: "Shakeout Run",
  };
}

// Quality (Tue AM) sessions. Returns the session; distance includes warm-up/cool-down.
function qualityRun(ctx, q) {
  const p = ctx.paces;
  const wu = q.wu ?? 2;
  const cd = q.cd ?? 1.5;
  const wuTxt = `${wu} mi warm-up @ ${p.easy}`;
  const cdTxt = `${cd} mi cool-down`;
  const withTarget = (title, desc, mainMi, mainMin, pace, hr, extra = {}) => ({
    discipline: "RUN",
    title,
    description: `${wuTxt}, ${desc}, ${cdTxt}. ${q.note || ""}`.trim(),
    details: {
      paceZone: extra.zone || "tempo",
      warmupMi: wu,
      mainSet: desc,
      targetPace: pace,
      targets: { pace, hr },
      ...extra.details,
    },
    durationMin: Math.round((wu + cd) * EASY_MIN_PER_MI + mainMin),
    distanceMi: half(wu + cd + mainMi),
  });
  const T = p.threshold;
  const tMin = p.thresholdSec / 60;

  switch (q.k) {
    case "strides":
      return easyRun(ctx, q.mi || 5, { strides: 6, title: "Easy Run + Strides", note: "Reintroduce turnover, nothing hard." });
    case "fartlek": {
      const reps = q.reps || 6;
      const len = q.len || 2;
      return withTarget(`${reps}x${len}min Fartlek`, `${reps}x${len}min @ 10K effort (${p.interval}) with ${len}min easy jog between`, (reps * len) / (p.intervalSec / 60), reps * len * 2, p.interval, "hard but controlled", { zone: "interval" });
    }
    case "tt30":
      return {
        ...withTarget("Run Threshold Test (30-min TT)", `30min time trial, even effort (expect ~${T}). Record average pace AND average HR of the last 20 min`, 30 / tMin, 30, T, "avg HR of last 20 min = threshold HR", { zone: "test", details: { test: "RUN_THRESHOLD" } }),
        description: `${wuTxt} + 4x20s strides, then a 30min time trial: even effort, no fade (expect ~${T}). Log average pace and average HR of the last 20 min in Fitness Tests (threshold pace/HR); the average pace sets the next block's paces. ${cdTxt}.`,
      };
    case "tempo": {
      const m = q.min || 25;
      return withTarget(`${m}min Tempo`, `${m}min continuous @ threshold (${T})`, m / tMin, m, T, "comfortably hard, ~88-92% max");
    }
    case "cruise": {
      const reps = q.reps || 5;
      const each = q.mi || 1;
      const rest = q.rest || 60;
      return withTarget(
        `${reps}x${each}mi Cruise Intervals`,
        `${reps}x${each}mi @ threshold (${T}) with ${rest}s jog between`,
        reps * each,
        reps * each * tMin + (reps * rest) / 60,
        T,
        "comfortably hard"
      );
    }
    case "vo2": {
      const reps = q.reps || 5;
      const len = q.len || 3;
      return withTarget(`${reps}x${len}min @ 5K effort`, `${reps}x${len}min @ ${p.interval} with ${len}min jog between`, (reps * len) / (p.intervalSec / 60), reps * len * 2, p.interval, "hard", { zone: "interval" });
    }
    case "mp": {
      const reps = q.reps || 1;
      const each = q.mi || 3;
      const label = reps > 1 ? `${reps}x${each}mi` : `${each}mi`;
      return withTarget(`Marathon-Pace Run (${label} @ MP)`, `${label} @ marathon pace (${p.marathon})${reps > 1 ? " with 1mi easy between" : ""}`, reps * each + (reps - 1), (reps * each * p.marathonSec) / 60 + (reps - 1) * 8.7, p.marathon, "steady, controlled", { zone: "marathon" });
    }
    case "hmp": {
      const reps = q.reps || 3;
      const each = q.mi || 1;
      return withTarget(`${reps}x${each}mi @ Half-Marathon Pace`, `${reps}x${each}mi @ half-marathon pace (${p.half}) with 3min jog between`, reps * each, (reps * each * p.halfSec) / 60 + reps * 3, p.half, "controlled", { zone: "half" });
    }
    case "iron": {
      const m = q.min || 30;
      return withTarget(`${m}min @ IRONMAN Run Effort`, `${m}min @ IRONMAN run effort (${p.ironRun})`, m / (p.ironRunSec / 60), m, p.ironRun, "easy-steady, ≤155 bpm", { zone: "ironman" });
    }
    default:
      throw new Error(`Unknown quality kind ${q.k}`);
  }
}

function longRun(ctx, mi, spec = {}) {
  const p = ctx.paces;
  const kind = spec.k || "easy";
  const dur = Math.round(mi * LONG_MIN_PER_MI);
  const fuel = runFuel(ctx, dur);
  let main = `${mi} mi @ ${p.long} (easy long-run pace)`;
  let title = `${mi}mi Long Run`;
  let zone = "long";
  let pace = p.long;
  if (kind === "prog" || kind === "mp") {
    const n = spec.n || 3;
    main = `${mi} mi: ${mi - n} mi @ ${p.long}, final ${n} mi @ marathon pace (${p.marathon})`;
    title = `${mi}mi Long Run, last ${n} @ MP`;
    zone = "marathon";
    pace = `${p.long} → ${p.marathon}`;
  } else if (kind === "iron") {
    const n = spec.n || 4;
    main = `${mi} mi: ${mi - n} mi @ ${p.long}, final ${n} mi @ IRONMAN run effort (${p.ironRun})`;
    title = `${mi}mi Long Run, last ${n} @ IM effort`;
    zone = "ironman";
    pace = `${p.long} → ${p.ironRun}`;
  } else if (kind === "steady") {
    main = `${mi} mi steady, first half @ ${p.long}, second half a touch quicker (${p.marathon} → ${p.long} blend, never above MP)`;
    title = `${mi}mi Steady Long Run`;
  }
  return {
    discipline: "RUN",
    title,
    description: `${main}. ${hrNote(ctx)}${fuel ? ` Fuel: ${fuel.text}` : ""} ${spec.note || ""}`.trim(),
    details: {
      paceZone: zone,
      targetPace: pace,
      mainSet: main,
      distanceMi: mi,
      targets: { pace, hr: `≤${BASELINES.easyHrCap + (kind === "easy" ? 0 : 8)} bpm` },
      nutrition: fuel || undefined,
    },
    durationMin: dur,
    distanceMi: mi,
  };
}

function brickRun(ctx, mi, pace, label) {
  return {
    discipline: "RUN",
    title: `Brick Run (${mi} mi)`,
    description: `${mi} mi run straight off the bike, ${label}: first mile very easy to find your legs, then @ ${pace}. Practice T2: shoes, hat, fuel belt in under 2 min.`,
    details: { paceZone: "brick", targetPace: pace, brick: true, targets: { pace, hr: "≤155 bpm" } },
    durationMin: Math.round(mi * 8.4),
    distanceMi: mi,
  };
}

// ---------------------------------------------------------------------------
// Bike (indoor on the Kickr Core by power; outdoors by speed/HR)
// ---------------------------------------------------------------------------

function bikeSpin(ctx, min, note = "") {
  const f = bikeFuel(ctx, min);
  return {
    discipline: "BIKE",
    title: "Easy Kickr Spin",
    description: `${min}min easy spin on the Kickr, ${power(ctx.ftp, 0.5, 0.65)}, cadence 90+. Legs only, no structure. ${note}`.trim(),
    details: {
      ftpTarget: ctx.ftp,
      structure: [{ label: "Easy spin", duration: mins(min), intensity: power(ctx.ftp, 0.5, 0.65) }],
      targets: { power: watts(ctx.ftp, 0.5, 0.65), hr: "Z1-Z2" },
      nutrition: f,
    },
    durationMin: min,
  };
}

// Kickr interval sessions. `min` is the whole session length.
function bikeIntervals(ctx, k, min) {
  const F = ctx.ftp;
  const wu = 12;
  const cd = 8;
  const mk = (title, desc, structure, powerTxt, watt) => ({
    discipline: "BIKE",
    title,
    description: `${desc} Kickr in ERG mode. ${ctx.indoorNote}`,
    details: { ftpTarget: F, structure, targets: { power: watt }, nutrition: bikeFuel(ctx, min) },
    durationMin: min,
  });
  switch (k) {
    case "ftp_test":
      return {
        discipline: "BIKE",
        title: "FTP Test (20-min)",
        description: `12min progressive warm-up, 5min @ 95-100% FTP to open, 5min easy, then a 20min all-out steady effort (even pacing; use standard/resistance mode, not ERG). FTP ≈ 95% of the 20-min average power. Log it in Fitness Tests (FTP). ${ctx.indoorNote}`,
        details: {
          ftpTarget: F,
          test: "FTP",
          structure: [
            { label: "Warm-up", duration: "15min", intensity: "Z1-Z2 building" },
            { label: "Opener", duration: "5min", intensity: power(F, 0.95, 1.0) },
            { label: "Recovery", duration: "5min", intensity: "Z1" },
            { label: "FTP test", duration: "20min", intensity: "All-out, even" },
            { label: "Cool-down", duration: "10min", intensity: "Z1 easy" },
          ],
          targets: { power: "20-min avg x 0.95 = FTP" },
          nutrition: bikeFuel(ctx, min),
        },
        durationMin: 60,
      };
    case "sweetspot": {
      const reps = min >= 75 ? 3 : 2;
      const len = min >= 75 ? 12 : 10;
      return mk(
        `${reps}x${len}min Sweet Spot`,
        `${reps}x${len}min @ ${power(F, 0.88, 0.94)}, 5min easy between.`,
        [
          { label: "Warm-up", duration: `${wu}min`, intensity: "Z1-Z2 building" },
          ...Array.from({ length: reps }, (_, i) => [
            { label: `Interval ${i + 1}`, duration: `${len}min`, intensity: power(F, 0.88, 0.94) },
            ...(i < reps - 1 ? [{ label: "Recovery", duration: "5min", intensity: "Z1" }] : []),
          ]).flat(),
          { label: "Cool-down", duration: `${cd}min`, intensity: "Z1 easy" },
        ],
        "",
        watts(F, 0.88, 0.94)
      );
    }
    case "threshold":
      return mk(
        "2x20min Threshold",
        `2x20min @ ${power(F, 0.95, 1.0)}, 8min easy between.`,
        [
          { label: "Warm-up", duration: `${wu}min`, intensity: "Z1-Z2 building" },
          { label: "Interval 1", duration: "20min", intensity: power(F, 0.95, 1.0) },
          { label: "Recovery", duration: "8min", intensity: "Z1" },
          { label: "Interval 2", duration: "20min", intensity: power(F, 0.95, 1.0) },
          { label: "Cool-down", duration: `${cd}min`, intensity: "Z1 easy" },
        ],
        "",
        watts(F, 0.95, 1.0)
      );
    case "vo2":
      return mk(
        "5x4min VO2 Intervals",
        `5x4min @ ${power(F, 1.1, 1.2)}, 4min easy between. Hard but repeatable; stop a rep early if power fades >5%.`,
        [
          { label: "Warm-up", duration: `${wu}min`, intensity: "Z1-Z2 building" },
          ...Array.from({ length: 5 }, (_, i) => [
            { label: `Interval ${i + 1}`, duration: "4min", intensity: power(F, 1.1, 1.2) },
            ...(i < 4 ? [{ label: "Recovery", duration: "4min", intensity: "Z1" }] : []),
          ]).flat(),
          { label: "Cool-down", duration: `${cd}min`, intensity: "Z1 easy" },
        ],
        "",
        watts(F, 1.1, 1.2)
      );
    case "ironpower": {
      const reps = min >= 90 ? 2 : 3;
      const len = min >= 90 ? 30 : 15;
      return mk(
        `${reps}x${len}min @ IRONMAN Power`,
        `${reps}x${len}min @ ${power(F, 0.7, 0.76)} (planned IRONMAN bike power), 5min easy between. Aero position, steady cadence 85-90, practice drinking and fueling on the schedule.`,
        [
          { label: "Warm-up", duration: `${wu}min`, intensity: "Z1-Z2 building" },
          ...Array.from({ length: reps }, (_, i) => [
            { label: `Block ${i + 1}`, duration: `${len}min`, intensity: power(F, 0.7, 0.76) },
            ...(i < reps - 1 ? [{ label: "Recovery", duration: "5min", intensity: "Z1" }] : []),
          ]).flat(),
          { label: "Cool-down", duration: `${cd}min`, intensity: "Z1 easy" },
        ],
        "",
        watts(F, 0.7, 0.76)
      );
    }
    case "openers":
      return mk(
        "Bike Openers",
        `${min}min easy with 3x2min @ ${power(F, 0.78, 0.85)} and 2x20s spin-ups. Stay fresh.`,
        [
          { label: "Easy spin", duration: `${min - 12}min`, intensity: power(F, 0.5, 0.65) },
          { label: "Openers", duration: "3x2min", intensity: power(F, 0.78, 0.85) },
        ],
        "",
        watts(F, 0.78, 0.85)
      );
    default:
      throw new Error(`Unknown bike interval kind ${k}`);
  }
}

// Outdoor long ride by speed + HR (no power meter outdoors).
function longRide(ctx, mi, spec = {}) {
  const dur = Math.round(mi * BIKE_MIN_PER_MI);
  const f = bikeFuel(ctx, dur);
  const blocks = spec.blocks;
  let desc = `${mi} mi outdoors, steady aerobic: 17.5-19 mph on flat roads, HR 125-145 bpm. Stay on the aero bars for blocks, not the whole ride.`;
  const structure = [{ label: "Long ride", duration: `${mi}mi / ~${(dur / 60).toFixed(1)}h`, intensity: "Z2: 125-145 bpm" }];
  if (blocks) {
    desc += ` Inside it: ${blocks.text}.`;
    structure.push({ label: "Race-effort block", duration: blocks.dur, intensity: `${blocks.speed}, HR ${blocks.hr}` });
  }
  if (spec.overdistance) desc += ` OVER-DISTANCE ride (${mi} mi vs 112 race): the goal is time on the bike, fueling and aero comfort, not speed. Bring spare tubes/CO2, a phone, and tell someone your route.`;
  desc += ` Fuel: ${f.text}`;
  return {
    discipline: "BIKE",
    title: `${mi}mi Long Ride${spec.overdistance ? " (Over-distance)" : ""}`,
    description: `${desc} ${spec.note || ""}`.trim(),
    details: {
      ftpTarget: ctx.ftp,
      structure,
      targets: { speed: blocks ? `${blocks.speed} in blocks, 17.5-19 mph otherwise` : "17.5-19 mph", hr: "125-145 bpm" },
      nutrition: f,
      overdistance: !!spec.overdistance,
    },
    distanceMi: mi,
    durationMin: dur,
  };
}

// ---------------------------------------------------------------------------
// Swim
// ---------------------------------------------------------------------------

function swimSession(ctx, kind, yd, opts = {}) {
  const sp = ctx.swim;
  const warm = kind === "css_test" ? 500 : 400;
  const cool = yd >= 2500 ? 300 : 200;
  const main = Math.max(yd - warm - cool, 0);
  let title;
  let mainSet;
  let pace;
  let extra = {};
  switch (kind) {
    case "recovery":
      title = "Recovery Swim";
      mainSet = `${yd - 200}y easy, mix of free and backstroke, drills on every 4th 50. Zero effort.`;
      pace = sp.easy;
      break;
    case "tech":
      title = "Technique + Aerobic";
      mainSet = `${main}y: 8x50 drills/catch-up, then ${Math.max(main - 400, 200)}y aerobic by 200s @ ${sp.aerobic}`;
      pace = sp.aerobic;
      break;
    case "aerobic":
      title = "Aerobic Endurance Swim";
      mainSet = `${main}y as ${main >= 1600 ? "2-3 long swims (400-800y)" : "continuous"} @ ${sp.aerobic}, 15s rest between`;
      pace = sp.aerobic;
      break;
    case "css_test":
      title = "Swim CSS Test (400 + 200 TT)";
      mainSet = `400y time trial, 5min easy, 200y time trial. CSS = (400 time - 200 time) / 200 per yard, so per 100y: (T400 - T200) / 2. Log it in Fitness Tests (swim pace /100y).`;
      pace = "max sustainable";
      extra = { test: "SWIM_CSS" };
      break;
    case "threshold": {
      const reps200 = Math.max(Math.round(main / 200), 4);
      title = "Threshold Swim";
      mainSet = `${reps200}x200y @ CSS (${sp.cssRange}), 20s rest. Even splits are the goal.`;
      pace = sp.css;
      break;
    }
    case "endurance": {
      title = "Long Swim, Race Effort";
      mainSet = `${main}y continuous or in 2 pieces @ ${sp.raceIM} (IRONMAN effort). Sight every 8-10 strokes (lift eyes, not head).`;
      pace = sp.raceIM;
      break;
    }
    case "openers":
      title = "Swim Openers";
      mainSet = `${yd - 400}y easy with 4x50y @ race effort, 20s rest.`;
      pace = sp.raceIM;
      break;
    default:
      throw new Error(`Unknown swim kind ${kind}`);
  }
  return {
    discipline: "SWIM",
    title: opts.title || title,
    description: `${warm}y warm-up, ${mainSet} ${cool}y cool-down (≈${yd}y).`,
    details: {
      warmupYd: warm,
      mainSet,
      cooldownYd: cool,
      totalYards: yd,
      targets: { pace },
      ...extra,
    },
    durationMin: Math.round((yd / 100) * SWIM_MIN_PER_100Y),
    distanceMi: null,
  };
}

function openWater(ctx, yd, opts = {}) {
  const sp = ctx.swim;
  const cold = ctx.waterCold;
  const safety = [
    "Never swim alone: buddy on a paddleboard/kayak, or at a guarded beach.",
    "Daylight only; check wind, lightning and the Open-Meteo forecast first.",
    "Bright cap + tow float; swim parallel to shore, 15-30 m out.",
    cold ? "Water is cold: wetsuit, neoprene cap/earplugs, no more than 20-25 min total before the water temp reaches ~68°F." : "Wetsuit legal below 76.1°F; practice in it at least twice before race day.",
    "Stingray shuffle on shallow entries; know the exit point.",
  ];
  return {
    discipline: "SWIM",
    title: opts.title || "Open-Water Swim",
    description: `${yd}y in open water: 200y easy, ${yd - 400}y continuous @ ${sp.raceIM} with sighting every 8-10 strokes${opts.note ? `, ${opts.note}` : ""}, 200y easy. ${safety.join(" ")}`,
    details: {
      openWater: true,
      mainSet: `${yd - 400}y continuous @ ${sp.raceIM}, sight every 8-10 strokes`,
      totalYards: yd,
      safety,
      targets: { pace: sp.raceIM },
    },
    durationMin: Math.round((yd / 100) * 2.0) + 15, // + setup/entry
    distanceMi: null,
  };
}

// ---------------------------------------------------------------------------
// Strength
// ---------------------------------------------------------------------------

const lbs = (max, pct) => `${r5(max * pct)} lb`;

function lift(ctx, kind, tier) {
  const B = BASELINES;
  const t = {
    recover: { sets: 2, reps: "10", pct: 0.4, dur: 30 },
    taper: { sets: 2, reps: "3", pct: 0.7, dur: 35 },
    maintain: { sets: 2, reps: "5", pct: 0.7, dur: 45 },
    build: { sets: 3, reps: "5", pct: 0.75, dur: 55 },
    peak: { sets: 3, reps: "3-4", pct: 0.8, dur: 50 },
  }[tier];
  let title;
  let focus;
  let exercises;
  if (kind === "lower") {
    title = "Strength: Lower Body + Single-Leg";
    focus = "Hip/knee-dominant strength for bike power and run durability";
    exercises =
      tier === "recover"
        ? [
            { name: "Goblet squat", scheme: "2x10", load: "light" },
            { name: "Glute bridge", scheme: "2x12", load: "bodyweight" },
            { name: "Hip airplanes + ankle mobility", scheme: "5min", load: "-" },
          ]
        : [
            { name: "Back squat", scheme: `${t.sets}x${t.reps}`, load: lbs(B.squat, t.pct) },
            { name: "Romanian deadlift", scheme: "3x8", load: `${r5(B.rdl * (tier === "taper" ? 0.7 : 0.85))} lb` },
            { name: "Bulgarian split squat", scheme: `${t.sets}x8/leg`, load: "moderate DB" },
            { name: "Step-up (knee height)", scheme: "2x10/leg", load: "light DB" },
            { name: "Calf raise: straight + bent knee", scheme: "3x12-15", load: "loaded" },
            ...(tier === "build" || tier === "peak" ? [{ name: "Trap-bar / conventional deadlift", scheme: `${t.sets}x${t.reps}`, load: lbs(B.deadlift, t.pct - 0.03) }] : []),
          ];
  } else if (kind === "upper") {
    title = "Strength: Upper Body + Swim Power";
    focus = "Pulling strength, scapular control and core for the swim catch; trunk stability for the aero position";
    exercises =
      tier === "recover"
        ? [
            { name: "Band pull-aparts", scheme: "2x15", load: "light" },
            { name: "Dead bug + plank", scheme: "2x30s", load: "bodyweight" },
            { name: "Shoulder CARs / thoracic rotation", scheme: "5min", load: "-" },
          ]
        : [
            { name: "Pull-up (weighted when easy)", scheme: `${t.sets + 1}x6-8`, load: "BW to +25 lb" },
            { name: "Bench press", scheme: `${t.sets}x${t.reps}`, load: lbs(B.bench, t.pct) },
            { name: "Single-arm DB row", scheme: "3x10/arm", load: "moderate" },
            { name: "Straight-arm pulldown (lat catch)", scheme: "3x12", load: "moderate cable" },
            { name: "Face pull + external rotation", scheme: "3x15", load: "light" },
            { name: "Pallof press + plank", scheme: "3x12/side, 3x45s", load: "-" },
          ];
  } else {
    title = "Strength: Durability + Core";
    focus = "Injury resistance: single-leg hinge, hips, calves/soleus, anti-rotation core";
    exercises = [
      { name: "Single-leg RDL", scheme: "3x8/leg", load: "light-moderate DB" },
      { name: "Copenhagen plank", scheme: "3x20s/side", load: "-" },
      { name: "Banded lateral walk + clamshell", scheme: "2x15", load: "band" },
      { name: "Soleus raise (seated)", scheme: "3x15", load: "loaded" },
      { name: "Tibialis raise", scheme: "2x20", load: "bodyweight" },
      { name: "Anti-rotation press + side plank", scheme: "3x10/side", load: "-" },
    ];
  }
  return {
    discipline: "LIFT",
    title,
    description: `${focus}. ${tier === "taper" ? "Taper: short, no soreness, stop 2+ sets from failure." : tier === "recover" ? "Light movement only." : "Controlled tempo, stop 1-2 reps short of failure."}`,
    details: { exercises, strengthFocus: focus, tier },
    durationMin: kind === "durability" ? 35 : t.dur,
  };
}

function recoveryDay(title, desc, dur = 30) {
  return {
    discipline: "LIFT",
    title,
    description: desc,
    details: { strengthFocus: "Recovery / mobility", exercises: [{ name: "Walk", scheme: `${dur}min`, load: "easy" }, { name: "Hip, ankle and thoracic mobility", scheme: "10min", load: "-" }] },
    durationMin: dur + 10,
  };
}

// ---------------------------------------------------------------------------
// Race day
// ---------------------------------------------------------------------------

function raceDay(title, description, extra = {}) {
  return { discipline: "RACE", title, description, details: extra, durationMin: null, distanceMi: null };
}

module.exports = {
  seasonFor,
  bikeFuel,
  runFuel,
  easyRun,
  shakeout,
  qualityRun,
  longRun,
  brickRun,
  bikeSpin,
  bikeIntervals,
  longRide,
  swimSession,
  openWater,
  lift,
  recoveryDay,
  raceDay,
  swimPaces,
  half,
  EASY_MIN_PER_MI,
};
