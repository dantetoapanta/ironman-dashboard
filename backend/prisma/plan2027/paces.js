// Pace / power / swim-pace math. Run paces use Daniels-Gilbert VDOT equations,
// so a new benchmark result moves every target consistently.

function vo2AtVelocity(v) {
  return -4.6 + 0.182258 * v + 0.000104 * v * v; // v in m/min
}

function percentMax(tMin) {
  return 0.8 + 0.1894393 * Math.exp(-0.012778 * tMin) + 0.2989558 * Math.exp(-0.1932605 * tMin);
}

function vdotFromRace(distM, tMin) {
  return vo2AtVelocity(distM / tMin) / percentMax(tMin);
}

function raceTimeMin(distM, vdot) {
  let lo = 5;
  let hi = 700;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (vdotFromRace(distM, mid) > vdot) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function velocityAtVo2(vo2) {
  const a = 0.000104;
  const b = 0.182258;
  const c = -4.6 - vo2;
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a); // m/min
}

const MI = 1609.344;
const secPerMile = (vMetersPerMin) => (MI / vMetersPerMin) * 60;

function fmtPace(sec) {
  let m = Math.floor(sec / 60);
  let s = Math.round(sec - m * 60);
  if (s === 60) {
    m += 1;
    s = 0;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function fmtRange(loSec, hiSec) {
  return `${fmtPace(loSec)}-${fmtPace(hiSec)}/mi`;
}

// All run targets for a given VDOT. Pace strings are per mile.
function runPaces(vdot) {
  const at = (frac) => secPerMile(velocityAtVo2(frac * vdot));
  const marathonSec = (raceTimeMin(42195, vdot) * 60) / (42195 / MI);
  const halfSec = (raceTimeMin(21097.5, vdot) * 60) / (21097.5 / MI);
  const tSec = at(0.88);
  const iSec = at(0.975);
  const rSec = at(1.05);
  // Easy is deliberately slow: the athlete's easy runs averaged 150-160+ bpm (76-83% of max),
  // so easy is defined by an HR ceiling first and this pace band second.
  const easyLo = at(0.66);
  const easyHi = at(0.6);
  const longLo = at(0.7);
  const longHi = at(0.64);
  return {
    vdot,
    easy: fmtRange(easyLo, easyHi),
    long: fmtRange(longLo, longHi),
    marathon: fmtPace(marathonSec) + "/mi",
    marathonSec,
    half: fmtPace(halfSec) + "/mi",
    halfSec,
    threshold: fmtPace(tSec) + "/mi",
    thresholdSec: tSec,
    interval: fmtPace(iSec) + "/mi",
    intervalSec: iSec,
    rep: fmtPace(rSec) + "/mi",
    stride: fmtPace(rSec) + "/mi",
    thresholdPerKm: fmtPace(tSec / 1.609344) + "/km",
    intervalPerKm: fmtPace(iSec / 1.609344) + "/km",
    // Off the bike, IRONMAN run effort is roughly marathon pace + 75-95 s/mi.
    ironRun: fmtRange(marathonSec + 75, marathonSec + 95),
    ironRunSec: marathonSec + 85,
    marathonFinish: raceFinish(42195, vdot),
    halfFinish: raceFinish(21097.5, vdot),
  };
}

function raceFinish(distM, vdot) {
  const t = raceTimeMin(distM, vdot) * 60;
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = Math.round(t % 60);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// Bike power targets as watt ranges at a given FTP.
function watts(ftp, loPct, hiPct) {
  return `${Math.round(ftp * loPct)}-${Math.round(ftp * hiPct)}W`;
}

function pct(loPct, hiPct) {
  return `${Math.round(loPct * 100)}-${Math.round(hiPct * 100)}% FTP`;
}

// "88-94% FTP (167-179W @ FTP 190)": % is the real prescription, watts are the
// current translation, so a new FTP test only changes the second half.
function power(ftp, loPct, hiPct) {
  return `${pct(loPct, hiPct)} (${watts(ftp, loPct, hiPct)} @ FTP ${ftp})`;
}

// Swim paces per 100y from a critical swim speed (CSS) in sec/100y.
function swimPaces(css) {
  const f = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
  return {
    css: `${f(css)}/100y`,
    cssRange: `${f(css - 1)}-${f(css + 1)}/100y`,
    easy: `${f(css + 10)}-${f(css + 15)}/100y`,
    aerobic: `${f(css + 5)}-${f(css + 8)}/100y`,
    race703: `${f(css + 2)}/100y`,
    raceIM: `${f(css + 4)}-${f(css + 6)}/100y`,
    fast: `${f(css - 6)}-${f(css - 3)}/100y`,
  };
}

module.exports = {
  vdotFromRace,
  raceTimeMin,
  runPaces,
  fmtPace,
  watts,
  pct,
  power,
  swimPaces,
};
