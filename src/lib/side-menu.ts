import { useSyncExternalStore } from "react";

const STORAGE_KEY = "bfl-menu";

// Kept here, not in the page, because every page has its own AppShell and would forget the choice.
let open: boolean | null = null;
const listeners = new Set<() => void>();

function read(): boolean {
  if (open === null) {
    try { open = window.localStorage.getItem(STORAGE_KEY) !== "closed"; } catch { open = true; }
  }
  return open;
}

export function setSideMenu(next: boolean) {
  open = next;
  try { window.localStorage.setItem(STORAGE_KEY, next ? "open" : "closed"); } catch { /* The choice just isn't remembered. */ }
  listeners.forEach((tell) => tell());
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => { listeners.delete(tell); };
};

/** Whether the side menu on wide screens is open. Each visitor's choice is remembered on their device. */
export const useSideMenu = () => useSyncExternalStore(subscribe, read, () => true);
