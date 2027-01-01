/** The website reopens by itself at REOPENS_AT. Turning this off and publishing opens it sooner. */
export const MAINTENANCE_ON = true;

/** 1 January 2027, 12:00 PM India time. */
export const REOPENS_AT = Date.parse("2027-01-01T12:00:00+05:30");

/** Whether visitors see the countdown page at this moment. */
export const isClosed = (now: number) => MAINTENANCE_ON && now < REOPENS_AT;

/** Pages the league admins still need while the website is closed. */
const ALWAYS_OPEN = ["/admin", "/auth", "/reset-password"];

export const staysOpen = (path: string) => ALWAYS_OPEN.some((open) => path === open || path.startsWith(`${open}/`));

const PREVIEW_ZONES = [".lovableproject.com", ".lovableproject-dev.com", ".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
/** The address forms listed in integrations/supabase/previewAuthStorage.ts, minus project--<id>, which is the published site. */
const PREVIEW_NAME = new RegExp(`^(id-preview(-[a-z0-9]+)?--${ID}|project--${ID}-dev|live--${ID}|${ID}[.-])`, "i");

/** Lovable's own preview addresses, where the finished site can still be checked. Anything else counts as public. */
export const isPreviewHost = (host: string) =>
  host === "localhost" || host === "127.0.0.1" || (PREVIEW_ZONES.some((zone) => host.endsWith(zone)) && PREVIEW_NAME.test(host));

/** Days, hours, minutes and seconds left; null once the time has passed. */
export function timeLeft(now: number, until: number = REOPENS_AT) {
  const seconds = Math.ceil((until - now) / 1000);
  if (seconds <= 0) return null;
  return { days: Math.floor(seconds / 86400), hours: Math.floor(seconds / 3600) % 24, minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 };
}
