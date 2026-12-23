import { createFileRoute } from "@tanstack/react-router";
import { MaintenancePage } from "@/components/maintenance-page";

/** Lets the league admin look at the maintenance page in the preview. */
export const Route = createFileRoute("/maintenance")({
  head: () => ({ meta: [{ title: "Under maintenance — Bhooja Football League" }, { name: "robots", content: "noindex" }] }),
  component: MaintenancePage,
});
