import { useState } from "react";
import { Button, Field, Modal, Textarea, useToast } from "../../design-system";
import type { LeaveRequest, RegularizationRequest, WfhRequest } from "../../lib/api";
import { formatDate, fullName } from "../../lib/format";
import { errorMessage } from "../../lib/hooks";

export type AnyRequest = LeaveRequest | WfhRequest | RegularizationRequest;
export type Kind = "leave" | "wfh" | "regularization";

export const KIND_LABEL: Record<Kind, string> = { leave: "Leave", wfh: "Work from home", regularization: "Regularization" };

export const requestDates = (r: AnyRequest) =>
  "date" in r ? formatDate(r.date) : r.startDate === r.endDate ? formatDate(r.startDate) : `${formatDate(r.startDate)} – ${formatDate(r.endDate)}`;

export const requestSummary = (kind: Kind, r: AnyRequest) =>
  kind === "leave" ? `${(r as LeaveRequest).leaveTypeId?.name ?? "Leave"} · ${(r as LeaveRequest).days} day(s)` : kind === "wfh" ? `${(r as WfhRequest).days} day(s)` : "Attendance correction";

/** Approve or reject with an optional note. */
export function DecisionModal({
  kind,
  request,
  decision,
  onClose,
  onDecide,
}: {
  kind: Kind;
  request: AnyRequest;
  decision: "approve" | "reject";
  onClose: () => void;
  onDecide: (note?: string) => Promise<unknown>;
}) {
  const toast = useToast();
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const submit = async () => {
    setPending(true);
    try {
      await onDecide(note.trim() || undefined);
      toast.success(`${KIND_LABEL[kind]} request ${decision === "approve" ? "approved" : "rejected"}`);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`${decision === "approve" ? "Approve" : "Reject"} ${KIND_LABEL[kind].toLowerCase()} request`}
      description={`${fullName(request.employeeId)} · ${requestDates(request)}`}
      onSubmit={submit}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant={decision === "approve" ? "primary" : "danger"} loading={pending}>
            {decision === "approve" ? "Approve" : "Reject"}
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-fg">
        <span className="font-medium">Reason:</span> {request.reason}
      </p>
      <Field label="Note to employee" hint="Optional">
        <Textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </Modal>
  );
}
