const locale = navigator.language || "en-IN";

/** Backend dates are UTC midnight for calendar days, so format them in UTC. */
export const formatDate = (iso?: string | null, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  iso ? new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(new Date(iso)) : "—";

export const formatDateTime = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "—";

export const formatTime = (iso?: string | null) =>
  iso ? new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "—";

export const formatMoney = (n?: number | null, currency = "INR") =>
  n === undefined || n === null ? "—" : new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 2 }).format(n);

export const formatMinutes = (m: number) => (m ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : "—");

export const monthName = (month: number, year?: number) =>
  new Intl.DateTimeFormat(locale, { month: "long", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).format(new Date(Date.UTC(year ?? 2000, month - 1, 1)));

export const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");
export const todayString = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const currentMonth = () => todayString().slice(0, 7);
export const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

export const fullName = (e?: { firstName?: string; lastName?: string | null; fullName?: string } | null) =>
  e ? e.fullName || [e.firstName, e.lastName].filter(Boolean).join(" ") : "—";

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

export const titleCase = (s: string) => s.toLowerCase().replace(/(^|_|\s)(\w)/g, (_, sep, c) => (sep ? " " : "") + c.toUpperCase());

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
