import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, cn } from "../../design-system";
import type { DayStatus, MonthlyAttendance } from "../../lib/api";
import { formatTime, monthName, shiftMonth } from "../../lib/format";

const LABEL: Record<DayStatus, string> = {
  PRESENT: "Present",
  LATE: "Late",
  ABSENT: "Absent",
  ON_LEAVE: "Leave",
  WFH: "WFH",
  HOLIDAY: "Holiday",
  WEEKEND: "Off",
  UPCOMING: "",
  NOT_JOINED: "",
};
const STYLE: Record<DayStatus, string> = {
  PRESENT: "bg-success-soft text-success",
  LATE: "bg-warning-soft text-warning",
  ABSENT: "bg-danger-soft text-danger",
  ON_LEAVE: "bg-info-soft text-info",
  WFH: "bg-primary-soft text-primary",
  HOLIDAY: "bg-info-soft text-info",
  WEEKEND: "bg-surface-2 text-fg-muted",
  UPCOMING: "text-fg-muted",
  NOT_JOINED: "text-fg-muted",
};

export function MonthNav({ month, onChange, max }: { month: string; onChange: (m: string) => void; max?: string }) {
  const [y, m] = month.split("-").map(Number);
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onChange(shiftMonth(month, -1))} aria-label="Previous month">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </Button>
      <span className="min-w-[9rem] text-center text-sm font-medium text-fg" aria-live="polite">
        {monthName(m, y)}
      </span>
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onChange(shiftMonth(month, 1))} disabled={!!max && month >= max} aria-label="Next month">
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}

/** Month grid. Status is shown as text in each cell, so color is never the only cue. */
export function MonthCalendar({ data }: { data: MonthlyAttendance }) {
  const first = new Date(`${data.month}-01T00:00:00Z`);
  const lead = (first.getUTCDay() + 6) % 7; // weeks start on Monday
  const cells: (MonthlyAttendance["days"][number] | null)[] = [...Array(lead).fill(null), ...data.days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const [y, m] = data.month.split("-").map(Number);

  return (
    <div>
      <table className="w-full table-fixed border-separate border-spacing-1 text-sm">
        <caption className="sr-only">Attendance for {monthName(m, y)}</caption>
        <thead>
          <tr>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <th key={d} scope="col" className="py-1 text-xs font-medium text-fg-muted">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((w, i) => (
            <tr key={i}>
              {w.map((d, j) =>
                d ? (
                  <td key={j} className={cn("h-16 rounded p-1.5 align-top sm:h-20", STYLE[d.status])}>
                    <span className="block text-xs font-semibold">{Number(d.date.slice(8))}</span>
                    <span className="mt-0.5 block truncate text-[11px] font-medium sm:text-xs">
                      {LABEL[d.status]}
                      {d.wfh && d.status !== "WFH" && d.status !== "UPCOMING" ? " · WFH" : ""}
                      {d.regularized ? " ✓" : ""}
                    </span>
                    {d.checkIn && <span className="hidden text-[11px] opacity-90 sm:block">{formatTime(d.checkIn)}</span>}
                    <span className="sr-only">
                      {d.leaveType ? `, ${d.leaveType}` : ""}
                      {d.regularized ? ", regularized" : ""}
                    </span>
                  </td>
                ) : (
                  <td key={j} aria-hidden="true" />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
        {(
          [
            ["Present", data.summary.present, "text-success"],
            ["Late", data.summary.late, "text-warning"],
            ["Absent", data.summary.absent, "text-danger"],
            ["On leave", data.summary.onLeave, "text-info"],
            ["WFH", data.summary.wfh, "text-primary"],
            ["Holidays", data.summary.holidays, "text-info"],
          ] as const
        ).map(([label, v, c]) => (
          <div key={label} className="rounded border border-border p-2 text-center">
            <dt className="text-xs text-fg-muted">{label}</dt>
            <dd className={cn("text-lg font-semibold", c)}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
