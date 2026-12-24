import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Sidebar, Topbar, cn } from "../design-system";
import { ROLE_LABEL, useAuth } from "../lib/auth";
import { navFor } from "./nav";

const COLLAPSE_KEY = "hrms.sidebarCollapsed";

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0"), [collapsed]);
  // Close the drawer on navigation and move focus to the page heading region.
  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  if (!user) return null;
  const groups = navFor(user.role);
  const canSearchPeople = user.role === "HR" || user.role === "MANAGER";
  const canSearchCompanies = user.role === "SUPER_ADMIN";

  return (
    <div className="min-h-screen bg-bg">
      <a href="#main" className="sr-only z-50 rounded bg-primary px-4 py-2 text-primary-fg focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to main content
      </a>
      <Sidebar
        id="app-sidebar"
        groups={groups}
        brand={user.company?.name ?? "HRMS Platform"}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className={cn("flex min-h-screen flex-col transition-[padding]", collapsed ? "lg:pl-sidebar-collapsed" : "lg:pl-sidebar")}>
        <Topbar
          onOpenMenu={() => setMobileOpen(true)}
          menuOpen={mobileOpen}
          menuControls="app-sidebar-mobile"
          user={{ name: user.name, email: user.email, roleLabel: ROLE_LABEL[user.role], photoUrl: user.employee?.photoUrl }}
          onSearch={
            canSearchPeople
              ? (q) => navigate(`/app/employees?search=${encodeURIComponent(q)}`)
              : canSearchCompanies
                ? (q) => navigate(`/app/companies?search=${encodeURIComponent(q)}`)
                : undefined
          }
          searchPlaceholder={canSearchCompanies ? "Search companies" : "Search employees by name, code or email"}
          onLogout={async () => {
            await logout();
            navigate("/login", { replace: true });
          }}
          showProfileLink={user.role !== "SUPER_ADMIN"}
        />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
