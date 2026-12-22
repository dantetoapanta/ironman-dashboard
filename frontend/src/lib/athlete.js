import { useSyncExternalStore } from "react";

// The athlete's display name lives in this browser (no accounts yet), so the dashboard can greet anyone by name
// instead of a hard-coded one. Changes made in Settings update every open view immediately.
const NAME_KEY = "athlete.name";
const WELCOME_KEY = "athlete.welcomeDismissed";
const listeners = new Set();

const read = (key) => {
  try {
    return window.localStorage.getItem(key) || "";
  } catch {
    return "";
  }
};
const write = (key, value) => {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // private mode: keep working without persistence
  }
  listeners.forEach((l) => l());
};
const subscribe = (cb) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

export const useAthleteName = () => useSyncExternalStore(subscribe, () => read(NAME_KEY), () => "");
export const setAthleteName = (name) => write(NAME_KEY, name.trim().slice(0, 40));
export const useWelcomeDismissed = () => useSyncExternalStore(subscribe, () => read(WELCOME_KEY) === "1", () => true);
export const dismissWelcome = () => write(WELCOME_KEY, "1");
