// Placeholder blocks that hold the final layout's space while data loads (no layout jump, calmer than "Loading...").
export function Skeleton({ className = "" }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

// A card-shaped placeholder: a title bar, then lines. Height comes from `className` (e.g. "h-40").
export function CardSkeleton({ className = "h-32", lines = 2, label = "Loading" }) {
  return (
    <div className={`card p-4 ${className}`} role="status" aria-busy="true" aria-label={label}>
      <Skeleton className="h-3.5 w-28" />
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={`h-3 ${i === lines - 1 ? "w-2/3" : "w-full"}`} />
        ))}
      </div>
    </div>
  );
}

// Whole-page placeholder: heading, subtitle, then a few cards.
export function PageSkeleton({ label = "Loading" }) {
  return (
    <div className="space-y-4" role="status" aria-busy="true" aria-label={label}>
      <div className="space-y-2.5">
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-3.5 w-80 max-w-full" />
      </div>
      <CardSkeleton className="h-36" lines={3} />
      <CardSkeleton className="h-48" lines={4} />
      <CardSkeleton className="h-36" lines={3} />
    </div>
  );
}
