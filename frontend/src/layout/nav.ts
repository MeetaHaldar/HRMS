import {
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  CreditCard,
  FileText,
  FolderOpen,
  House,
  Layers,
  Network,
  Plane,
  Settings,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "../lib/api";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

const STAFF: Role[] = ["HR", "MANAGER", "EMPLOYEE"];

export const NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [{ to: "/app/dashboard", label: "Dashboard", icon: House, roles: ["SUPER_ADMIN", "HR", "MANAGER", "EMPLOYEE"] }],
  },
  {
    label: "Platform",
    items: [
      { to: "/app/companies", label: "Companies", icon: Building2, roles: ["SUPER_ADMIN"] },
      { to: "/app/plans", label: "Plans & subscriptions", icon: CreditCard, roles: ["SUPER_ADMIN"] },
    ],
  },
  {
    label: "People",
    items: [
      { to: "/app/employees", label: "Employees", icon: Users, roles: ["HR", "MANAGER"] },
      { to: "/app/departments", label: "Departments", icon: Network, roles: ["HR"] },
      { to: "/app/documents", label: "Documents", icon: FolderOpen, roles: STAFF },
    ],
  },
  {
    label: "Time",
    items: [
      { to: "/app/attendance", label: "Attendance", icon: CalendarCheck, roles: STAFF },
      { to: "/app/leave", label: "Leave", icon: Plane, roles: STAFF },
      { to: "/app/approvals", label: "Approvals", icon: CheckSquare, roles: ["HR", "MANAGER"] },
      { to: "/app/holidays", label: "Holidays", icon: CalendarDays, roles: STAFF },
    ],
  },
  {
    label: "Pay",
    items: [
      { to: "/app/payroll", label: "Payroll", icon: Wallet, roles: ["HR"] },
      { to: "/app/salary", label: "Salary setup", icon: Layers, roles: ["HR"] },
      { to: "/app/payslips", label: "My payslips", icon: FileText, roles: STAFF },
    ],
  },
  {
    label: "Account",
    items: [
      { to: "/app/profile", label: "My profile", icon: UserRound, roles: STAFF },
      { to: "/app/settings", label: "Settings", icon: Settings, roles: ["SUPER_ADMIN", "HR", "MANAGER", "EMPLOYEE"] },
    ],
  },
];

export const navFor = (role: Role) =>
  NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(role)) })).filter((g) => g.items.length);

// Re-exported for pages that link to the attendance calendar.
export const CalendarIcon = CalendarRange;
