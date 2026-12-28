"use client";

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  SENT: "bg-blue-50 text-blue-700 border-blue-200",
  PARTIALLY_PAID: "bg-amber-50 text-amber-800 border-amber-200",
  OVERDUE: "bg-rose-50 text-rose-700 border-rose-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DISPUTED: "bg-purple-50 text-purple-700 border-purple-200",
  WRITTEN_OFF: "bg-zinc-100 text-zinc-600 border-zinc-200",
  PROMISE_TO_PAY: "bg-emerald-50 text-emerald-700 border-emerald-200",
  EXTENSION_REQUEST: "bg-amber-50 text-amber-800 border-amber-200",
  DISPUTE: "bg-rose-50 text-rose-700 border-rose-200",
  GENERAL_REPLY: "bg-blue-50 text-blue-700 border-blue-200",
  INTERNAL_NOTE: "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatusBadge({ status }: { status: string }) {
  const style =
    STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
  const label = status.replace(/_/g, " ");
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${style}`}
    >
      {label}
    </span>
  );
}
