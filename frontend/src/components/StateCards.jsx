import { Link } from "react-router-dom";

const PATHS = {
  empty: "M4 7h16M4 12h10M4 17h6",
  error: "M12 8v5m0 3.5h.01M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  rest: "M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z",
};

function Glyph({ name, tone }) {
  return (
    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1 ${tone === "error" ? "bg-usa-red/10 text-usa-red ring-usa-red/30" : "bg-powder/10 text-powder ring-powder/25"}`}>
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={PATHS[name]} />
      </svg>
    </span>
  );
}

const actionCls = "tap shrink-0 rounded-lg bg-usa-red px-3 py-1.5 text-xs font-semibold text-white shadow-glow-red";

// Nothing to show yet (not broken): say what's missing and where to fix it.
export function EmptyState({ title, children, to, action, icon = "empty", className = "" }) {
  return (
    <div className={`card flex items-center gap-3 p-4 ${className}`}>
      <Glyph name={icon} />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-white">{title}</div>
        {children && <p className="mt-0.5 text-xs text-gray-400">{children}</p>}
      </div>
      {to && action && <Link to={to} className={actionCls}>{action}</Link>}
    </div>
  );
}

// Something failed: say so (instead of looking like "no data") and offer a retry.
export function ErrorState({ what = "this", onRetry, className = "" }) {
  return (
    <div role="alert" className={`card flex items-center gap-3 border-usa-red/30 p-4 ${className}`}>
      <Glyph name="error" tone="error" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-white">Couldn't load {what}</div>
        <p className="mt-0.5 text-xs text-gray-400">Check your connection. Your data is safe.</p>
      </div>
      {onRetry && <button onClick={onRetry} className={actionCls}>Retry</button>}
    </div>
  );
}
