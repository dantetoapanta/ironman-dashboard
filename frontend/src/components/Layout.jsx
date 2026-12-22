import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useOutlet } from "react-router-dom";
import { getNextRace } from "../api/client";
import { fmtUTC } from "../lib/date";
import StarIcon from "./StarIcon";
import { Skeleton } from "./Skeleton";

// Stroke icons (24px grid), drawn inline so there is no icon dependency.
const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  today: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 16l2 2 4-4",
  timeline: "M3 3v18h18M7 15l4-4 3 3 5-6",
  compare: "M18 20V10M12 20V4M6 20v-6",
  fitness: "M22 12h-4l-3 9L9 3l-3 9H2",
  race: "M5 22V4M5 4h13l-2.5 4L18 12H5",
  templates: "m12 2 10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5",
  settings: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
};

function Icon({ name, className = "h-[18px] w-[18px]" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: "home", end: true },
  { to: "/today", label: "Today", icon: "today" },
  { to: "/timeline", label: "Timeline", icon: "timeline" },
  { to: "/weekly-recap", label: "Weekly Recap", icon: "compare" },
  { to: "/fitness", label: "Fitness", icon: "fitness" },
  { to: "/race-day", label: "Race Day", icon: "race" },
  { to: "/templates", label: "Templates", icon: "templates" },
  { to: "/settings", label: "Settings", icon: "settings" },
];

function navClass({ isActive }) {
  return `flex items-center gap-2 px-3 py-1.5 rounded-full text-[13px] font-medium whitespace-nowrap transition-[color,background-color,box-shadow,transform] duration-200 ease-out active:scale-[0.97] ${
    isActive
      ? "bg-powder text-raven font-semibold shadow-glow-blue [&_svg]:text-usa-red"
      : "text-gray-300 hover:text-white hover:bg-powder/10"
  }`;
}

function mobileNavClass({ isActive }) {
  return `flex min-w-[58px] flex-1 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-[color,background-color,transform] duration-150 active:scale-[0.95] ${
    isActive ? "text-raven bg-powder font-semibold [&_svg]:text-usa-red" : "text-gray-400"
  }`;
}

// Header title follows the next upcoming race (falls back to the original text if the races API is unavailable).
function useNextRace() {
  const [state, setState] = useState({ race: null, loaded: false });
  useEffect(() => {
    getNextRace()
      .then((race) => setState({ race, loaded: true }))
      .catch(() => setState({ race: null, loaded: true }));
  }, []);
  return state;
}

function navIndex(pathname) {
  return NAV_ITEMS.findIndex((i) => (i.end ? pathname === i.to : pathname === i.to || pathname.startsWith(`${i.to}/`)));
}

// Slides the new page in from the side the tab sits on (right when moving to a later tab, left for an earlier one)
// while the old page slides out the other way. Tabs outside the nav (print view) just swap.
function PageTransition() {
  const { pathname } = useLocation();
  const outlet = useOutlet();
  const lastOutlet = useRef(outlet);
  const [state, setState] = useState({ path: pathname, prev: null, dir: 0, initial: true });

  if (pathname !== state.path) {
    const from = navIndex(state.path);
    const to = navIndex(pathname);
    const dir = from < 0 || to < 0 || from === to ? 0 : to > from ? 1 : -1;
    setState({ path: pathname, prev: dir ? lastOutlet.current : null, dir, initial: false });
  }

  useEffect(() => {
    lastOutlet.current = outlet;
  });

  useEffect(() => {
    if (state.initial) return undefined;
    window.scrollTo({ top: 0, behavior: "instant" });
    if (!state.prev) return undefined;
    const t = setTimeout(() => setState((s) => ({ ...s, prev: null })), 520);
    return () => clearTimeout(t);
  }, [state.path, state.prev, state.initial]);

  return (
    <div className="page-stage">
      {state.prev && (
        <div key={`out-${state.path}`} className="page-pane pane-exit" style={{ "--dir": state.dir }} aria-hidden="true" inert>
          {state.prev}
        </div>
      )}
      <div
        key={state.path}
        className={`page-pane ${state.initial ? "pane-first" : state.dir ? "pane-enter" : ""}`}
        style={{ "--dir": state.dir }}
      >
        {outlet}
      </div>
    </div>
  );
}

// Phone dock: keeps the active tab in view and fades whichever edge has more tabs hidden behind it.
function MobileDock() {
  const ref = useRef(null);
  const { pathname } = useLocation();
  const [edge, setEdge] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const el = ref.current;
    const active = el?.querySelector('[aria-current="page"]');
    if (el && active) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({ left: active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2, behavior: reduce ? "auto" : "smooth" });
    }
    measure();
  }, [pathname, measure]);

  const mask = `${edge.start ? "" : "dock-fade-start "}${edge.end ? "" : "dock-fade-end"}`;
  return (
    <nav
      ref={ref}
      onScroll={measure}
      className={`no-print lg:hidden fixed bottom-3 inset-x-3 z-30 flex gap-0.5 overflow-x-auto rounded-2xl border border-powder/25 bg-surface-2/85 p-1.5 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl ${mask}`}
    >
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={mobileNavClass}>
          <Icon name={item.icon} />
          <span>{item.label.replace("Weekly Recap", "Recap")}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout() {
  const { race: next, loaded } = useNextRace();
  return (
    <div className="min-h-svh flex flex-col overflow-x-clip">
      <header className="no-print sticky top-0 z-30 bg-gradient-to-r from-powder/[0.14] via-surface/80 to-usa-red/[0.22] backdrop-blur-xl">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-usa-red to-[#c4271a] ring-1 ring-white/20 shadow-glow-red">
              <StarIcon className="h-4 w-4 text-white" />
            </div>
            <div className="whitespace-nowrap leading-tight">
              {!loaded ? (
                <div className="space-y-1.5" aria-hidden="true">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="hidden h-3 w-52 sm:block" />
                </div>
              ) : next ? (
                <>
                  <div className="display text-[15px] font-semibold text-white">
                    {next.name}
                    <span className="ml-2 rounded-full bg-usa-red px-2 py-0.5 text-[11px] font-semibold text-white align-middle">
                      {next.daysUntil === 0 ? "TODAY" : `${next.daysUntil} days`}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-500 hidden sm:block">
                    {fmtUTC(next.date, { month: "short", day: "numeric", year: "numeric" })} · {next.location}
                  </div>
                </>
              ) : (
                <>
                  <div className="display text-[15px] font-semibold text-white">
                    Training <span className="text-usa-red">Dashboard</span>
                  </div>
                  <div className="text-[11px] text-gray-500 hidden sm:block">Plan, recovery and race countdown</div>
                </>
              )}
            </div>
          </div>
          <nav className="hidden lg:flex items-center gap-0.5 rounded-full border border-powder/25 bg-powder/[0.07] p-1">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                <Icon name={item.icon} className="h-4 w-4" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flag-line" />
      </header>

      <main className="page flex-1 mx-auto w-full max-w-6xl px-4 py-6 pb-28 lg:pb-12">
        <PageTransition />
      </main>

      <MobileDock />
    </div>
  );
}
