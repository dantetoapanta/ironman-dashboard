import { estimateDurationMin } from "./recommendations";

const DAY_ABBR = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function timeToMinutes(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function formatMinutes(mins) {
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

// Today's fixed busy intervals (class blocks) from the active schedule
// profile, sorted and normalized to minutes-from-midnight.
export function todaysClassBlocks(scheduleProfile) {
  if (!scheduleProfile?.blocks?.length) return [];
  const todayAbbr = DAY_ABBR[new Date().getDay()];
  return scheduleProfile.blocks
    .filter((b) => b.day === todayAbbr)
    .map((b) => ({ ...b, startMin: timeToMinutes(b.start), endMin: timeToMinutes(b.end) }))
    .sort((a, b) => a.startMin - b.startMin);
}

// Greedily places today's sessions (in their existing plan order) into the
// open gaps around fixed class blocks, starting as early as DAY_START and
// leaving a buffer between sessions for transition/shower/travel time.
const DAY_START_MIN = 5 * 60; // 5:00 AM
const DAY_END_MIN = 21.5 * 60; // 9:30 PM
const BUFFER_MIN = 20;

// The 2027 plan stores its own start/end window on each session (details.window), already laid out
// around the class schedule. Those are used as-is; sessions without one (the archived 70.3 plan)
// are still placed greedily, and treat the planned windows as busy time.
function plannedWindow(session) {
  try {
    const w = session.details ? JSON.parse(session.details).window : null;
    if (w?.start && w?.end) return { startMin: timeToMinutes(w.start), endMin: timeToMinutes(w.end) };
  } catch {
    /* fall through to greedy placement */
  }
  return null;
}

export function scheduleWorkouts(sessions, classBlocks) {
  const results = [];
  const fixed = [];
  const floating = [];
  for (const session of sessions) {
    if (session.discipline === "RACE") continue;
    const w = plannedWindow(session);
    if (w) {
      fixed.push({ session, startMin: w.startMin, endMin: w.endMin, durationMin: w.endMin - w.startMin, tooLate: w.endMin > DAY_END_MIN });
    } else floating.push(session);
  }
  results.push(...fixed);
  const busy = [...classBlocks, ...fixed];

  let cursor = DAY_START_MIN;
  for (const session of floating) {
    const duration = estimateDurationMin(session);

    // Push past any class block that would overlap this session's window.
    let start = cursor;
    let conflict = busy.find((b) => start < b.endMin && start + duration > b.startMin);
    while (conflict) {
      start = conflict.endMin + BUFFER_MIN;
      conflict = busy.find((b) => start < b.endMin && start + duration > b.startMin);
    }

    results.push({
      session,
      startMin: start,
      endMin: start + duration,
      durationMin: duration,
      tooLate: start + duration > DAY_END_MIN,
    });
    cursor = start + duration + BUFFER_MIN;
  }

  return results.sort((a, b) => a.startMin - b.startMin);
}

// Merges scheduled workouts and class blocks into one chronological list for
// a single "here's your whole day" timeline.
export function buildDayTimeline(sessions, scheduleProfile) {
  const classBlocks = todaysClassBlocks(scheduleProfile);
  const scheduled = scheduleWorkouts(sessions, classBlocks);

  const items = [
    ...classBlocks.map((b) => ({ type: "class", startMin: b.startMin, endMin: b.endMin, label: b.label || "Class" })),
    ...scheduled.map((s) => ({ type: "workout", startMin: s.startMin, endMin: s.endMin, session: s.session, tooLate: s.tooLate })),
  ];
  items.sort((a, b) => a.startMin - b.startMin);
  return items;
}
