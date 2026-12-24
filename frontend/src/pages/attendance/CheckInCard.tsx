import { useEffect, useState } from "react";
import { Clock, LogIn, LogOut } from "lucide-react";
import { Button, Card, CardBody, CardHeader, Skeleton, StatusBadge, useToast } from "../../design-system";
import { api } from "../../lib/api";
import { formatDate, formatMinutes, formatTime } from "../../lib/format";
import { errorMessage, useAsync } from "../../lib/hooks";

/** Today's check-in / check-out for the signed-in employee. */
export function CheckInCard({ onChange }: { onChange?: () => void }) {
  const toast = useToast();
  const today = useAsync(() => api.attendance.today(), []);
  const [pending, setPending] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const record = today.data?.record;
  const act = async (kind: "in" | "out") => {
    setPending(true);
    try {
      await (kind === "in" ? api.attendance.checkIn() : api.attendance.checkOut());
      toast.success(kind === "in" ? "Checked in. Have a good day!" : "Checked out. See you tomorrow!");
      today.reload();
      onChange?.();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <Card aria-labelledby="checkin-title">
      <CardHeader id="checkin-title" title="Today" description={today.data ? formatDate(today.data.date, { weekday: "long", day: "numeric", month: "long" }) : undefined} />
      <CardBody>
        {today.loading && !today.data ? (
          <Skeleton className="h-16 w-full" />
        ) : today.error ? (
          <p className="text-sm text-danger" role="alert">
            {errorMessage(today.error)}
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-primary-soft p-2 text-primary" aria-hidden="true">
                <Clock className="h-6 w-6" />
              </span>
              <div>
                <p className="text-2xl font-semibold tabular-nums text-fg">{formatTime(now.toISOString())}</p>
                <p className="text-sm text-fg-muted">
                  {record ? (
                    <>
                      In {formatTime(record.checkIn)} · Out {formatTime(record.checkOut)}
                      {record.checkOut && <> · {formatMinutes(record.workMinutes)}</>}
                    </>
                  ) : (
                    "You have not checked in yet"
                  )}
                </p>
              </div>
              {record && <StatusBadge status={record.status} />}
            </div>
            {!record ? (
              <Button onClick={() => act("in")} loading={pending} icon={<LogIn className="h-4 w-4" aria-hidden="true" />}>
                Check in
              </Button>
            ) : !record.checkOut ? (
              <Button variant="secondary" onClick={() => act("out")} loading={pending} icon={<LogOut className="h-4 w-4" aria-hidden="true" />}>
                Check out
              </Button>
            ) : (
              <p className="text-sm font-medium text-success">Day complete</p>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
