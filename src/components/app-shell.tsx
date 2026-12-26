import { Link, useRouter } from "@tanstack/react-router";
import {
  Menu,
  Table2,
  CalendarDays,
  BarChart3,
  Trophy,
  GitCompare,
  ArrowLeftRight,
  Shield,
  ArrowLeft,
  Lock,
  Award,
  Users,
  Medal,
  Swords,
  TrendingUp,
  Calculator,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import bflLogo from "@/assets/bfl-logo.png";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteSearch } from "@/components/site-search";
import { SeasonSwitcher } from "@/components/season-switcher";
import { useSeason } from "@/components/season-context";
import { LeagueLoading } from "@/components/league-loading";
import { useLeagueReady } from "@/lib/league-data";
import { SQUAD_RULES_FROM_SEASON } from "@/lib/squad-membership";
import { setSideMenu, useSideMenu } from "@/lib/side-menu";
import { cn } from "@/lib/utils";

type NavItem = {
  to: string;
  label: string;
  icon: React.ElementType;
  soon?: boolean;
};

const nav: NavItem[] = [
  { to: "/table", label: "Home", icon: Table2 },
  { to: "/teams", label: "Teams", icon: Shield },
  { to: "/fixtures-results", label: "Fixtures & Results", icon: CalendarDays },
  { to: "/stats", label: "Player Stats", icon: BarChart3 },
  { to: "/club-stats", label: "Club Stats", icon: Trophy },
  { to: "/compare", label: "Player Comparison", icon: GitCompare },
  { to: "/compare-clubs", label: "Club Comparison", icon: Swords },
  { to: "/power-rankings", label: "Power Rankings", icon: TrendingUp },
  { to: "/what-if", label: "What If?", icon: Calculator },
  { to: "/awards", label: "Awards", icon: Award },
  { to: "/records", label: "Records", icon: Medal },
  { to: "/team-of-the-week", label: "Team of the Week", icon: Users },
  { to: "/transfers", label: "Transfers", icon: ArrowLeftRight },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { season, ready } = useSeason();
  const items = season === "1" ? nav.filter((i) => i.to === "/table" || i.to === "/teams") : nav.filter((i) => i.to !== "/team-of-the-week" || !ready || Number(season) >= SQUAD_RULES_FROM_SEASON);
  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-1">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground data-[status=active]:bg-primary/15 data-[status=active]:text-primary"
        >
          <item.icon className="size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{item.label}</span>
          {item.soon && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Soon
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

function AdminLink({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      to="/admin"
      onClick={onNavigate}
      className="flex items-center justify-center gap-2 rounded-md border border-border px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
    >
      <Lock className="size-3.5" aria-hidden="true" />
      League admin
    </Link>
  );
}

function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      to="/"
      onClick={onNavigate}
      className="flex items-center gap-3"
      aria-label="Bhooja Football League home"
    >
      <img src={bflLogo} alt="Bhooja Football League crest" className="h-10 w-auto" />
      <span className="leading-tight">
        <span className="block text-sm font-extrabold">Bhooja</span>
        <span className="block text-xs text-muted-foreground">Football League</span>
      </span>
    </Link>
  );
}

const menuButton = "shrink-0 rounded-md border border-border p-2 text-foreground transition-colors hover:bg-accent";

export function AppShell({
  title,
  subtitle,
  badge = null,
  back = false,
  needsLeague = true,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: string | null;
  back?: boolean;
  /** Set to false on pages that show no league data, such as sign in. */
  needsLeague?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const menuOpen = useSideMenu();
  const leagueReady = useLeagueReady();
  const ready = !needsLeague || leagueReady;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-surface px-4">
        <button
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="side-menu"
          onClick={() => setSideMenu(!menuOpen)}
          className={cn(menuButton, "hidden lg:block")}
        >
          <Menu className="size-4" aria-hidden="true" />
        </button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger aria-label="Open navigation" className={cn(menuButton, "lg:hidden")}>
            <Menu className="size-4" aria-hidden="true" />
          </SheetTrigger>
          <SheetContent side="left" className="h-dvh w-64 overflow-y-auto overscroll-contain bg-sidebar px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-6">
            <Brand onNavigate={() => setOpen(false)} />
            <div className="mt-8">
              <NavList onNavigate={() => setOpen(false)} />
            </div>
            <div className="mt-8 space-y-2">
              <SeasonSwitcher className="w-full" />
              <ThemeToggle className="w-full justify-center" />
              <AdminLink onNavigate={() => setOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>
        <Brand />
        <SiteSearch className="min-w-0 flex-1 xl:max-w-4xl" />
      </header>

      <aside
        id="side-menu"
        className={cn(
          "fixed bottom-0 left-0 top-16 z-10 hidden w-60 flex-col overflow-y-auto overscroll-contain border-r border-border bg-sidebar px-4 py-6 transition-[transform,visibility] duration-200 motion-reduce:transition-none lg:flex",
          !menuOpen && "invisible -translate-x-full",
        )}
      >
        <div className="mb-6 min-h-48 flex-1 overflow-y-auto overscroll-contain">
          <NavList />
        </div>
        <div className="space-y-2">
          <SeasonSwitcher className="w-full" />
          <ThemeToggle className="w-full justify-center" />
          <AdminLink />
        </div>
      </aside>

      <div className={cn("transition-[padding] duration-200 motion-reduce:transition-none", menuOpen && "lg:pl-60")}>
        <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:py-10">
          {back && <BackButton />}
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
              {ready && subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            {ready && badge && (
              <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                {badge}
              </span>
            )}
          </div>
          {ready ? children : <LeagueLoading />}
        </div>
      </div>
    </div>
  );
}

export function BackButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.history.back()}
      className={cn(
        "mb-4 inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
        className,
      )}
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Back
    </button>
  );
}

export function Card({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("card-surface overflow-hidden", className)}>
      {title && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 className="text-sm font-bold">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function StatusPill({ status }: { status: "completed" | "upcoming" }) {
  return status === "completed" ? (
    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
      Full time
    </span>
  ) : (
    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">
      Upcoming
    </span>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="card-surface flex min-h-56 items-center justify-center px-6 py-12 text-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}
