"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error?.message ?? "Login failed.");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold">Log in to BusinessBackup</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">
        Only the admin can see jobs, backups and restores.
      </p>
      <form
        onSubmit={submit}
        className="mt-6 space-y-4 rounded-lg border bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        {error && (
          <p
            role="alert"
            className="rounded bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
          >
            {error}
          </p>
        )}
        <div>
          <label htmlFor="username" className="block text-sm font-medium">
            Username
          </label>
          <input
            id="username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="mt-1 w-full"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="mt-1 w-full"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full bg-brand-600 text-white disabled:opacity-50"
        >
          {busy ? "Logging in…" : "Log in"}
        </button>
        <p className="text-xs text-slate-500">
          In development, if no admin password hash is configured, the username is{" "}
          <code>admin</code> and the password is <code>changeme-dev-only</code>. Change it before
          any real use — see the README.
        </p>
      </form>
    </div>
  );
}
