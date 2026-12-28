import { useSyncExternalStore } from "react";

const key = "beacon-auto-pictures";
const updated = "beacon-picture-preference";
let sessionValue: boolean | undefined;

function read() {
  if (sessionValue !== undefined) return sessionValue;
  try {
    return localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

function subscribe(notify: () => void) {
  window.addEventListener(updated, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(updated, notify);
    window.removeEventListener("storage", notify);
  };
}

export function useAutoPictures() {
  return useSyncExternalStore(subscribe, read, () => false);
}

export function setAutoPictures(enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(key, "true");
    else localStorage.removeItem(key);
    sessionValue = undefined;
  } catch {
    sessionValue = enabled;
    // A private window may allow the preference for this session only.
  }
  window.dispatchEvent(new Event(updated));
}
