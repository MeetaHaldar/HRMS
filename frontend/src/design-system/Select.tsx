import type { SelectHTMLAttributes } from "react";
import { cn } from "./cn";
import { controlClass } from "./Input";

export interface Option {
  value: string;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: Option[];
  /** Adds a first, empty option (e.g. "All departments"). */
  placeholder?: string;
}

/** Native select: keyboard and screen-reader support come from the platform. Label it with <Field>. */
export function Select({ options, placeholder, className, ...rest }: SelectProps) {
  return (
    <select className={cn(controlClass, "h-10 pr-8", className)} {...rest}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
