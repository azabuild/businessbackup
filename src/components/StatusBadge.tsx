export default function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    SUCCESS: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    VERIFIED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    FAILED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
    RUNNING: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
    PENDING: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  };
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${map[status] ?? map.PENDING}`}
    >
      {status}
    </span>
  );
}
