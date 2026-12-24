import { lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Spinner, ToastProvider } from "./design-system";
import { AppShell } from "./layout/AppShell";
import type { Role } from "./lib/api";
import { AuthProvider, useAuth } from "./lib/auth";
import { ThemeProvider } from "./lib/theme";

const Login = lazy(() => import("./pages/auth/Login"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));
const Dashboard = lazy(() => import("./pages/dashboard/Dashboard"));
const EmployeeList = lazy(() => import("./pages/employees/EmployeeList"));
const EmployeeProfile = lazy(() => import("./pages/employees/EmployeeProfile"));
const Departments = lazy(() => import("./pages/Departments"));
const Attendance = lazy(() => import("./pages/attendance/Attendance"));
const Leave = lazy(() => import("./pages/leave/Leave"));
const Approvals = lazy(() => import("./pages/leave/Approvals"));
const Holidays = lazy(() => import("./pages/Holidays"));
const Payroll = lazy(() => import("./pages/payroll/Payroll"));
const SalarySetup = lazy(() => import("./pages/payroll/SalarySetup"));
const MyPayslips = lazy(() => import("./pages/payroll/MyPayslips"));
const PayslipView = lazy(() => import("./pages/payroll/PayslipView"));
const Documents = lazy(() => import("./pages/Documents"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/settings/Settings"));
const Companies = lazy(() => import("./pages/platform/Companies"));
const Plans = lazy(() => import("./pages/platform/Plans"));
const NotFound = lazy(() => import("./pages/NotFound"));

const ALL: Role[] = ["SUPER_ADMIN", "HR", "MANAGER", "EMPLOYEE"];
const STAFF: Role[] = ["HR", "MANAGER", "EMPLOYEE"];

function FullPageSpinner() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-primary">
      <Spinner className="h-8 w-8" label="Loading page" />
    </div>
  );
}

/** Requires a session and one of `roles`; otherwise redirects to login or the dashboard. */
function Guard({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!roles.includes(user.role)) return <Navigate to="/app/dashboard" replace />;
  return <>{children}</>;
}

function PublicOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullPageSpinner />;
  return user ? <Navigate to="/app/dashboard" replace /> : <>{children}</>;
}

const page = (roles: Role[], el: ReactNode) => <Guard roles={roles}>{el}</Guard>;

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<FullPageSpinner />}>
              <Routes>
                <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
                <Route path="/forgot-password" element={<PublicOnly><ForgotPassword /></PublicOnly>} />
                <Route path="/reset-password" element={<PublicOnly><ResetPassword /></PublicOnly>} />

                <Route path="/app" element={page(ALL, <AppShell />)}>
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<Dashboard />} />
                  <Route path="employees" element={page(["HR", "MANAGER"], <EmployeeList />)} />
                  <Route path="employees/:id" element={page(STAFF, <EmployeeProfile />)} />
                  <Route path="departments" element={page(["HR"], <Departments />)} />
                  <Route path="attendance" element={page(STAFF, <Attendance />)} />
                  <Route path="leave" element={page(STAFF, <Leave />)} />
                  <Route path="approvals" element={page(["HR", "MANAGER"], <Approvals />)} />
                  <Route path="holidays" element={page(STAFF, <Holidays />)} />
                  <Route path="payroll" element={page(["HR"], <Payroll />)} />
                  <Route path="salary" element={page(["HR"], <SalarySetup />)} />
                  <Route path="payslips" element={page(STAFF, <MyPayslips />)} />
                  <Route path="payslips/:id" element={page(STAFF, <PayslipView />)} />
                  <Route path="documents" element={page(STAFF, <Documents />)} />
                  <Route path="profile" element={page(STAFF, <Profile />)} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="companies" element={page(["SUPER_ADMIN"], <Companies />)} />
                  <Route path="plans" element={page(["SUPER_ADMIN"], <Plans />)} />
                  <Route path="*" element={<NotFound />} />
                </Route>

                {/* Old URLs from the previous UI keep working. */}
                <Route path="/" element={<Navigate to="/app/dashboard" replace />} />
                {["/SignIn", "/signIn", "/signin"].map((p) => (
                  <Route key={p} path={p} element={<Navigate to="/login" replace />} />
                ))}
                <Route path="/forgotPassword" element={<Navigate to="/forgot-password" replace />} />
                <Route path="/ResetPassword" element={<Navigate to="/reset-password" replace />} />
                <Route path="/CompaniesList" element={<Navigate to="/app/companies" replace />} />
                <Route path="/Subscription" element={<Navigate to="/app/plans" replace />} />
                <Route path="/companyAdmin/*" element={<LegacyRedirect />} />
                <Route path="/employee/*" element={<LegacyRedirect />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

/** Maps paths of the previous UI to their new location. */
const LEGACY: Record<string, string> = {
  companydashboard: "dashboard",
  dashboard: "dashboard",
  employeelist: "employees",
  registeremployee: "employees?new=1",
  documents: "documents",
  holidaylist: "holidays",
  holidays: "holidays",
  department: "departments",
  designation: "departments?tab=designations",
  salarycomponent: "salary",
  salarytemplate: "salary?tab=templates",
  salarylist: "payroll",
  monthlysalarylist: "payroll",
  companyprofile: "settings?tab=company",
  payschedule: "settings?tab=payroll",
  taxdetails: "settings?tab=payroll",
  workshift: "settings?tab=attendance",
  wfhmanager: "settings?tab=attendance",
  regularizationsettings: "settings?tab=attendance",
  leavetype: "leave?tab=types",
  attendanceoverview: "attendance",
  leaveattendanceoverview: "attendance",
  leaverequests: "approvals",
  leaverequest: "approvals",
  wfhrequest: "approvals?tab=wfh",
  regularizarionrequest: "approvals?tab=regularization",
  profile: "profile",
  leaves: "leave",
  "leave-history": "leave",
  wfh: "leave?tab=wfh",
  regularization: "leave?tab=regularization",
  calender: "attendance",
  salarytable: "payslips",
  changepassword: "settings",
  subscriptionplans: "settings?tab=subscription",
  "my-subscriptions": "settings?tab=subscription",
};

function LegacyRedirect() {
  const { pathname } = useLocation();
  const seg = pathname.split("/")[2]?.toLowerCase() ?? "";
  return <Navigate to={`/app/${LEGACY[seg] ?? "dashboard"}`} replace />;
}
