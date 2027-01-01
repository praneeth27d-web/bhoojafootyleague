import { useEffect, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { MaintenancePage } from "@/components/maintenance-page";
import { isClosed, isPreviewHost, staysOpen } from "@/lib/maintenance";

/** Opens by itself at noon on 1 January 2027, even on a page that is already showing the countdown. Until then, visitors see only the maintenance page; admin pages and the Lovable preview still work. */
export function MaintenanceGate({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (state) => state.location.pathname });
  // Closed until proven to be a preview, so the real pages never appear first for a visitor.
  const [preview, setPreview] = useState(false);
  // Read straight away, so the countdown never flashes up once the website is open.
  const [closed, setClosed] = useState(() => isClosed(Date.now()));
  useEffect(() => setPreview(isPreviewHost(window.location.hostname)), []);
  useEffect(() => {
    if (!closed) return;
    const check = () => setClosed(isClosed(Date.now()));
    check();
    const timer = setInterval(check, 500);
    return () => clearInterval(timer);
  }, [closed]);
  if (closed && !preview && !staysOpen(path)) return <MaintenancePage />;
  return <>{children}</>;
}
