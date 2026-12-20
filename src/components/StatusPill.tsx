const MAP: Record<string, [string, string]> = {
  succeeded: ["Done", "pill-green"],
  failed: ["Failed", "pill-red"],
  pending: ["In progress", "pill-amber"],
  unknown: ["Unknown", ""],
  approved: ["Approved", "pill-green"],
  rejected: ["Rejected", "pill-red"],
  suspended: ["Suspended", "pill-red"],
};

export function StatusPill({ status, label }: { status: string; label?: string }) {
  const [text, cls] = MAP[status] ?? [status, ""];
  return <span className={`pill ${cls}`}>{label ?? text}</span>;
}
