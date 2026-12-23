import { useEffect, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { MaintenancePage } from "@/components/maintenance-page";
import { isPreviewHost, MAINTENANCE_ON, staysOpen } from "@/lib/maintenance";

/** While the website is closed, visitors see only the maintenance page; admin pages and the Lovable preview still work. */
export function MaintenanceGate({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (state) => state.location.pathname });
  // Closed until proven to be a preview, so the real pages never appear first for a visitor.
  const [preview, setPreview] = useState(false);
  useEffect(() => setPreview(isPreviewHost(window.location.hostname)), []);
  if (MAINTENANCE_ON && !preview && !staysOpen(path)) return <MaintenancePage />;
  return <>{children}</>;
}
