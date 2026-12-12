import { describe, it, expect } from "vitest";
import { createJobSchema, restoreSchema } from "../src/lib/validation";

describe("createJobSchema", () => {
  const base = {
    name: "Invoices",
    type: "FILE" as const,
    sourcePath: "./data/sources/invoices",
    scheduleCron: "0 2 * * *",
    timezone: "UTC",
    retentionCount: 7,
    retentionDays: 30,
    encryptionEnabled: false,
    enabled: true,
  };
  it("accepts a valid file job", () => {
    expect(createJobSchema.safeParse(base).success).toBe(true);
  });
  it("rejects a file job without a source path", () => {
    const r = createJobSchema.safeParse({ ...base, sourcePath: undefined });
    expect(r.success).toBe(false);
  });
  it("rejects a bad cron schedule", () => {
    expect(createJobSchema.safeParse({ ...base, scheduleCron: "every day" }).success).toBe(false);
    expect(createJobSchema.safeParse({ ...base, scheduleCron: "0 2 * *" }).success).toBe(false);
  });
  it("rejects a retention count of zero", () => {
    expect(createJobSchema.safeParse({ ...base, retentionCount: 0 }).success).toBe(false);
  });
  it("requires a database type for database jobs", () => {
    expect(
      createJobSchema.safeParse({ ...base, type: "DATABASE", sourcePath: undefined }).success,
    ).toBe(false);
  });
  it("accepts a valid IANA timezone and rejects a made-up one", () => {
    expect(createJobSchema.safeParse({ ...base, timezone: "Asia/Dhaka" }).success).toBe(true);
    expect(createJobSchema.safeParse({ ...base, timezone: "Not/AZone" }).success).toBe(false);
  });
});

describe("restoreSchema", () => {
  it("accepts a dry run", () => {
    expect(restoreSchema.safeParse({ dryRun: true }).success).toBe(true);
  });
});
