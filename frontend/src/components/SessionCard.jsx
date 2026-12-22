import { useState } from "react";
import { disciplineMeta, parseDetails } from "../lib/discipline";
import { setSessionCompletion } from "../api/client";

function StructureTable({ structure }) {
  if (!structure?.length) return null;
  return (
    <table className="w-full text-xs mt-2 border-collapse">
      <tbody>
        {structure.map((row, i) => (
          <tr key={i} className="border-t border-border/60">
            <td className="py-1 pr-2 text-gray-400 whitespace-nowrap">{row.label}</td>
            <td className="py-1 pr-2 text-gray-300 whitespace-nowrap">{row.duration}</td>
            <td className="py-1 text-gray-300">{row.intensity}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ExerciseTable({ exercises }) {
  if (!exercises?.length) return null;
  return (
    <table className="w-full text-xs mt-2 border-collapse">
      <tbody>
        {exercises.map((ex, i) => (
          <tr key={i} className="border-t border-border/60">
            <td className="py-1 pr-2 text-gray-300">{ex.name}</td>
            <td className="py-1 pr-2 text-gray-400 whitespace-nowrap">{ex.scheme}</td>
            <td className="py-1 text-gray-400 whitespace-nowrap">{ex.load}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SwimSetDetail({ details }) {
  return (
    <div className="text-xs mt-2 space-y-1 text-gray-300">
      {details.warmupYd && <div><span className="text-gray-500">Warm-up:</span> {details.warmupYd}y</div>}
      {details.mainSet && <div><span className="text-gray-500">Main set:</span> {details.mainSet}</div>}
      {details.cooldownYd && <div><span className="text-gray-500">Cool-down:</span> {details.cooldownYd}y</div>}
      {details.totalYards && <div className="text-gray-500">Total: ~{details.totalYards}y</div>}
    </div>
  );
}

function DetailBody({ discipline, details }) {
  if (!details) return null;
  if (discipline === "BIKE" && details.structure) return <StructureTable structure={details.structure} />;
  if (discipline === "LIFT" && details.exercises) return <ExerciseTable exercises={details.exercises} />;
  if (discipline === "SWIM" && (details.mainSet || details.warmupYd)) return <SwimSetDetail details={details} />;
  if (discipline === "RUN" && details.targetPace) {
    return (
      <div className="text-xs mt-2 text-gray-300">
        {details.warmupMi && <div><span className="text-gray-500">Warm-up:</span> {details.warmupMi}mi</div>}
        {details.mainSet && <div><span className="text-gray-500">Main set:</span> {details.mainSet}</div>}
        {details.strides && <div><span className="text-gray-500">Strides:</span> {details.strides}</div>}
        <div className="text-gray-500">Target pace: {details.targetPace}</div>
      </div>
    );
  }
  return null;
}

const fmtClock = (hhmm) => {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}${h < 12 ? "a" : "p"}`;
};

// Extras added by the 2027 plan: time window, numeric targets, fuel, strength focus, open-water safety.
// Older sessions simply don't have these fields, so nothing renders for them.
function PlanExtras({ details }) {
  if (!details) return null;
  const { targets, nutrition, strengthFocus, safety, overdistance, test } = details;
  const chips = [
    ["Pace", targets?.pace],
    ["Power", targets?.power],
    ["Speed", targets?.speed],
    ["HR", targets?.hr],
  ].filter(([, v]) => v);
  if (!chips.length && !nutrition && !strengthFocus && !safety?.length && !overdistance && !test) return null;
  return (
    <div className="mt-2 space-y-1.5 text-xs">
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {chips.map(([k, v]) => (
            <span key={k} className="rounded-full bg-white/[0.05] border border-white/10 px-2.5 py-0.5 text-gray-200">
              <span className="text-gray-500">{k}</span> {v}
            </span>
          ))}
        </div>
      )}
      {strengthFocus && <div className="text-gray-300"><span className="text-gray-500">Focus:</span> {strengthFocus}</div>}
      {nutrition?.sodiumMgPerHr > 0 && (
        <div className="rounded-lg border border-powder/25 bg-powder/[0.07] px-2.5 py-1.5 text-gray-200">
          <span className="font-semibold text-usa-blue">Fuel</span> {nutrition.sodiumMgPerHr} mg sodium/hr
          {nutrition.carbsGPerHr ? ` · ${nutrition.carbsGPerHr} g carbs/hr` : ""}
          {nutrition.fluidOzPerHr ? ` · ~${nutrition.fluidOzPerHr} oz fluid/hr` : ""}
        </div>
      )}
      {test && <div className="text-usa-red font-semibold">Benchmark test: log the result on the Fitness page.</div>}
      {safety?.length > 0 && (
        <ul className="list-disc pl-4 text-gray-400 space-y-0.5">
          {safety.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      )}
    </div>
  );
}

export default function SessionCard({ session, onChange, compact = false, readOnly = false }) {
  const meta = disciplineMeta(session.discipline);
  const details = parseDetails(session.details);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const completed = !!session.completion?.completed;
  const isRace = session.discipline === "RACE" || readOnly;

  async function toggle() {
    if (isRace || busy) return;
    const previous = session.completion ?? null;
    setBusy(true);
    setFailed(false);
    // Optimistic: flip immediately, then reconcile with the server's answer (or roll back if the save fails).
    onChange?.(session.id, { ...(previous || {}), completed: !completed });
    try {
      const updated = await setSessionCompletion(session.id, !completed);
      onChange?.(session.id, updated);
    } catch {
      onChange?.(session.id, previous);
      setFailed(true);
      setTimeout(() => setFailed(false), 4000);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`card card-hover overflow-hidden border ${meta.border} ${meta.bg} p-4 pl-5 ${completed ? "opacity-55" : ""}`}
    >
      <span className={`absolute inset-y-0 left-0 w-1.5 ${meta.dot}`} aria-hidden="true" />
      <div className="flex items-start gap-3">
        {!isRace && (
          <button
            onClick={toggle}
            disabled={busy}
            aria-label={completed ? "Mark incomplete" : "Mark complete"}
            className={`tap mt-0.5 h-5 w-5 shrink-0 rounded-full border flex items-center justify-center text-xs font-bold transition-[transform,background-color,border-color,box-shadow] duration-150 hover:scale-110 ${
              completed ? "bg-usa-red border-usa-red text-white shadow-glow-red" : "border-gray-500 text-transparent hover:border-usa-red"
            }`}
          >
            ✓
          </button>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`eyebrow !text-[11px] ${meta.color}`}>{meta.label}</span>
            {details?.window && (
              <span className="text-xs text-gray-400">
                {fmtClock(details.window.start)}-{fmtClock(details.window.end)}
              </span>
            )}
            {(session.durationMin || session.distanceMi) && (
              <span className="text-xs text-gray-500">
                {session.distanceMi ? `${session.distanceMi}mi` : ""}
                {session.distanceMi && session.durationMin ? " · " : ""}
                {session.durationMin ? `${session.durationMin}min` : ""}
              </span>
            )}
          </div>
          <div className={`display font-semibold text-[15px] text-white mt-0.5 ${completed ? "line-through decoration-gray-500" : ""}`}>
            {session.title}
          </div>
          {!compact && <p className="text-[13px] text-gray-400 mt-1.5 leading-relaxed">{session.description}</p>}
          {!compact && <DetailBody discipline={session.discipline} details={details} />}
          {!compact && <PlanExtras details={details} />}
          {failed && <div role="alert" className="mt-2 text-xs text-usa-red">Couldn't save that. Check your connection and try again.</div>}
        </div>
      </div>
    </div>
  );
}
