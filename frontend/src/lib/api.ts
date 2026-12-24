/**
 * Single typed client for the HRMS backend (/api/v1).
 * - Base URL comes from VITE_API_BASE_URL.
 * - Adds the bearer token, refreshes it once on 401 (single flight) and retries.
 * - Unwraps the { success, data, meta } envelope and throws ApiError otherwise.
 */

const rawBase = import.meta.env.VITE_API_BASE_URL as string | undefined;
if (!rawBase) {
  throw new Error("VITE_API_BASE_URL is not set. Copy frontend/.env.example to frontend/.env.");
}
export const API_BASE_URL = rawBase.replace(/\/+$/, "");

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

export type Role = "SUPER_ADMIN" | "HR" | "MANAGER" | "EMPLOYEE";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type ID = string;
/** "YYYY-MM-DD" */
export type DateString = string;
/** "YYYY-MM" */
export type MonthString = string;

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export interface Paged<T, M = PageMeta> {
  data: T[];
  meta: M;
}
export interface ListParams {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

interface Audited {
  id: ID;
  createdAt: string;
  updatedAt: string;
}

export interface Ref {
  id: ID;
  name: string;
  code?: string;
}
export interface EmployeeRef {
  id: ID;
  code: string;
  firstName: string;
  lastName?: string;
  fullName?: string;
  email?: string;
  photoUrl?: string | null;
}

export interface Company extends Audited {
  name: string;
  subdomain: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  logoUrl?: string | null;
  timezone: string;
  maxEmployees: number;
  isActive: boolean;
  employeeCount?: number;
  subscription?: CompanySubscription | null;
  admins?: User[];
}

export interface User extends Audited {
  name: string;
  email: string;
  role: Role;
  companyId: ID | null;
  employeeId: ID | null;
  isActive: boolean;
  lastLoginAt?: string | null;
}

export interface Me extends User {
  company: Pick<Company, "id" | "name" | "logoUrl" | "subdomain" | "timezone"> | null;
  employee: (EmployeeRef & { designationId?: ID; departmentId?: ID; managerId?: ID }) | null;
}

export interface Employee extends Audited {
  companyId: ID;
  code: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string | null;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
  dateOfBirth?: string | null;
  joinDate: string;
  address?: string | null;
  photoUrl?: string | null;
  departmentId?: Ref | null;
  designationId?: Ref | null;
  managerId?: EmployeeRef | null;
  salaryTemplateId?: { id: ID; name: string; annualCtc: number } | null;
  status: "ACTIVE" | "INACTIVE";
  account?: { id: ID; role: Role; isActive: boolean; lastLoginAt?: string | null; email: string } | null;
}

export interface EmployeeInput {
  code: string;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string | null;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
  dateOfBirth?: DateString | null;
  joinDate: DateString;
  address?: string | null;
  photoUrl?: string | null;
  departmentId?: ID | null;
  designationId?: ID | null;
  managerId?: ID | null;
  salaryTemplateId?: ID | null;
  status?: "ACTIVE" | "INACTIVE";
  account?: { password: string; role?: "EMPLOYEE" | "MANAGER" | "HR" };
}

export interface Department extends Audited {
  name: string;
  code: string;
  description: string;
  employeeCount?: number;
}
export interface Designation extends Audited {
  name: string;
  code: string;
  departmentId?: Ref | null;
}

export interface Holiday extends Audited {
  name: string;
  date: string;
  endDate: string;
  days: number;
}

export interface AttendanceRecord extends Audited {
  employeeId: ID | EmployeeRef;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  status: "PRESENT" | "LATE";
  workMinutes: number;
  regularized: boolean;
}

export type DailyCategory = "all" | "checked_in" | "yet_to_check_in" | "on_leave" | "wfh" | "late";
export interface DailyRow {
  employee: EmployeeRef & { phone?: string | null; departmentId?: Ref | null; designationId?: Ref | null };
  status: "PRESENT" | "LATE" | "ON_LEAVE" | "OFF" | "NOT_CHECKED_IN";
  attendance: AttendanceRecord | null;
  leave: LeaveRequest | null;
  wfh: WfhRequest | null;
}
export interface DailyMeta extends PageMeta {
  date: DateString;
  isWorkingDay: boolean;
  counts: { total: number; checkedIn: number; late: number; onLeave: number; wfh: number; yetToCheckIn: number };
}

export type DayStatus = "PRESENT" | "LATE" | "ABSENT" | "ON_LEAVE" | "WFH" | "HOLIDAY" | "WEEKEND" | "UPCOMING" | "NOT_JOINED";
export interface MonthlyAttendance {
  employee: EmployeeRef;
  month: MonthString;
  days: {
    date: DateString;
    status: DayStatus;
    wfh: boolean;
    checkIn: string | null;
    checkOut: string | null;
    workMinutes: number;
    regularized: boolean;
    leaveType: string | null;
  }[];
  summary: { present: number; late: number; absent: number; onLeave: number; wfh: number; holidays: number; workMinutes: number };
}
export interface AttendanceSummaryDay {
  date: DateString;
  isWorkingDay: boolean;
  isHoliday: boolean;
  present: number;
  late: number;
  onLeave: number;
  wfh: number;
  headcount: number;
}

export interface LeaveType extends Audited {
  name: string;
  isPaid: boolean;
  daysPerYear: number;
  isActive: boolean;
}
export interface LeaveBalance extends Audited {
  employeeId: ID;
  leaveTypeId: Pick<LeaveType, "id" | "name" | "isPaid" | "isActive">;
  year: number;
  allocated: number;
  used: number;
  pending: number;
  available: number;
}
interface WorkflowRequest extends Audited {
  employeeId: EmployeeRef & { managerId?: ID | null };
  reason: string;
  status: RequestStatus;
  decidedBy?: { id: ID; name: string; email: string } | null;
  decidedAt?: string | null;
  decisionNote?: string | null;
}
export interface LeaveRequest extends WorkflowRequest {
  leaveTypeId: Pick<LeaveType, "id" | "name" | "isPaid">;
  startDate: string;
  endDate: string;
  days: number;
}
export interface WfhRequest extends WorkflowRequest {
  startDate: string;
  endDate: string;
  days: number;
}
export interface RegularizationRequest extends WorkflowRequest {
  date: string;
}
export interface Allowance {
  allowed: number;
  approved: number;
  pending: number;
  remaining: number;
}

export type ComponentKind = "EARNING" | "DEDUCTION" | "BENEFIT" | "REIMBURSEMENT";
export type CalculationType = "FIXED" | "PERCENT_OF_CTC" | "PERCENT_OF_BASIC";
export interface SalaryComponent extends Audited {
  kind: ComponentKind;
  name: string;
  code: string;
  nameInPayslip?: string | null;
  category?: string | null;
  calculationType: CalculationType;
  value: number;
  isBasic: boolean;
  showInPayslip: boolean;
  employerContribution: boolean;
  isActive: boolean;
}
export type SalaryComponentInput = Omit<SalaryComponent, keyof Audited | "isBasic" | "showInPayslip" | "employerContribution" | "isActive"> &
  Partial<Pick<SalaryComponent, "isBasic" | "showInPayslip" | "employerContribution" | "isActive">>;

export interface PayLine {
  componentId: ID | null;
  name: string;
  amount: number;
}
export interface Breakdown {
  monthlyCtc: number;
  earnings: PayLine[];
  deductions: PayLine[];
  benefits: PayLine[];
  reimbursements: PayLine[];
  grossEarnings: number;
  totalDeductions: number;
  totalBenefits: number;
  totalReimbursements: number;
  overAllocatedBy: number;
  netPay: number;
}
export interface SalaryTemplate extends Audited {
  name: string;
  description: string;
  annualCtc: number;
  componentIds: ID[];
  isActive: boolean;
  employeeCount?: number;
}
export interface SalaryTemplateDetail extends Omit<SalaryTemplate, "componentIds"> {
  components: SalaryComponent[];
  breakdown: Breakdown;
}
export interface SalaryTemplateInput {
  name: string;
  description?: string;
  annualCtc: number;
  componentIds: ID[];
}

export interface Payslip extends Audited {
  employeeId: EmployeeRef & { departmentId?: Ref | null; designationId?: Ref | null; joinDate?: string };
  year: number;
  month: number;
  templateName: string | null;
  annualCtc: number;
  monthlyCtc: number;
  daysInMonth: number;
  lopDays: number;
  earnings: PayLine[];
  deductions: PayLine[];
  benefits: PayLine[];
  reimbursements: PayLine[];
  grossEarnings: number;
  totalDeductions: number;
  totalReimbursements: number;
  lopDeduction: number;
  netPay: number;
  status: "GENERATED" | "PAID";
  company?: Pick<Company, "id" | "name" | "address" | "city" | "country" | "logoUrl" | "email" | "phone">;
}
export interface PayrollMonth {
  month: number;
  gross: number;
  net: number;
  deductions: number;
  payslips: number;
}

export interface Settings extends Audited {
  workShift: { startTime: string; endTime: string; graceMinutes: number; workingDays: number[] };
  wfh: { allowedDaysPerMonth: number; carryForward: boolean };
  regularization: { allowedPerMonth: number };
  paySchedule: { frequency: "MONTHLY"; payDay: "LAST_WORKING_DAY" | "FIRST_DAY"; firstPayMonth: number | null; firstPayYear: number | null };
  tax: {
    pan: string | null;
    tan: string | null;
    tdsCircleCode: string | null;
    paymentFrequency: "MONTHLY";
    deductorType: "EMPLOYEE" | "NON_EMPLOYEE" | null;
    deductorEmployeeId: ID | null;
    deductorName: string | null;
    deductorFatherName: string | null;
  };
}
export type Policies = Pick<Settings, "workShift" | "wfh" | "regularization">;

export interface Folder extends Audited {
  name: string;
  description: string;
  scope: "ORG" | "EMPLOYEE";
  employeeId?: EmployeeRef | null;
  fileCount?: number;
  deletedAt?: string | null;
}
export interface DocFile extends Audited {
  folderId: ID;
  employeeId?: ID | null;
  name: string;
  url: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  deletedAt?: string | null;
}

export interface Plan extends Audited {
  title: string;
  description: string;
  maxEmployees: number;
  price: number;
  discountPercent: number;
  duration: "MONTHLY" | "YEARLY";
  isActive: boolean;
  finalPrice: number;
}
export type PlanInput = Pick<Plan, "title" | "description" | "maxEmployees" | "price" | "discountPercent" | "duration" | "isActive">;
export interface CompanySubscription extends Audited {
  companyId: ID | Pick<Company, "id" | "name" | "subdomain" | "email">;
  planId: ID;
  planTitle: string;
  startDate: string;
  endDate: string;
  amount: number;
  maxEmployees: number;
  status: "ACTIVE" | "CANCELLED";
}

export interface DashboardStats {
  date: DateString;
  headcount: { total: number; newJoinersLast30Days: number; byDepartment: { departmentId: ID | null; name: string; count: number }[] };
  attendanceToday: { present: number; late: number; checkedIn: number; onLeave: number; wfh: number; notCheckedIn: number; rate: number };
  pending: { leave: number; wfh: number; regularization: number };
  pendingLeaves: LeaveRequest[];
  upcomingBirthdays: { employeeId: ID; name: string; code: string; photoUrl: string | null; date: DateString; inDays: number }[];
  upcomingHolidays: Holiday[];
  payroll: { year: number; month: number; totalNet: number; payslips: number } | null;
}
export interface MyDashboard {
  date: DateString;
  today: AttendanceRecord | null;
  pending: { leave: number; wfh: number };
  upcomingHolidays: Holiday[];
  lastPayslip: Pick<Payslip, "id" | "year" | "month" | "netPay" | "status"> | null;
}
export interface PlatformStats {
  companies: number;
  activeCompanies: number;
  users: number;
  activeSubscriptions: number;
  totalRevenue: number;
  expiringSoon: CompanySubscription[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: string;
}
export interface LoginResult extends AuthTokens {
  user: Me;
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: { path: string; message: string }[] | unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
  /** Field-level validation messages keyed by field path. */
  get fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    return Object.fromEntries((this.details as { path: string; message: string }[]).map((d) => [d.path, d.message]));
  }
}

const ACCESS_KEY = "hrms.accessToken";
const REFRESH_KEY = "hrms.refreshToken";

export const tokenStore = {
  get access() {
    return localStorage.getItem(ACCESS_KEY);
  },
  get refresh() {
    return localStorage.getItem(REFRESH_KEY);
  },
  set(tokens: Pick<AuthTokens, "accessToken" | "refreshToken">) {
    localStorage.setItem(ACCESS_KEY, tokens.accessToken);
    localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

type Listener = () => void;
const sessionListeners = new Set<Listener>();
/** Called when the session ends (refresh failed); the auth provider redirects to login. */
export const onSessionExpired = (fn: Listener) => {
  sessionListeners.add(fn);
  return () => sessionListeners.delete(fn);
};

type Query = Record<string, string | number | boolean | null | undefined>;

function buildUrl(path: string, query?: Query) {
  const url = new URL(`${API_BASE_URL}${path}`, window.location.origin);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  return url.toString();
}

let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const refreshToken = tokenStore.refresh;
  if (!refreshToken) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(buildUrl("/auth/refresh"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      const body = await res.json();
      tokenStore.set(body.data);
      return true;
    } catch {
      return false;
    } finally {
      // Let concurrent callers share this attempt, then allow future refreshes.
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

interface RequestOptions {
  query?: Query;
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
}

async function request<T>(method: string, path: string, opts: RequestOptions = {}, retried = false): Promise<{ data: T; meta?: unknown }> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const useAuth = opts.auth !== false;
  if (useAuth && tokenStore.access) headers.Authorization = `Bearer ${tokenStore.access}`;

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError(0, "NETWORK_ERROR", "Cannot reach the server. Check your connection and try again.");
  }

  if (res.status === 401 && useAuth && !retried && tokenStore.refresh) {
    if (await refreshTokens()) return request<T>(method, path, opts, true);
    tokenStore.clear();
    sessionListeners.forEach((fn) => fn());
  }

  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) {
    const e = body?.error;
    throw new ApiError(res.status, e?.code ?? "HTTP_ERROR", e?.message ?? `Request failed (${res.status})`, e?.details);
  }
  return body;
}

const get = async <T>(path: string, query?: Query, signal?: AbortSignal) => (await request<T>("GET", path, { query, signal })).data;
const list = async <T, M = PageMeta>(path: string, query?: Query, signal?: AbortSignal): Promise<Paged<T, M>> => {
  const r = await request<T[]>("GET", path, { query, signal });
  return { data: r.data, meta: r.meta as M };
};
const post = async <T>(path: string, body: unknown = {}) => (await request<T>("POST", path, { body })).data;
const patch = async <T>(path: string, body: unknown) => (await request<T>("PATCH", path, { body })).data;
const put = async <T>(path: string, body: unknown) => (await request<T>("PUT", path, { body })).data;
const del = async <T = { id: ID }>(path: string) => (await request<T>("DELETE", path)).data;

type L<P = object> = ListParams & P;
const q = (p?: object) => p as Query | undefined;

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

export const api = {
  auth: {
    login: (email: string, password: string) => request<LoginResult>("POST", "/auth/login", { body: { email, password }, auth: false }).then((r) => r.data),
    logout: (refreshToken: string) => request<{ message: string }>("POST", "/auth/logout", { body: { refreshToken }, auth: false }).then((r) => r.data),
    forgotPassword: (email: string) => request<{ message: string }>("POST", "/auth/forgot-password", { body: { email }, auth: false }).then((r) => r.data),
    resetPassword: (token: string, password: string) =>
      request<{ message: string }>("POST", "/auth/reset-password", { body: { token, password }, auth: false }).then((r) => r.data),
    changePassword: (currentPassword: string, newPassword: string) => post<{ message: string }>("/auth/change-password", { currentPassword, newPassword }),
    me: () => get<Me>("/auth/me"),
  },

  companies: {
    mine: () => get<Company>("/companies/me"),
    updateMine: (body: Partial<Company>) => patch<Company>("/companies/me", body),
    list: (p?: L<{ search?: string; isActive?: boolean }>) => list<Company>("/companies", q(p)),
    get: (id: ID) => get<Company>(`/companies/${id}`),
    create: (body: Partial<Company> & { admin: { name: string; email: string; password: string } }) => post<Company>("/companies", body),
    update: (id: ID, body: Partial<Company>) => patch<Company>(`/companies/${id}`, body),
    deactivate: (id: ID) => del<Company>(`/companies/${id}`),
  },

  subscriptions: {
    plans: (p?: L<{ duration?: "MONTHLY" | "YEARLY"; isActive?: boolean }>) => list<Plan>("/subscriptions/plans", q(p)),
    createPlan: (body: PlanInput) => post<Plan>("/subscriptions/plans", body),
    updatePlan: (id: ID, body: Partial<PlanInput>) => patch<Plan>(`/subscriptions/plans/${id}`, body),
    deletePlan: (id: ID) => del<{ id: ID; retired?: boolean; deleted?: boolean }>(`/subscriptions/plans/${id}`),
    list: (p?: L<{ companyId?: ID; active?: boolean; search?: string }>) => list<CompanySubscription>("/subscriptions", q(p)),
    assign: (body: { companyId: ID; planId: ID; startDate?: DateString }) => post<CompanySubscription>("/subscriptions", body),
    cancel: (id: ID) => post<CompanySubscription>(`/subscriptions/${id}/cancel`),
    mine: (p?: ListParams) => list<CompanySubscription>("/subscriptions/me", q(p)),
  },

  users: {
    list: (p?: L<{ role?: Role; isActive?: boolean; search?: string; companyId?: ID }>) => list<User>("/users", q(p)),
    create: (body: { name: string; email: string; password: string; role: Role; employeeId?: ID; companyId?: ID }) => post<User>("/users", body),
    update: (id: ID, body: { name?: string; role?: Role; isActive?: boolean }) => patch<User>(`/users/${id}`, body),
  },

  departments: {
    list: (p?: L<{ search?: string }>) => list<Department>("/departments", q(p)),
    create: (body: { name: string; code: string; description?: string }) => post<Department>("/departments", body),
    update: (id: ID, body: Partial<{ name: string; code: string; description: string }>) => patch<Department>(`/departments/${id}`, body),
    remove: (id: ID) => del(`/departments/${id}`),
  },
  designations: {
    list: (p?: L<{ search?: string; departmentId?: ID }>) => list<Designation>("/designations", q(p)),
    create: (body: { name: string; code: string; departmentId?: ID | null }) => post<Designation>("/designations", body),
    update: (id: ID, body: Partial<{ name: string; code: string; departmentId: ID | null }>) => patch<Designation>(`/designations/${id}`, body),
    remove: (id: ID) => del(`/designations/${id}`),
  },

  employees: {
    list: (
      p?: L<{ search?: string; departmentId?: ID; designationId?: ID; managerId?: ID; salaryTemplateId?: ID; status?: "ACTIVE" | "INACTIVE"; hasSalaryTemplate?: boolean }>,
    ) => list<Employee>("/employees", q(p)),
    get: (id: ID) => get<Employee>(`/employees/${id}`),
    me: () => get<Employee>("/employees/me"),
    create: (body: EmployeeInput) => post<Employee>("/employees", body),
    update: (id: ID, body: Partial<EmployeeInput>) => patch<Employee>(`/employees/${id}`, body),
    updateMe: (body: { phone?: string | null; address?: string | null; photoUrl?: string | null }) => patch<Employee>("/employees/me", body),
    remove: (id: ID) => del<{ id: ID; deletedAt: string }>(`/employees/${id}`),
    reports: (id: ID, all = false) => get<Employee[]>(`/employees/${id}/reports`, { all: all || undefined }),
    documents: (id: ID) => get<DocFile[]>(`/employees/${id}/documents`),
  },

  holidays: {
    list: (p?: L<{ year?: number; from?: DateString; to?: DateString; upcoming?: boolean }>) => list<Holiday>("/holidays", q(p)),
    create: (body: { name: string; date: DateString; days?: number }) => post<Holiday>("/holidays", body),
    update: (id: ID, body: Partial<{ name: string; date: DateString; days: number }>) => patch<Holiday>(`/holidays/${id}`, body),
    remove: (id: ID) => del(`/holidays/${id}`),
  },

  settings: {
    get: () => get<Settings>("/settings"),
    policies: () => get<Policies>("/settings/policies"),
    workShift: (body: Settings["workShift"]) => put<Settings>("/settings/work-shift", body),
    wfh: (body: Settings["wfh"]) => put<Settings>("/settings/wfh", body),
    regularization: (body: Settings["regularization"]) => put<Settings>("/settings/regularization", body),
    paySchedule: (body: { payDay: Settings["paySchedule"]["payDay"]; firstPayMonth: number; firstPayYear: number }) => put<Settings>("/settings/pay-schedule", body),
    tax: (body: Partial<Omit<Settings["tax"], "paymentFrequency">>) => put<Settings>("/settings/tax", body),
  },

  attendance: {
    checkIn: () => post<AttendanceRecord>("/attendance/check-in"),
    checkOut: () => post<AttendanceRecord>("/attendance/check-out"),
    today: () => get<{ date: DateString; record: AttendanceRecord | null }>("/attendance/today"),
    list: (p?: L<{ employeeId?: ID; from?: DateString; to?: DateString; status?: "PRESENT" | "LATE" }>) => list<AttendanceRecord>("/attendance", q(p)),
    daily: (p: { date?: DateString; category?: DailyCategory; search?: string; departmentId?: ID; page?: number; pageSize?: number }) =>
      list<DailyRow, DailyMeta>("/attendance/daily", q(p)),
    monthly: (month: MonthString, employeeId?: ID) => get<MonthlyAttendance>("/attendance/monthly", { month, employeeId }),
    summary: (month: MonthString) => get<AttendanceSummaryDay[]>("/attendance/summary", { month }),
  },

  leave: {
    types: (p?: L<{ isActive?: boolean }>) => list<LeaveType>("/leave/types", q(p)),
    createType: (body: { name: string; isPaid?: boolean; daysPerYear: number; isActive?: boolean }) => post<LeaveType>("/leave/types", body),
    updateType: (id: ID, body: Partial<{ name: string; isPaid: boolean; daysPerYear: number; isActive: boolean }>) => patch<LeaveType>(`/leave/types/${id}`, body),
    deleteType: (id: ID) => del<{ id: ID; deleted?: boolean; deactivated?: boolean }>(`/leave/types/${id}`),
    balances: (p?: { employeeId?: ID; year?: number }) => get<LeaveBalance[]>("/leave/balances", q(p)),
    adjustBalance: (id: ID, allocated: number) => patch<LeaveBalance>(`/leave/balances/${id}`, { allocated }),
    apply: (body: { leaveTypeId: ID; startDate: DateString; endDate: DateString; reason: string }) => post<LeaveRequest>("/leave/requests", body),
    requests: (p?: L<{ status?: RequestStatus; employeeId?: ID; leaveTypeId?: ID; from?: DateString; to?: DateString; actionable?: boolean }>) =>
      list<LeaveRequest>("/leave/requests", q(p)),
    approve: (id: ID, note?: string) => post<LeaveRequest>(`/leave/requests/${id}/approve`, note ? { note } : {}),
    reject: (id: ID, note?: string) => post<LeaveRequest>(`/leave/requests/${id}/reject`, note ? { note } : {}),
    cancel: (id: ID) => post<LeaveRequest>(`/leave/requests/${id}/cancel`),
  },

  wfh: {
    apply: (body: { startDate: DateString; endDate: DateString; reason: string }) => post<WfhRequest>("/wfh", body),
    list: (p?: L<{ status?: RequestStatus; employeeId?: ID; from?: DateString; to?: DateString; actionable?: boolean }>) => list<WfhRequest>("/wfh", q(p)),
    summary: (month: MonthString, employeeId?: ID) => get<Allowance>("/wfh/summary", { month, employeeId }),
    approve: (id: ID, note?: string) => post<WfhRequest>(`/wfh/${id}/approve`, note ? { note } : {}),
    reject: (id: ID, note?: string) => post<WfhRequest>(`/wfh/${id}/reject`, note ? { note } : {}),
    cancel: (id: ID) => post<WfhRequest>(`/wfh/${id}/cancel`),
  },

  regularization: {
    apply: (body: { date: DateString; reason: string }) => post<RegularizationRequest>("/regularization", body),
    list: (p?: L<{ status?: RequestStatus; employeeId?: ID; month?: MonthString; actionable?: boolean }>) =>
      list<RegularizationRequest>("/regularization", q(p)),
    eligible: (month: MonthString) => get<{ date: DateString; status: "LATE" | "ABSENT"; checkIn: string | null }[]>("/regularization/eligible", { month }),
    summary: (month: MonthString) => get<Allowance>("/regularization/summary", { month }),
    approve: (id: ID, note?: string) => post<RegularizationRequest>(`/regularization/${id}/approve`, note ? { note } : {}),
    reject: (id: ID, note?: string) => post<RegularizationRequest>(`/regularization/${id}/reject`, note ? { note } : {}),
    cancel: (id: ID) => post<RegularizationRequest>(`/regularization/${id}/cancel`),
  },

  salary: {
    components: (p?: L<{ kind?: ComponentKind; isActive?: boolean; search?: string }>) => list<SalaryComponent>("/salary/components", q(p)),
    createComponent: (body: SalaryComponentInput) => post<SalaryComponent>("/salary/components", body),
    updateComponent: (id: ID, body: Partial<SalaryComponentInput>) => patch<SalaryComponent>(`/salary/components/${id}`, body),
    deleteComponent: (id: ID) => del(`/salary/components/${id}`),
    templates: (p?: L<{ search?: string; isActive?: boolean }>) => list<SalaryTemplate>("/salary/templates", q(p)),
    template: (id: ID) => get<SalaryTemplateDetail>(`/salary/templates/${id}`),
    createTemplate: (body: SalaryTemplateInput) => post<SalaryTemplateDetail>("/salary/templates", body),
    updateTemplate: (id: ID, body: Partial<SalaryTemplateInput & { isActive: boolean }>) => patch<SalaryTemplateDetail>(`/salary/templates/${id}`, body),
    deleteTemplate: (id: ID) => del(`/salary/templates/${id}`),
  },

  payroll: {
    generate: (body: { month: MonthString; employeeIds?: ID[]; regenerate?: boolean }) =>
      post<{ month: MonthString; generated: number; skipped: { employeeId: ID; reason: string }[] }>("/payroll/payslips/generate", body),
    markPaid: (body: { month: MonthString; employeeIds?: ID[] }) => post<{ updated: number }>("/payroll/payslips/mark-paid", body),
    payslips: (p?: L<{ month?: MonthString; year?: number; employeeId?: ID; status?: "GENERATED" | "PAID" }>) => list<Payslip>("/payroll/payslips", q(p)),
    payslip: (id: ID) => get<Payslip>(`/payroll/payslips/${id}`),
    summary: (year: number) => get<PayrollMonth[]>("/payroll/summary", { year }),
  },

  documents: {
    folders: (p?: L<{ scope?: "ORG" | "EMPLOYEE"; employeeId?: ID; search?: string }>) => list<Folder>("/documents/folders", q(p)),
    createFolder: (body: { name: string; description?: string; scope: "ORG" | "EMPLOYEE"; employeeId?: ID }) => post<Folder>("/documents/folders", body),
    updateFolder: (id: ID, body: { name?: string; description?: string }) => patch<Folder>(`/documents/folders/${id}`, body),
    files: (p?: L<{ folderId?: ID; search?: string }>) => list<DocFile>("/documents/files", q(p)),
    createFile: (body: { folderId: ID; name: string; url: string; mimeType?: string; sizeBytes?: number }) => post<DocFile>("/documents/files", body),
    updateFile: (id: ID, body: Partial<{ name: string; url: string; folderId: ID }>) => patch<DocFile>(`/documents/files/${id}`, body),
    trash: () => get<{ folders: Folder[]; files: DocFile[] }>("/documents/trash"),
    moveToTrash: (type: "folder" | "file", id: ID) => post("/documents/trash", { type, id }),
    restore: (type: "folder" | "file", id: ID) => post("/documents/trash/restore", { type, id }),
    purge: (type: "folder" | "file", id: ID) => post("/documents/trash/purge", { type, id }),
  },

  dashboard: {
    stats: () => get<DashboardStats>("/dashboard/stats"),
    me: () => get<MyDashboard>("/dashboard/me"),
    platform: () => get<PlatformStats>("/dashboard/platform"),
  },
};
