import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, writeFile, readFile, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import {
  sha256File,
  encryptFile,
  decryptFile,
  hashPassword,
  verifyPassword,
} from "../src/lib/crypto";

describe("sha256File", () => {
  it("returns the known hash for known content", async () => {
    const dir = await mkdtemp(join(tmpdir(), "bb-test-"));
    const file = join(dir, "a.txt");
    await writeFile(file, "hello businessbackup");
    const { createHash } = await import("crypto");
    expect(await sha256File(file)).toBe(
      createHash("sha256").update("hello businessbackup").digest("hex"),
    );
    await rm(dir, { recursive: true, force: true });
  });
});

describe("AES-256-GCM encryption", () => {
  const OLD = process.env.BACKUP_ENCRYPTION_KEY;
  beforeEach(() => {
    process.env.BACKUP_ENCRYPTION_KEY =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  });
  afterEach(() => {
    process.env.BACKUP_ENCRYPTION_KEY = OLD;
  });
  it("round-trips a file and rejects a wrong key", async () => {
    const dir = await mkdtemp(join(tmpdir(), "bb-test-"));
    const plain = join(dir, "plain.txt");
    const enc = join(dir, "plain.txt.enc");
    const out = join(dir, "out.txt");
    await writeFile(plain, "invoices are important");
    await encryptFile(plain, enc);
    await decryptFile(enc, out);
    expect(await readFile(out, "utf8")).toBe("invoices are important");
    // Wrong key must fail, not produce garbage.
    process.env.BACKUP_ENCRYPTION_KEY =
      "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";
    await expect(decryptFile(enc, out)).rejects.toThrow();
    await rm(dir, { recursive: true, force: true });
  });
  it("refuses to encrypt without a valid key", async () => {
    process.env.BACKUP_ENCRYPTION_KEY = "too-short";
    const dir = await mkdtemp(join(tmpdir(), "bb-test-"));
    await expect(encryptFile(join(dir, "x"), join(dir, "y"))).rejects.toThrow(
      /BACKUP_ENCRYPTION_KEY/,
    );
    await rm(dir, { recursive: true, force: true });
  });
  it("streams a large file without loading it whole (5 MB round-trip)", async () => {
    const { randomBytes } = await import("crypto");
    const dir = await mkdtemp(join(tmpdir(), "bb-test-"));
    const plain = join(dir, "big.bin");
    const enc = join(dir, "big.bin.enc");
    const out = join(dir, "big.out.bin");
    const data = randomBytes(5 * 1024 * 1024);
    await writeFile(plain, data);
    await encryptFile(plain, enc);
    await decryptFile(enc, out);
    // Compare with Buffer.equals, not toEqual: Vitest's deep equality is
    // far too slow on multi-megabyte buffers and times the test out.
    const roundTripped = await readFile(out);
    expect(roundTripped.length).toBe(data.length);
    expect(roundTripped.equals(data)).toBe(true);
    await rm(dir, { recursive: true, force: true });
  });
});

describe("password hashing", () => {
  it("verifies the right password and rejects the wrong one", () => {
    const hash = hashPassword("correct horse battery staple");
    expect(verifyPassword("correct horse battery staple", hash)).toBe(true);
    expect(verifyPassword("wrong password", hash)).toBe(false);
    expect(verifyPassword("correct horse battery staple", "not-a-hash")).toBe(false);
  });
});
