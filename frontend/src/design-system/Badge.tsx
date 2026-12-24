import type { ReactNode } from "react";
import { cn } from "./cn";

export type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-2 text-fg-muted border-border",
  primary: "bg-primary-soft text-primary border-primary/30",
  success: "bg-success-soft text-success border-success/30",
  warning: "bg-warning-soft text-warning border-warning/30",
  danger: "bg-danger-soft text-danger border-danger/30",
  info: "bg-info-soft text-info border-info/30",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium", tones[tone], className)}>{children}</span>;
}

const STATUS: Record<string, [Tone, string]> = {
  PENDING: ["warning", "Pending"],
  APPROVED: ["success", "Approved"],
  REJECTED: ["danger", "Rejected"],
  CANCELLED: ["neutral", "Cancelled"],
  ACTIVE: ["success", "Active"],
  INACTIVE: ["neutral", "Inactive"],
  PRESENT: ["success", "Present"],
  LATE: ["warning", "Late"],
  ABSENT: ["danger", "Absent"],
  ON_LEAVE: ["info", "On leave"],
  WFH: ["primary", "WFH"],
  HOLIDAY: ["info", "Holiday"],
  WEEKEND: ["neutral", "Weekend"],
  OFF: ["neutral", "Off"],
  NOT_CHECKED_IN: ["neutral", "Not checked in"],
  UPCOMING: ["neutral", "Upcoming"],
  NOT_JOINED: ["neutral", "Not joined"],
  GENERATED: ["info", "Generated"],
  PAID: ["success", "Paid"],
};

/** Badge for any backend status enum. The text label carries the meaning, not only the color. */
export function StatusBadge({ status }: { status: string }) {
  const [tone, label] = STATUS[status] ?? ["neutral", status];
  return <Badge tone={tone}>{label}</Badge>;
}
