import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "crypto";
import { createReadStream, createWriteStream } from "fs";
import { pipeline } from "stream/promises";

/** SHA-256 checksum of a file, streamed (never loads the whole file into memory). */
export async function sha256File(filePath: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(filePath), hash);
  return hash.digest("hex");
}

export function sha256Text(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function encryptionKey(): Buffer {
  const raw = process.env.BACKUP_ENCRYPTION_KEY ?? "";
  if (!/^[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error(
      "BACKUP_ENCRYPTION_KEY must be set as 64 hex characters (32 bytes). Generate one with: openssl rand -hex 32",
    );
  }
  return Buffer.from(raw, "hex");
}

/**
 * Encrypt a file with AES-256-GCM.
 * Output layout: 12-byte IV | ciphertext | 16-byte auth tag (appended last).
 * Throws if no valid key is configured — never writes an unlabelled file.
 */
export async function encryptFile(inputPath: string, outputPath: string): Promise<void> {
  const key = encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const input = createReadStream(inputPath);
  const output = createWriteStream(outputPath);
  output.write(iv);
  await pipeline(input, cipher, output);
  const tag = cipher.getAuthTag();
  // The tag is only known once encryption finishes, so it is appended after
  // the ciphertext: layout is IV (12) | ciphertext | tag (16).
  const { appendFile } = await import("fs/promises");
  await appendFile(outputPath, tag);
}

/**
 * Decrypt a file produced by encryptFile, streaming it (never loads the
 * whole file into memory — backups can be gigabytes). Reads the IV from
 * the first 12 bytes and the auth tag from the last 16 bytes, then streams
 * the ciphertext in between through the decipher. Throws (and writes
 * nothing usable) on a bad key/tag.
 */
export async function decryptFile(inputPath: string, outputPath: string): Promise<void> {
  const key = encryptionKey();
  const { open, stat } = await import("fs/promises");
  const size = (await stat(inputPath)).size;
  if (size < 28) throw new Error("Encrypted file is too short to be valid.");
  const handle = await open(inputPath, "r");
  try {
    const ivBuf = Buffer.alloc(12);
    await handle.read(ivBuf, 0, 12, 0);
    const tagBuf = Buffer.alloc(16);
    await handle.read(tagBuf, 0, 16, size - 16);
    const decipher = createDecipheriv("aes-256-gcm", key, ivBuf);
    decipher.setAuthTag(tagBuf);
    const input = createReadStream(inputPath, { start: 12, end: size - 17 });
    const output = createWriteStream(outputPath);
    await pipeline(input, decipher, output);
  } finally {
    await handle.close();
  }
}

/** Password hashing with scrypt. Format: scrypt:<salt-hex>:<key-hex>
 *  (colon separators, so the value is safe in .env files and shells —
 *  a `$`-separated format broke under dotenv variable expansion). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const key = scryptSync(password, salt, 64);
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  // Accept the current colon format and the legacy dollar format.
  const sep = stored.includes(":") ? ":" : "$";
  const parts = stored.split(sep);
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  const actual = scryptSync(password, salt, 64);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}
