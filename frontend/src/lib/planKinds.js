// Phase colours by `kind` (set on every phase of the 2027 plan). The archived 70.3 plan
// has no kind on old rows, so its phases fall back to colouring by name.
export const KIND_COLORS = {
  RECOVERY: "#93c5fd",
  BASE: "#3b82f6",
  BUILD: "#ef4444",
  PEAK: "#b91c1c",
  TAPER: "#f8fafc",
  RACE: "#fbbf24",
};

const NAME_FALLBACK = { Reconstruction: "RECOVERY", Base: "BASE", Build: "BUILD", Peak: "PEAK", Taper: "TAPER" };

export function phaseColor(phase) {
  const kind = (phase.kind || NAME_FALLBACK[phase.name] || "BASE").toUpperCase();
  return KIND_COLORS[kind] || KIND_COLORS.BASE;
}

// Week kinds (build/recovery/taper/race/test/peak) for the volume bars.
export const WEEK_KIND_COLORS = {
  build: "#ef4444",
  peak: "#b91c1c",
  recovery: "#93c5fd",
  taper: "#f8fafc",
  race: "#fbbf24",
  test: "#3b82f6",
};
export const weekColor = (kind) => WEEK_KIND_COLORS[kind] || "#6b7280";
