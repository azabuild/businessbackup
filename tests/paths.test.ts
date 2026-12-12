import { describe, it, expect } from "vitest";
import { resolveInside, isAllowedSource } from "../src/lib/paths";

describe("resolveInside", () => {
  it("allows paths inside the root", () => {
    expect(resolveInside("/data/restores", "invoices")).toBe("/data/restores/invoices");
  });
  it("rejects .. traversal", () => {
    expect(() => resolveInside("/data/restores", "../etc/passwd")).toThrow(/escapes/);
  });
  it("rejects absolute paths outside the root", () => {
    expect(() => resolveInside("/data/restores", "/etc/passwd")).toThrow(/escapes/);
  });
});

describe("isAllowedSource", () => {
  it("accepts a path inside the configured source root", () => {
    process.env.ALLOWED_SOURCE_ROOTS = "./data/sources";
    expect(isAllowedSource("data/sources/invoices")).toBe(true);
    expect(isAllowedSource("/etc/passwd")).toBe(false);
  });
});
