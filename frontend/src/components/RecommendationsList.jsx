import { generateRecommendations } from "../lib/recommendations";

export default function RecommendationsList({ sessions, weather }) {
  const recs = generateRecommendations(sessions.filter((s) => s.discipline !== "RACE"), weather);
  if (recs.length === 0) return null;

  return (
    <div className="card p-4">
      <h3 className="eyebrow mb-3">Today's Recommendations</h3>
      <ul className="space-y-1.5">
        {recs.map((r, i) => (
          <li key={i} className="flex items-start gap-2 text-[13px] text-gray-300">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-powder/70" />
            <span>{r.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
