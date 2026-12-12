"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
type Dest = {
  id: string;
  name: string;
  type: string;
  path?: string | null;
  bucket?: string | null;
};
export default function SettingsPage() {
  const [dests, setDests] = useState<Dest[]>([]);
  const [name, setName] = useState("Local disk");
  const [path, setPath] = useState("./data/backups");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function load() {
    try {
      setDests(await api<Dest[]>("/api/destinations"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load destinations.");
    }
  }
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api<Dest[]>("/api/destinations");
        if (!cancelled) setDests(data);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load destinations.");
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
      await api("/api/destinations", {
        method: "POST",
        body: JSON.stringify({ name, type: "LOCAL", path }),
      });
      setMessage("Destination added.");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the destination.");
    }
  }
  return (
    <div>
      <h1 className="text-2xl font-bold">Settings</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">
        Destinations decide where your backups live. Local disk works out of the box; S3-compatible
        storage is configured with environment variables (see the README).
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
        aria-labelledby="dests"
        className="mt-6 rounded-lg border bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 id="dests" className="text-lg font-semibold">
          Backup destinations
        </h2>
        {dests.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No destinations configured yet — jobs use the default local disk folder.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {dests.map((d) => (
              <li key={d.id} className="text-sm">
                {d.name} — {d.type}
                {d.path ? ` · ${d.path}` : ""}
                {d.bucket ? ` · ${d.bucket}` : ""}
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={create} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="dname" className="block text-sm font-medium">
              Destination name
            </label>
            <input
              id="dname"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="mt-1 w-full"
            />
          </div>
          <div>
            <label htmlFor="dpath" className="block text-sm font-medium">
              Local path
            </label>
            <input
              id="dpath"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              required
              className="mt-1 w-full"
            />
          </div>
          <div>
            <button type="submit" className="bg-brand-600 text-white">
              Add local destination
            </button>
          </div>
        </form>
      </section>
      <section
        aria-labelledby="security"
        className="mt-6 rounded-lg border bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 id="security" className="text-lg font-semibold">
          Security reminders
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-400">
          <li>
            Keep your encryption key somewhere safe, separate from the backups. If you lose it,
            encrypted backups cannot be decrypted — there is no recovery.
          </li>
          <li>
            Change the default admin password before any real use, and run BusinessBackup behind
            HTTPS.
          </li>
          <li>Test a restore at least once a month.</li>
          <li>Keep at least one backup copy off the machine you are backing up.</li>
        </ul>
      </section>
    </div>
  );
}
