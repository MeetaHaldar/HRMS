import { useState } from "react";
import { initials } from "../lib/format";
import { cn } from "./cn";

export function Avatar({ name, src, size = "md" }: { name: string; src?: string | null; size?: "sm" | "md" | "lg" }) {
  const [broken, setBroken] = useState(false);
  const sizes = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-16 w-16 text-lg" };
  if (src && !broken) {
    return <img src={src} alt="" onError={() => setBroken(true)} className={cn("shrink-0 rounded-full object-cover", sizes[size])} />;
  }
  return (
    <span aria-hidden="true" className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary", sizes[size])}>
      {initials(name) || "?"}
    </span>
  );
}

/** Avatar + name (+ secondary line), used in tables and lists. */
export function PersonCell({ name, sub, src }: { name: string; sub?: string; src?: string | null }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={name} src={src} size="sm" />
      <span className="min-w-0">
        <span className="block truncate font-medium text-fg">{name}</span>
        {sub && <span className="block truncate text-xs text-fg-muted">{sub}</span>}
      </span>
    </span>
  );
}
