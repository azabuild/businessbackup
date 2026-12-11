"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, formatBytes, formatDate } from "@/lib/client";
import StatusBadge from "@/components/StatusBadge";

type Dashboard = {
  jobs: number;
  backups: number;
  failed: number;
  storageBytes: number;
  lastSuccess: { createdAt: string; job: { name: string } } | null;
  lastFailure: { createdAt: string; job: { name: string }; error?: string | null } | null;
  recent: Array<{
    id: string;
    status: string;
    createdAt: string;
    sizeBytes?: number | null;
    job: { name: string };
  }>;
  nextRun: { job: string; at: string } | null;
};

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api<Dashboard>("/api/dashboard")
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  if (loading) return <p role="status">Loading your backup health…</p>;
  if (error)
    return (
      <div
        role="alert"
        className="rounded-md border border-red-300 bg-red-50 p-4 text-red-800 dark:bg-red-950 dark:text-red-200"
      >
        Could not load the dashboard: {error}. <Link href="/login">Log in</Link> and try again.
      </div>
    );
  if (!data) return <p>No data yet.</p>;
  const healthy = data.failed === 0;
  return (
    <div>
      <h1 className="text-2xl font-bold">Backup health</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">
        At a glance: is your business protected right now?
      </p>
      <div
        role="status"
        aria-live="polite"
        className={`mt-4 rounded-lg border p-4 ${healthy ? "border-green-300 bg-green-50 dark:bg-green-950" : "border-red-300 bg-red-50 dark:bg-red-950"}`}
      >
        <p className="font-semibold">
          {healthy
            ? "✓ All recent backups are healthy."
            : `⚠ ${data.failed} backup(s) failed. Check the list below.`}
        </p>
        <p className="text-sm">
          Last success:{" "}
          {data.lastSuccess
            ? `${data.lastSuccess.job.name} — ${formatDate(data.lastSuccess.createdAt)}`
            : "No successful backup yet."}
        </p>
        {data.lastFailure && (
          <p className="text-sm">
            Last failure: {data.lastFailure.job.name} — {formatDate(data.lastFailure.createdAt)}
            {data.lastFailure.error ? ` — ${data.lastFailure.error}` : ""}
          </p>
        )}
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Backup jobs", String(data.jobs)],
          ["Successful backups", String(data.backups)],
          ["Failed backups", String(data.failed)],
          ["Storage used", formatBytes(data.storageBytes)],
        ].map(([label, value]) => (
          <section
            key={label}
            aria-label={label}
            className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-sm text-slate-500">{label}</p>
            <p className="text-2xl font-bold">{value}</p>
          </section>
        ))}
      </div>
      <p className="mt-4 text-sm">
        Next scheduled run:{" "}
        {data.nextRun ? `${data.nextRun.job} — ${formatDate(data.nextRun.at)}` : "No enabled jobs."}{" "}
        <Link href="/jobs">Manage jobs →</Link>
      </p>
      <h2 className="mt-8 text-lg font-semibold">Recent backups</h2>
      {data.recent.length === 0 ? (
        <p className="mt-2 rounded-lg border border-dashed p-4 text-slate-500">
          No backups yet. <Link href="/jobs">Create your first backup job</Link> — it takes about a
          minute.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-200 rounded-lg border bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {data.recent.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="font-medium">{b.job.name}</span>
              <StatusBadge status={b.status} />
              <span className="text-sm text-slate-500">{formatDate(b.createdAt)}</span>
              <span className="ml-auto text-sm">{formatBytes(b.sizeBytes)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-sm text-slate-500">
        Tip: test a restore at least once a month. A backup you have never restored is a guess, not
        a safety net.
      </p>
    </div>
  );
}
