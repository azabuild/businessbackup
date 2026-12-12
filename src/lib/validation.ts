import { z } from "zod";

export const jobTypeSchema = z.enum(["FILE", "DATABASE"]);
export const dbTypeSchema = z.enum(["POSTGRES", "MYSQL", "SQLITE"]);
export const destinationTypeSchema = z.enum(["LOCAL", "S3"]);

const cronField = z
  .string()
  .regex(/^(\*|\*\/\d+|\d+)(,(\*|\*\/\d+|\d+))*$/, "Must be a cron field (*, */n, or a number)")
  .max(20);

const jobBaseSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  type: jobTypeSchema,
  sourcePath: z.string().trim().max(500).optional(),
  dbType: dbTypeSchema.optional(),
  dbHost: z.string().trim().max(255).optional(),
  dbPort: z.number().int().min(1).max(65535).optional(),
  dbName: z.string().trim().max(100).optional(),
  dbUser: z.string().trim().max(100).optional(),
  scheduleCron: z
    .string()
    .trim()
    .refine((v) => v.split(/\s+/).length === 5, "Schedule must have 5 cron fields")
    .refine(
      (v) => v.split(/\s+/).every((f) => cronField.safeParse(f).success),
      "Schedule has an invalid cron field",
    ),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .refine((v) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    }, "Timezone must be a valid IANA name, for example UTC or Asia/Dhaka.")
    .default("UTC"),
  destinationId: z.string().optional(),
  retentionCount: z.number().int().min(1).max(365).default(7),
  retentionDays: z.number().int().min(1).max(3650).default(30),
  encryptionEnabled: z.boolean().default(false),
  enabled: z.boolean().default(true),
});

export const createJobSchema = jobBaseSchema.superRefine((v, ctx) => {
  if (v.type === "FILE" && !v.sourcePath) {
    ctx.addIssue({
      code: "custom",
      path: ["sourcePath"],
      message: "File jobs need a source path.",
    });
  }
  if (v.type === "DATABASE" && !v.dbType) {
    ctx.addIssue({
      code: "custom",
      path: ["dbType"],
      message: "Database jobs need a database type.",
    });
  }
  if (v.type === "DATABASE" && v.dbType !== "SQLITE" && !v.dbName) {
    ctx.addIssue({ code: "custom", path: ["dbName"], message: "Database name is required." });
  }
});

export const updateJobSchema = jobBaseSchema.partial();

export const createDestinationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  type: destinationTypeSchema,
  path: z.string().trim().max(500).optional(),
  endpoint: z.string().trim().max(500).optional(),
  bucket: z.string().trim().max(100).optional(),
  region: z.string().trim().max(50).optional(),
  accessKeyId: z.string().trim().max(100).optional(),
});

export const restoreSchema = z.object({
  targetPath: z.string().trim().min(1).max(500).optional(),
  dryRun: z.boolean().default(false),
  download: z.boolean().default(false),
});

export const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});
