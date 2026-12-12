"use client";
import { useEffect, useState } from "react";
import { api, formatBytes, formatDate } from "@/lib/client";
import StatusBadge from "@/components/StatusBadge";

type Backup = {
  id: string;
  status: string;
  method?: string | null;
  createdAt: string;
  sizeBytes?: number | null;
  checksum?: string | null;
  checksumVerified: boolean;
  filePath?: string | null;
  error?: string | null;
  job: { name: string };
};

export default function BackupsPage() {
  const [backups, setBackups] = useState<Backup[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  async function load() {
    setLoading(true);
    try {
      setBackups(await api<Backup[]>("/api/backups"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load backups.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api<Backup[]>("/api/backups");
        if (!cancelled) setBackups(data);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load backups.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  async function verify(id: string) {
    setBusy(id);
    setError("");
    setMessage("");
    try {
      const r = await api<{ ok: boolean; error?: string }>(`/api/backups/${id}/verify`, {
        method: "POST",
        body: "{}",
      });
      setMessage(
        r.ok
          ? "Checksum verified — this backup is intact."
          : `Verification failed: ${r.error ?? "checksum mismatch."}`,
      );
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed.");
    } finally {
      setBusy(null);
    }
  }
  async function restore(id: string, dryRun: boolean) {
    setBusy(id);
    setError("");
    setMessage("");
    try {
      const r = await api<{ targetPath?: string; files?: string[] }>(`/api/backups/${id}/restore`, {
        method: "POST",
        body: JSON.stringify({ dryRun }),
      });
      setMessage(
        dryRun
          ? `Dry run OK. Would restore: ${(r.files ?? []).slice(0, 5).join(", ")}${(r.files ?? []).length > 5 ? "…" : ""}`
          : `Restored to ${r.targetPath ?? "the restore folder"}. Check the files there before using them.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Restore failed.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <div>
      <h1 className="text-2xl font-bold">Backups</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">
        Every backup is checksum-verified after it is written. Verify again, or restore, any time.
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
      {loading ? (
        <p role="status" className="mt-4">
          Loading backups…
        </p>
      ) : backups.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed p-4 text-slate-500">
          No backups yet. Run a job from the <a href="/jobs">jobs page</a> to create your first one.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {backups.map((b) => (
            <li
              key={b.id}
              className="rounded-lg border bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold">{b.job.name}</span>
                <StatusBadge status={b.status} />
                <span className="text-sm text-slate-500">{formatDate(b.createdAt)}</span>
                <span className="text-sm">{formatBytes(b.sizeBytes)}</span>
                <span className="ml-auto flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy === b.id}
                    onClick={() => verify(b.id)}
                    className="border border-slate-300 dark:border-slate-600"
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    disabled={busy === b.id}
                    onClick={() => restore(b.id, true)}
                    className="border border-slate-300 dark:border-slate-600"
                  >
                    Dry-run restore
                  </button>
                  <button
                    type="button"
                    disabled={busy === b.id}
                    onClick={() => restore(b.id, false)}
                    className="bg-brand-600 text-white disabled:opacity-50"
                  >
                    Restore
                  </button>
                  <a
                    href={`/api/backups/${b.id}/download`}
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm no-underline dark:border-slate-600"
                  >
                    Download
                  </a>
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Method: {b.method ?? "—"} · Checksum:{" "}
                {b.checksum
                  ? `${b.checksum.slice(0, 16)}… ${b.checksumVerified ? "(verified)" : "(not verified)"}`
                  : "—"}
              </p>
              {b.error && <p className="mt-1 text-sm text-red-700 dark:text-red-300">{b.error}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
