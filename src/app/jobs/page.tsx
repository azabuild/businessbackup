"use client";
import { useEffect, useState } from "react";
import { api, formatDate } from "@/lib/client";
import StatusBadge from "@/components/StatusBadge";

type Job = {
  id: string;
  name: string;
  type: string;
  sourcePath?: string | null;
  dbType?: string | null;
  dbName?: string | null;
  scheduleCron: string;
  timezone: string;
  retentionCount: number;
  retentionDays: number;
  encryptionEnabled: boolean;
  enabled: boolean;
  backups?: Array<{ status: string; createdAt: string }>;
};

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [type, setType] = useState("FILE");
  const [sourcePath, setSourcePath] = useState("./data/sources/invoices");
  const [dbType, setDbType] = useState("SQLITE");
  const [dbName, setDbName] = useState("");
  const [scheduleCron, setScheduleCron] = useState("0 2 * * *");
  const [timezone, setTimezone] = useState("UTC");
  const [encryption, setEncryption] = useState(false);
  const [running, setRunning] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      setJobs(await api<Job[]>("/api/jobs"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load jobs.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api<Job[]>("/api/jobs");
        if (!cancelled) setJobs(data);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load jobs.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/api/jobs", {
        method: "POST",
        body: JSON.stringify({
          name,
          type,
          sourcePath: type === "FILE" ? sourcePath : undefined,
          dbType: type === "DATABASE" ? dbType : undefined,
          dbName: type === "DATABASE" ? dbName || sourcePath : undefined,
          scheduleCron,
          timezone,
          retentionCount: 7,
          retentionDays: 30,
          encryptionEnabled: encryption,
          enabled: true,
        }),
      });
      setMessage(`Job "${name}" created.`);
      setName("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the job.");
    }
  }
  async function run(id: string) {
    setRunning(id);
    setError("");
    setMessage("");
    try {
      const r = await api<{ status: string; error?: string }>(`/api/jobs/${id}/run`, {
        method: "POST",
        body: "{}",
      });
      setMessage(
        r.status === "SUCCESS"
          ? "Backup finished and was verified."
          : `Backup failed: ${r.error ?? "see the backup list for details."}`,
      );
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Run failed.");
    } finally {
      setRunning(null);
    }
  }
  async function remove(id: string, jobName: string) {
    if (
      !confirm(
        `Delete the job "${jobName}"? Its backup history stays in the list, but no new backups will run.`,
      )
    )
      return;
    try {
      await api(`/api/jobs/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Backup jobs</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">
        A job is one thing you protect — a folder, or a database — on a schedule, to a destination
        you control.
      </p>
      {error && (
        <p
          role="alert"
          className="mt-4 rounded bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
        >
          {error}
        </p>
      )}
      {message && (
        <p
          role="status"
          className="mt-4 rounded bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200"
        >
          {message}
        </p>
      )}

      <section
        aria-labelledby="new-job"
        className="mt-6 rounded-lg border bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 id="new-job" className="text-lg font-semibold">
          Create a backup job
        </h2>
        <form onSubmit={create} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="block text-sm font-medium">
              Job name
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Invoices folder"
              className="mt-1 w-full"
            />
          </div>
          <div>
            <label htmlFor="type" className="block text-sm font-medium">
              What to back up
            </label>
            <select
              id="type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="mt-1 w-full"
            >
              <option value="FILE">Files / folder</option>
              <option value="DATABASE">Database</option>
            </select>
          </div>
          {type === "FILE" ? (
            <div>
              <label htmlFor="sourcePath" className="block text-sm font-medium">
                Folder to back up
              </label>
              <input
                id="sourcePath"
                value={sourcePath}
                onChange={(e) => setSourcePath(e.target.value)}
                required
                className="mt-1 w-full"
              />
              <p className="text-xs text-slate-500">
                Must be inside an allowed source root (default: ./data/sources). Put your files
                there, or set ALLOWED_SOURCE_ROOTS.
              </p>
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="dbType" className="block text-sm font-medium">
                  Database type
                </label>
                <select
                  id="dbType"
                  value={dbType}
                  onChange={(e) => setDbType(e.target.value)}
                  className="mt-1 w-full"
                >
                  <option value="SQLITE">SQLite</option>
                  <option value="POSTGRES">PostgreSQL</option>
                  <option value="MYSQL">MySQL</option>
                </select>
              </div>
              <div>
                <label htmlFor="dbName" className="block text-sm font-medium">
                  Database name or SQLite file path
                </label>
                <input
                  id="dbName"
                  value={dbName}
                  onChange={(e) => setDbName(e.target.value)}
                  required
                  placeholder="mydb or ./data/sources/app.db"
                  className="mt-1 w-full"
                />
              </div>
            </>
          )}
          <div>
            <label htmlFor="cron" className="block text-sm font-medium">
              Schedule (cron, 5 fields)
            </label>
            <input
              id="cron"
              value={scheduleCron}
              onChange={(e) => setScheduleCron(e.target.value)}
              required
              className="mt-1 w-full"
            />
            <p className="text-xs text-slate-500">
              Example: <code>0 2 * * *</code> = every day at 02:00 in the job&apos;s timezone below.
            </p>
          </div>
          <div>
            <label htmlFor="timezone" className="block text-sm font-medium">
              Timezone
            </label>
            <input
              id="timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              required
              className="mt-1 w-full"
            />
            <p className="text-xs text-slate-500">
              IANA name, for example <code>UTC</code> or <code>Asia/Dhaka</code>.
            </p>
          </div>
          <div className="flex items-end gap-2 pb-1">
            <input
              id="enc"
              type="checkbox"
              checked={encryption}
              onChange={(e) => setEncryption(e.target.checked)}
            />
            <label htmlFor="enc" className="text-sm">
              Encrypt this backup (AES-256-GCM — needs BACKUP_ENCRYPTION_KEY)
            </label>
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className="bg-brand-600 text-white">
              Create job
            </button>
          </div>
        </form>
      </section>

      <h2 className="mt-8 text-lg font-semibold">Your jobs</h2>
      {loading ? (
        <p role="status">Loading jobs…</p>
      ) : jobs.length === 0 ? (
        <p className="mt-2 rounded-lg border border-dashed p-4 text-slate-500">
          No jobs yet. Create one above to start protecting your business.
        </p>
      ) : (
        <ul className="mt-2 space-y-3">
          {jobs.map((j) => (
            <li
              key={j.id}
              className="rounded-lg border bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold">{j.name}</span>
                <span className="text-xs rounded bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                  {j.type}
                  {j.dbType ? ` · ${j.dbType}` : ""}
                </span>
                {j.backups?.[0] && <StatusBadge status={j.backups[0].status} />}
                <span className="ml-auto flex gap-2">
                  <button
                    type="button"
                    onClick={() => run(j.id)}
                    disabled={running === j.id}
                    className="bg-brand-600 text-white disabled:opacity-50"
                  >
                    {running === j.id ? "Running…" : "Run now"}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(j.id, j.name)}
                    className="border border-red-300 text-red-700 dark:border-red-800 dark:text-red-300"
                  >
                    Delete
                  </button>
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {j.sourcePath ?? j.dbName} · Schedule {j.scheduleCron} ({j.timezone}) · Keep{" "}
                {j.retentionCount} backups / {j.retentionDays} days
                {j.encryptionEnabled ? " · Encrypted" : ""}
              </p>
              {j.backups?.[0] && (
                <p className="text-sm text-slate-500">
                  Last run: {formatDate(j.backups[0].createdAt)}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
