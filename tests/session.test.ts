import { describe, it, expect, afterEach } from "vitest";
import { mkdtemp, readFile, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { isPlaceholderSecret, signSession, verifySession } from "../src/lib/session";
import { runCommandToFile } from "../src/lib/backup";

describe("placeholder secrets", () => {
  const OLD = process.env.SESSION_SECRET;
  afterEach(() => {
    process.env.SESSION_SECRET = OLD;
  });

  it("recognises the documented example values as placeholders", () => {
    expect(isPlaceholderSecret("change-me-to-a-long-random-secret")).toBe(true);
    expect(isPlaceholderSecret("change-me-cron-secret")).toBe(true);
    expect(isPlaceholderSecret("a-real-random-secret-value")).toBe(false);
  });

  it("refuses to sign a session with a placeholder secret", () => {
    process.env.SESSION_SECRET = "change-me-to-a-long-random-secret";
    expect(() => signSession("user-1", Date.now() + 60_000)).toThrow(/example value/);
  });

  it("rejects any session when the secret is a placeholder", () => {
    process.env.SESSION_SECRET = "change-me-to-a-long-random-secret";
    expect(verifySession("anything.at.all")).toBeNull();
  });
});

describe("runCommandToFile", () => {
  it("streams a command's stdout to a file", async () => {
    const dir = await mkdtemp(join(tmpdir(), "bb-test-"));
    const out = join(dir, "out.txt");
    await runCommandToFile("echo", ["hello backup"], process.env, out);
    expect(await readFile(out, "utf8")).toBe("hello backup\n");
    await rm(dir, { recursive: true, force: true });
  });

  it("rejects on a non-zero exit code and does not report success", async () => {
    const dir = await mkdtemp(join(tmpdir(), "bb-test-"));
    const out = join(dir, "out.txt");
    await expect(
      runCommandToFile("sh", ["-c", "echo boom >&2; exit 3"], process.env, out),
    ).rejects.toThrow(/exited with code 3/);
    await rm(dir, { recursive: true, force: true });
  });
});
