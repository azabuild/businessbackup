export function csrfToken(): string {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(/(?:^|; )bb_csrf=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken(),
      ...(init?.headers ?? {}),
    },
  });
  const json = await res
    .json()
    .catch(() => ({ ok: false, error: { message: "Invalid server response." } }));
  if (!json.ok) throw new Error(json.error?.message ?? `Request failed (${res.status}).`);
  return json.data as T;
}
export function formatBytes(n?: number | null): string {
  if (n == null) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}
export function formatDate(s?: string | null): string {
  if (!s) return "—";
  return new Date(s).toLocaleString();
}
