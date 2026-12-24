import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, onSessionExpired, tokenStore, type Me, type Role } from "./api";

interface AuthState {
  user: Me | null;
  /** True while the stored session is being restored on first load. */
  loading: boolean;
  login: (email: string, password: string) => Promise<Me>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(!!tokenStore.access || !!tokenStore.refresh);

  const refreshUser = useCallback(async () => {
    setUser(await api.auth.me());
  }, []);

  useEffect(() => {
    if (!tokenStore.access && !tokenStore.refresh) return;
    api.auth
      .me()
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const off = onSessionExpired(() => setUser(null));
    return () => {
      off();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.auth.login(email, password);
    tokenStore.set(res);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    const refresh = tokenStore.refresh;
    tokenStore.clear();
    setUser(null);
    if (refresh) await api.auth.logout(refresh).catch(() => undefined);
  }, []);

  const value = useMemo<AuthState>(
    () => ({ user, loading, login, logout, refreshUser, hasRole: (...roles) => !!user && roles.includes(user.role) }),
    [user, loading, login, logout, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "Platform admin",
  HR: "HR admin",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
};
