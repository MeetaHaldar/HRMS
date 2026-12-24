import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, LogOut, Menu, Monitor, Moon, Search, Settings, Sun, UserRound } from "lucide-react";
import { useTheme, type ThemePreference } from "../lib/theme";
import { Avatar } from "./Avatar";
import { cn } from "./cn";

interface TopbarProps {
  onOpenMenu: () => void;
  menuOpen: boolean;
  menuControls: string;
  user: { name: string; email: string; roleLabel: string; photoUrl?: string | null };
  onSearch?: (q: string) => void;
  searchPlaceholder?: string;
  onLogout: () => void;
  showProfileLink: boolean;
  left?: ReactNode;
}

export function Topbar({ onOpenMenu, menuOpen, menuControls, user, onSearch, searchPlaceholder, onLogout, showProfileLink, left }: TopbarProps) {
  const [q, setQ] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) onSearch?.(q.trim());
  };
  return (
    <header className="sticky top-0 z-20 flex h-topbar items-center gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur sm:px-6">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-expanded={menuOpen}
        aria-controls={menuControls}
        className="rounded p-2 text-fg-muted hover:bg-surface-2 focus-ring lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      {left}
      {onSearch && (
        <form role="search" onSubmit={submit} className="relative min-w-0 max-w-md flex-1">
          <label htmlFor="global-search" className="sr-only">
            Search
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden="true" />
          <input
            id="global-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={searchPlaceholder ?? "Search"}
            className="h-10 w-full rounded border border-border-strong bg-surface pl-9 pr-3 text-sm text-fg placeholder:text-fg-muted focus-ring"
          />
        </form>
      )}
      <div className="ml-auto flex items-center gap-1">
        <ThemeMenu />
        <ProfileMenu user={user} onLogout={onLogout} showProfileLink={showProfileLink} />
      </div>
    </header>
  );
}

/** Menu-button pattern: Enter/Space/ArrowDown open; arrows move; Escape closes and returns focus. */
function useMenu(count: number) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLElement | null)[]>([]);
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    items.current[0]?.focus();
    const onDoc = (e: MouseEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const close = (focusButton = true) => {
    setOpen(false);
    if (focusButton) button.current?.focus();
  };
  const onMenuKey = (e: KeyboardEvent) => {
    const i = items.current.findIndex((el) => el === document.activeElement);
    const go = (n: number) => {
      e.preventDefault();
      items.current[(n + count) % count]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(count - 1);
    else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") setOpen(false);
  };
  const onButtonKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
    }
  };
  return { open, setOpen, button, items, wrapper, close, onMenuKey, onButtonKey };
}

const menuItemClass = "flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm text-fg hover:bg-surface-2 focus:bg-surface-2 focus:outline-none";

function ProfileMenu({ user, onLogout, showProfileLink }: Pick<TopbarProps, "user" | "onLogout" | "showProfileLink">) {
  const count = showProfileLink ? 3 : 2;
  const m = useMenu(count);
  const menuId = useId();
  let idx = 0;
  const ref = () => {
    const i = idx++;
    return (el: HTMLElement | null) => {
      m.items.current[i] = el;
    };
  };
  return (
    <div ref={m.wrapper} className="relative">
      <button
        ref={m.button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={m.open}
        aria-controls={menuId}
        onClick={() => m.setOpen(!m.open)}
        onKeyDown={m.onButtonKey}
        className="flex items-center gap-2 rounded p-1.5 hover:bg-surface-2 focus-ring"
      >
        <Avatar name={user.name} src={user.photoUrl} size="sm" />
        <span className="hidden text-left sm:block">
          <span className="block text-sm font-medium leading-tight text-fg">{user.name}</span>
          <span className="block text-xs leading-tight text-fg-muted">{user.roleLabel}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-fg-muted sm:block" aria-hidden="true" />
        <span className="sr-only sm:hidden">Account menu for {user.name}</span>
      </button>
      {m.open && (
        <div id={menuId} role="menu" aria-label="Account" onKeyDown={m.onMenuKey} className="absolute right-0 mt-2 w-60 rounded-lg border border-border bg-surface p-1 shadow-pop">
          <div className="border-b border-border px-3 py-2" role="none">
            <p className="truncate text-sm font-medium text-fg">{user.name}</p>
            <p className="truncate text-xs text-fg-muted">{user.email}</p>
          </div>
          {showProfileLink && (
            <Link ref={ref()} role="menuitem" tabIndex={-1} to="/app/profile" onClick={() => m.close(false)} className={menuItemClass}>
              <UserRound className="h-4 w-4" aria-hidden="true" /> My profile
            </Link>
          )}
          <Link ref={ref()} role="menuitem" tabIndex={-1} to="/app/settings" onClick={() => m.close(false)} className={menuItemClass}>
            <Settings className="h-4 w-4" aria-hidden="true" /> Settings
          </Link>
          <button ref={ref()} role="menuitem" tabIndex={-1} type="button" onClick={onLogout} className={cn(menuItemClass, "text-danger")}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function ThemeMenu() {
  const { preference, resolved, setPreference } = useTheme();
  const m = useMenu(3);
  const menuId = useId();
  const options: { id: ThemePreference; label: string; icon: typeof Sun }[] = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "System", icon: Monitor },
  ];
  const Current = resolved === "dark" ? Moon : Sun;
  return (
    <div ref={m.wrapper} className="relative">
      <button
        ref={m.button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={m.open}
        aria-controls={menuId}
        onClick={() => m.setOpen(!m.open)}
        onKeyDown={m.onButtonKey}
        className="rounded p-2 text-fg-muted hover:bg-surface-2 hover:text-fg focus-ring"
        aria-label={`Theme: ${preference}`}
      >
        <Current className="h-5 w-5" aria-hidden="true" />
      </button>
      {m.open && (
        <div id={menuId} role="menu" aria-label="Theme" onKeyDown={m.onMenuKey} className="absolute right-0 mt-2 w-40 rounded-lg border border-border bg-surface p-1 shadow-pop">
          {options.map((o, i) => (
            <button
              key={o.id}
              ref={(el) => {
                m.items.current[i] = el;
              }}
              role="menuitemradio"
              aria-checked={preference === o.id}
              tabIndex={-1}
              type="button"
              onClick={() => {
                setPreference(o.id);
                m.close();
              }}
              className={cn(menuItemClass, preference === o.id && "font-semibold text-primary")}
            >
              <o.icon className="h-4 w-4" aria-hidden="true" /> {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
