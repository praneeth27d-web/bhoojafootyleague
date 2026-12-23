/** Turn this off and publish to reopen the website. */
export const MAINTENANCE_ON = true;

/** 1 January 2027, 12:00 PM India time. */
export const REOPENS_AT = Date.parse("2027-01-01T12:00:00+05:30");

/** Pages the league admins still need while the website is closed. */
const ALWAYS_OPEN = ["/admin", "/auth", "/reset-password"];

export const staysOpen = (path: string) => ALWAYS_OPEN.some((open) => path === open || path.startsWith(`${open}/`));

/** Lovable's own preview addresses, where the finished site can still be checked. Anything else counts as public. */
export const isPreviewHost = (host: string) =>
  /^(id-)?preview--/.test(host) || host.endsWith(".lovableproject.com") || host === "localhost";

/** Days, hours, minutes and seconds left; null once the time has passed. */
export function timeLeft(now: number, until: number = REOPENS_AT) {
  const seconds = Math.ceil((until - now) / 1000);
  if (seconds <= 0) return null;
  return { days: Math.floor(seconds / 86400), hours: Math.floor(seconds / 3600) % 24, minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 };
}
