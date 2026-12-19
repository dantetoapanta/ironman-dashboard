// Phase colours by `kind` (set on every phase of the 2027 plan). The archived 70.3 plan
// has no kind on old rows, so its phases fall back to colouring by name.
export const KIND_COLORS = {
  RECOVERY: "#5c7a99",
  BASE: "#b3d4f2",
  BUILD: "#ff8a7a",
  PEAK: "#ff4433",
  TAPER: "#f1f6fc",
  RACE: "#ffd7d0",
};

const NAME_FALLBACK = { Reconstruction: "RECOVERY", Base: "BASE", Build: "BUILD", Peak: "PEAK", Taper: "TAPER" };

export function phaseColor(phase) {
  const kind = (phase.kind || NAME_FALLBACK[phase.name] || "BASE").toUpperCase();
  return KIND_COLORS[kind] || KIND_COLORS.BASE;
}

// Week kinds (build/recovery/taper/race/test/peak) for the volume bars.
export const WEEK_KIND_COLORS = {
  build: "#ff8a7a",
  peak: "#ff4433",
  recovery: "#5c7a99",
  taper: "#f1f6fc",
  race: "#ffd7d0",
  test: "#b3d4f2",
};
export const weekColor = (kind) => WEEK_KIND_COLORS[kind] || "#6b7280";
