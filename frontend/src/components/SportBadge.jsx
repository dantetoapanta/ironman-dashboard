// Tinted tile with a line glyph, replacing emoji for activity rows. Matches the discipline colours.
const GLYPHS = {
  run: { color: "text-run", d: "M13 5l7 7-7 7M5 5l7 7-7 7" },
  bike: { color: "text-bike", d: "M6 17m-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M18 17m-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M6 17l4-9h5l3 9M10 8H8" },
  swim: { color: "text-swim", d: "M2 18c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 12c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2" },
  lift: { color: "text-lift", d: "M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" },
  other: { color: "text-gray-400", d: "M22 12h-4l-3 9L9 3l-3 9H2" },
};

// Map any Garmin/Whoop sport key onto one of the five glyphs.
export function sportKind(key) {
  const k = (key || "").toLowerCase();
  if (/run/.test(k)) return "run";
  if (/cycl|bik|ride|virtual/.test(k)) return "bike";
  if (/swim/.test(k)) return "swim";
  if (/strength|weight|lift|functional/.test(k)) return "lift";
  return "other";
}

export default function SportBadge({ sport }) {
  const g = GLYPHS[sportKind(sport)];
  return (
    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/[0.05] ring-1 ring-white/10 ${g.color}`}>
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={g.d} />
      </svg>
    </span>
  );
}
