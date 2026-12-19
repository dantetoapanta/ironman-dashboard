export const DISCIPLINE_META = {
  RUN: { label: "Run", color: "text-run", dot: "bg-run", bg: "bg-run/[0.06]", border: "border-run/25", icon: "" },
  BIKE: { label: "Bike", color: "text-bike", dot: "bg-bike", bg: "bg-bike/[0.06]", border: "border-bike/25", icon: "" },
  SWIM: { label: "Swim", color: "text-swim", dot: "bg-swim", bg: "bg-swim/[0.06]", border: "border-swim/25", icon: "" },
  LIFT: { label: "Strength", color: "text-lift", dot: "bg-lift", bg: "bg-lift/[0.06]", border: "border-lift/25", icon: "" },
  RACE: { label: "Race Day", color: "text-race", dot: "bg-race", bg: "bg-race/[0.06]", border: "border-race/25", icon: "" },
};

export function disciplineMeta(discipline) {
  return DISCIPLINE_META[discipline] || DISCIPLINE_META.RUN;
}

export function parseDetails(details) {
  if (!details) return null;
  try {
    return JSON.parse(details);
  } catch {
    return null;
  }
}
