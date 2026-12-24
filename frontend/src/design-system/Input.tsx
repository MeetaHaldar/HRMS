import { cloneElement, useId, type InputHTMLAttributes, type ReactElement, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";

export const controlClass =
  "block w-full rounded border border-border-strong bg-surface px-3 text-sm text-fg placeholder:text-fg-muted focus-ring disabled:cursor-not-allowed disabled:bg-surface-2 aria-[invalid=true]:border-danger";

interface FieldProps {
  label: ReactNode;
  /** The control. It receives id, aria-describedby, aria-invalid and required. */
  children: ReactElement<Record<string, unknown>>;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  /** Visually hide the label (it stays available to screen readers). */
  hideLabel?: boolean;
}

/** Label + control + hint + error, wired together for assistive tech. */
export function Field({ label, children, hint, error, required, className, hideLabel }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className={cn("block text-sm font-medium text-fg", hideLabel && "sr-only")}>
        {label}
        {required && (
          <span className="text-danger" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      {cloneElement(children, {
        id,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
        required: required || undefined,
      })}
      {hint && (
        <p id={hintId} className="text-xs text-fg-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Decorative icon inside the left edge (hidden from assistive tech). */
  leading?: ReactNode;
  /** Interactive control inside the right edge, e.g. a show-password button. */
  trailing?: ReactNode;
}

/** The <input> stays the element that receives id/aria props from <Field>, even with adornments. */
export function Input({ className, leading, trailing, ...rest }: InputProps) {
  const input = <input className={cn(controlClass, "h-10", !!leading && "pl-9", !!trailing && "pr-11", className)} {...rest} />;
  if (!leading && !trailing) return input;
  return (
    <span className="relative block">
      {leading && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" aria-hidden="true">
          {leading}
        </span>
      )}
      {input}
      {trailing && <span className="absolute right-1 top-1/2 -translate-y-1/2">{trailing}</span>}
    </span>
  );
}

export function Textarea({ className, rows = 3, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={rows} className={cn(controlClass, "py-2", className)} {...rest} />;
}

export function Checkbox({ label, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  const id = useId();
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <input id={id} type="checkbox" className="h-4 w-4 rounded border-border-strong accent-[rgb(var(--c-primary))] focus-ring" {...rest} />
      <label htmlFor={id} className="text-sm text-fg">
        {label}
      </label>
    </div>
  );
}
