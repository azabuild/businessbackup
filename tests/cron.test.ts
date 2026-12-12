import { describe, it, expect } from "vitest";
import { cronMatches, cronMatchesInTimezone, nextRun, selectForPruning } from "../src/lib/cron";

describe("cronMatches", () => {
  it("matches a daily 02:00 schedule", () => {
    expect(cronMatches("0 2 * * *", new Date("2026-01-01T02:00:00Z"))).toBe(true);
    expect(cronMatches("0 2 * * *", new Date("2026-01-01T03:00:00Z"))).toBe(false);
  });
  it("supports */n steps", () => {
    expect(cronMatches("*/15 * * * *", new Date("2026-01-01T00:30:00Z"))).toBe(true);
    expect(cronMatches("*/15 * * * *", new Date("2026-01-01T00:31:00Z"))).toBe(false);
  });
  it("rejects a schedule with the wrong number of fields", () => {
    expect(cronMatches("0 2 * *", new Date())).toBe(false);
  });
});

describe("cronMatchesInTimezone", () => {
  it("interprets the schedule in the job timezone, not UTC", () => {
    // 02:00 in Asia/Dhaka (UTC+6) is 20:00 UTC the previous day.
    expect(cronMatchesInTimezone("0 2 * * *", new Date("2025-12-31T20:00:00Z"), "Asia/Dhaka")).toBe(
      true,
    );
    // 02:00 UTC is 08:00 in Dhaka, so it must not match.
    expect(cronMatchesInTimezone("0 2 * * *", new Date("2026-01-01T02:00:00Z"), "Asia/Dhaka")).toBe(
      false,
    );
  });
  it("treats UTC exactly like cronMatches", () => {
    expect(cronMatchesInTimezone("0 2 * * *", new Date("2026-01-01T02:00:00Z"), "UTC")).toBe(true);
  });
  it("never matches for an invalid timezone", () => {
    expect(cronMatchesInTimezone("0 2 * * *", new Date("2026-01-01T02:00:00Z"), "Not/AZone")).toBe(
      false,
    );
  });
});

describe("nextRun", () => {
  it("finds the next 02:00 after 01:00", () => {
    const next = nextRun("0 2 * * *", new Date("2026-01-01T01:00:00Z"));
    expect(next?.toISOString()).toBe("2026-01-01T02:00:00.000Z");
  });
  it("finds the next 02:00 in the job timezone", () => {
    // From 2026-01-01T19:00Z (01:00 Dhaka on 2026-01-02), the next 02:00
    // Dhaka is 2026-01-01T20:00Z.
    const next = nextRun("0 2 * * *", new Date("2026-01-01T19:00:00Z"), "Asia/Dhaka");
    expect(next?.toISOString()).toBe("2026-01-01T20:00:00.000Z");
  });
});

describe("selectForPruning", () => {
  const mk = (daysAgo: number) => ({ createdAt: new Date(Date.now() - daysAgo * 86400000) });
  it("keeps the newest N and prunes older ones", () => {
    const backups = [mk(0), mk(1), mk(2), mk(3), mk(4)];
    // retentionDays=1, so only the last day is protected by age; the count rule keeps 2.
    const pruned = selectForPruning(backups, 2, 1);
    expect(pruned).toHaveLength(3);
  });
  it("never prunes the newest backup", () => {
    const backups = [mk(40)];
    expect(selectForPruning(backups, 1, 1)).toHaveLength(0);
  });
  it("keeps recent backups even past the count limit", () => {
    const backups = [mk(0), mk(0), mk(0)];
    expect(selectForPruning(backups, 1, 30)).toHaveLength(0);
  });
});
