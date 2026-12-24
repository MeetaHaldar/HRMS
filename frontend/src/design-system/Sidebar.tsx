import { NavLink } from "react-router-dom";
import { ChevronsLeft, ChevronsRight, X } from "lucide-react";
import type { NavGroup } from "../layout/nav";
import { cn } from "./cn";

interface SidebarProps {
  id: string;
  groups: NavGroup[];
  brand: string;
  /** Desktop: icon-only rail. */
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** Mobile: off-canvas drawer state. */
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ id, groups, brand, collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  const nav = (compact: boolean) => (
    <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
      {groups.map((g) => (
        <div key={g.label} className="mb-5">
          <p className={cn("mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-fg-muted", compact && "sr-only")}>{g.label}</p>
          <ul className="space-y-0.5">
            {g.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={onCloseMobile}
                  title={compact ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 rounded px-3 py-2 text-sm font-medium focus-ring",
                      compact && "justify-center px-0",
                      isActive ? "bg-primary-soft text-primary" : "text-fg-muted hover:bg-surface-2 hover:text-fg",
                    )
                  }
                >
                  <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className={cn(compact && "sr-only")}>{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  const brandMark = (compact: boolean) => (
    <div className={cn("flex h-topbar items-center gap-2 border-b border-border px-4", compact && "justify-center px-0")}>
      <span className="flex h-8 w-8 items-center justify-center rounded bg-primary text-sm font-bold text-primary-fg" aria-hidden="true">
        HR
      </span>
      <span className={cn("truncate font-semibold text-fg", compact && "sr-only")}>{brand}</span>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside
        id={id}
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border bg-surface transition-[width] lg:flex",
          collapsed ? "w-sidebar-collapsed" : "w-sidebar",
        )}
      >
        {brandMark(collapsed)}
        {nav(collapsed)}
        <div className="border-t border-border p-3">
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            aria-controls={id}
            className={cn("flex w-full items-center gap-3 rounded px-3 py-2 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg focus-ring", collapsed && "justify-center px-0")}
          >
            {collapsed ? <ChevronsRight className="h-5 w-5" aria-hidden="true" /> : <ChevronsLeft className="h-5 w-5" aria-hidden="true" />}
            <span className={cn(collapsed && "sr-only")}>{collapsed ? "Expand sidebar" : "Collapse sidebar"}</span>
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      <div className={cn("fixed inset-0 z-40 lg:hidden", !mobileOpen && "pointer-events-none")} aria-hidden={!mobileOpen}>
        <div className={cn("absolute inset-0 bg-black/50 transition-opacity", mobileOpen ? "opacity-100" : "opacity-0")} onClick={onCloseMobile} />
        <aside
          id={`${id}-mobile`}
          aria-label="Navigation"
          // `inert` keeps the closed drawer out of the tab order.
          {...(!mobileOpen ? { inert: true } : {})}
          className={cn(
            "absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-surface shadow-pop transition-transform",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="relative">
            {brandMark(false)}
            <button type="button" onClick={onCloseMobile} className="absolute right-3 top-3 rounded p-2 text-fg-muted hover:bg-surface-2 focus-ring" aria-label="Close navigation">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {nav(false)}
        </aside>
      </div>
    </>
  );
}
