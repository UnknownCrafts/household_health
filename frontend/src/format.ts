/** Display formatting. */

/** 437 -> "7h 17m", 45 -> "45m". */
export function formatMinutes(minutes: number | undefined): string {
  if (minutes === undefined) return "–";
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

/** 12345.6 -> "12,346". */
export function formatNumber(value: number | undefined): string {
  return value === undefined ? "–" : Math.round(value).toLocaleString("en-US");
}

/** "just now", "5 min ago", "3 h ago", "2 d ago". */
export function formatAge(iso: unknown, now: Date): string | undefined {
  if (typeof iso !== "string") return undefined;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return undefined;
  const minutes = Math.max(0, Math.floor((now.getTime() - then) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

/** "23:40" in the browser's locale-independent 24h form. */
export function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** Short weekday, e.g. "Mon". */
export function formatWeekday(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "short" });
}
