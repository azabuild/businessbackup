import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { createReadStream, createWriteStream } from "fs";
import { copyFile, mkdir, readdir, rm, stat } from "fs/promises";
import path from "path";
import { pipeline } from "stream/promises";
import { backupRoot, resolveInside } from "./paths";

export interface Destination {
  name: string;
  /** Store a local file at `key` (relative name). Returns the stored location label. */
  put(localPath: string, key: string): Promise<string>;
  /** Fetch the stored object at `key` into `targetPath`. */
  get(key: string, targetPath: string): Promise<void>;
  delete(key: string): Promise<void>;
  list(): Promise<string[]>;
}

function localBase(destPath?: string | null): string {
  return destPath ? path.resolve(destPath) : backupRoot();
}

export class LocalDestination implements Destination {
  name: string;
  private base: string;
  constructor(name: string, destPath?: string | null) {
    this.name = name;
    this.base = localBase(destPath);
  }
  async put(localPath: string, key: string): Promise<string> {
    await mkdir(this.base, { recursive: true });
    const target = resolveInside(this.base, key);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(localPath, target);
    return target;
  }
  async get(key: string, targetPath: string): Promise<void> {
    const source = resolveInside(this.base, key);
    await copyFile(source, targetPath);
  }
  async delete(key: string): Promise<void> {
    await rm(resolveInside(this.base, key), { force: true });
  }
  async list(): Promise<string[]> {
    try {
      const entries = await readdir(this.base, { withFileTypes: true });
      const files: string[] = [];
      for (const e of entries) {
        if (e.isFile()) files.push(e.name);
        else if (e.isDirectory()) {
          const sub = await readdir(path.join(this.base, e.name));
          sub.forEach((f) => files.push(path.join(e.name, f)));
        }
      }
      return files;
    } catch {
      return [];
    }
  }
}

export class S3Destination implements Destination {
  name: string;
  private client: S3Client;
  private bucket: string;
  constructor(
    name: string,
    opts: {
      endpoint?: string | null;
      bucket?: string | null;
      region?: string | null;
      accessKeyId?: string | null;
    },
  ) {
    this.name = name;
    this.bucket = opts.bucket ?? process.env.S3_BUCKET ?? "";
    if (!this.bucket)
      throw new Error("S3 destination needs a bucket (set it on the destination or S3_BUCKET).");
    const accessKeyId = opts.accessKeyId ?? process.env.S3_ACCESS_KEY_ID ?? "";
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY ?? "";
    if (!accessKeyId || !secretAccessKey) {
      throw new Error(
        "S3 destination needs credentials: set S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY in the environment. They are never stored in the database.",
      );
    }
    this.client = new S3Client({
      region: opts.region ?? process.env.S3_REGION ?? "us-east-1",
      endpoint: opts.endpoint ?? process.env.S3_ENDPOINT ?? undefined,
      forcePathStyle: Boolean(opts.endpoint ?? process.env.S3_ENDPOINT),
      credentials: { accessKeyId, secretAccessKey },
    });
  }
  async put(localPath: string, key: string): Promise<string> {
    const size = (await stat(localPath)).size;
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: createReadStream(localPath),
        ContentLength: size,
      }),
    );
    return `s3://${this.bucket}/${key}`;
  }
  async get(key: string, targetPath: string): Promise<void> {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if (!res.Body) throw new Error("S3 object has no body.");
    await pipeline(res.Body as NodeJS.ReadableStream, createWriteStream(targetPath));
  }
  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
  async list(): Promise<string[]> {
    // Listing is intentionally not implemented in the MVP: the database is the
    // source of truth for backup metadata. This avoids a misleading partial list.
    throw new Error("S3 listing is not supported in the MVP — use the dashboard backup list.");
  }
}

/** Build a Destination from a stored destination row (or the default local one). */
export function destinationFor(
  row: {
    name: string;
    type: string;
    path?: string | null;
    endpoint?: string | null;
    bucket?: string | null;
    region?: string | null;
    accessKeyId?: string | null;
  } | null,
): Destination {
  if (!row) return new LocalDestination("Local disk");
  if (row.type === "S3") {
    return new S3Destination(row.name, {
      endpoint: row.endpoint,
      bucket: row.bucket,
      region: row.region,
      accessKeyId: row.accessKeyId,
    });
  }
  return new LocalDestination(row.name, row.path);
}
