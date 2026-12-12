/**
 * Minimal cron matcher: "minute hour day-of-month month day-of-week".
 * Supports star, star-slash-n steps, single numbers, and comma lists. No ranges in the MVP
 * (documented); values are validated by Zod before they reach here.
 */
export function cronFieldMatches(field: string, value: number): boolean {
  return field.split(",").some((part) => {
    if (part === "*") return true;
    if (part.startsWith("*/")) {
      const n = Number(part.slice(2));
      return Number.isInteger(n) && n > 0 && value % n === 0;
    }
    return Number(part) === value;
  });
}

export function cronMatches(cron: string, date: Date): boolean {
  const fields = cron.trim().split(/\s+/);
  if (fields.length !== 5) return false;
  const [min, hour, dom, month, dow] = fields;
  return (
    cronFieldMatches(min, date.getUTCMinutes()) &&
    cronFieldMatches(hour, date.getUTCHours()) &&
    cronFieldMatches(dom, date.getUTCDate()) &&
    cronFieldMatches(month, date.getUTCMonth() + 1) &&
    cronFieldMatches(dow, date.getUTCDay())
  );
}

const WEEKDAY_NUM: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Date parts of `date` in the given IANA timezone. Returns null for an invalid timezone. */
export function datePartsInTimezone(
  date: Date,
  timezone: string,
): { minute: number; hour: number; day: number; month: number; weekday: number } | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hourCycle: "h23",
      minute: "numeric",
      hour: "numeric",
      day: "numeric",
      month: "numeric",
      weekday: "short",
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const weekdayName = parts.find((p) => p.type === "weekday")?.value ?? "";
    const weekday = WEEKDAY_NUM[weekdayName];
    if (weekday === undefined) return null;
    return {
      minute: get("minute"),
      hour: get("hour"),
      day: get("day"),
      month: get("month"),
      weekday,
    };
  } catch {
    return null;
  }
}

/**
 * Like cronMatches, but the cron fields are interpreted in the job's timezone
 * (an IANA name such as "Asia/Dhaka"). "UTC" (or an empty value) behaves
 * exactly like cronMatches. An invalid timezone never matches, so a bad
 * timezone can delay a job but can never run it at the wrong time.
 */
export function cronMatchesInTimezone(cron: string, date: Date, timezone?: string | null): boolean {
  if (!timezone || timezone === "UTC") return cronMatches(cron, date);
  const fields = cron.trim().split(/\s+/);
  if (fields.length !== 5) return false;
  const parts = datePartsInTimezone(date, timezone);
  if (!parts) return false;
  const [min, hour, dom, month, dow] = fields;
  return (
    cronFieldMatches(min, parts.minute) &&
    cronFieldMatches(hour, parts.hour) &&
    cronFieldMatches(dom, parts.day) &&
    cronFieldMatches(month, parts.month) &&
    cronFieldMatches(dow, parts.weekday)
  );
}

/** Next run after `from`, scanning forward minute by minute (max 366 days). */
export function nextRun(
  cron: string,
  from: Date = new Date(),
  timezone?: string | null,
): Date | null {
  const candidate = new Date(from.getTime() + 60_000);
  candidate.setUTCSeconds(0, 0);
  for (let i = 0; i < 366 * 24 * 60; i++) {
    if (cronMatchesInTimezone(cron, candidate, timezone)) return candidate;
    candidate.setTime(candidate.getTime() + 60_000);
  }
  return null;
}

/**
 * Decide which backups to keep.
 * Keeps the newest `retentionCount` and anything newer than `retentionDays`;
 * returns the list to prune (oldest first). Never prunes the newest backup.
 */
export function selectForPruning<T extends { createdAt: Date }>(
  backups: T[],
  retentionCount: number,
  retentionDays: number,
  now: Date = new Date(),
): T[] {
  const sorted = [...backups].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const cutoff = now.getTime() - retentionDays * 24 * 60 * 60 * 1000;
  const keep = new Set<T>();
  sorted.slice(0, Math.max(1, retentionCount)).forEach((b) => keep.add(b));
  sorted.forEach((b) => {
    if (b.createdAt.getTime() >= cutoff) keep.add(b);
  });
  // The newest backup is always kept, even if it is somehow outside both rules.
  if (sorted[0]) keep.add(sorted[0]);
  return sorted.filter((b) => !keep.has(b)).reverse();
}
