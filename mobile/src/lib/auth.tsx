import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { mutate } from "swr";
import { api, loadToken, setToken, setUnauthorizedHandler } from "./api";
import { unregisterPush } from "./push";
import { disconnectRealtime } from "./realtime";
import type { Me } from "./types";

type AuthState = {
  ready: boolean;
  me: Me | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { firstName: string; lastName: string; email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  completeOnboarding: (data: { avatarUrl?: string | null; city?: string | null; bio?: string | null }) => Promise<void>;
  refresh: () => Promise<void>;
  deleteAccount: (input: { password?: string; confirm?: string }) => Promise<void>;
};
const Ctx = createContext<AuthState | null>(null);

/**
 * Mobile sessions use the same signed JWT as the web, but as a Bearer token kept in SecureStore
 * (the server returns it in the body when the request carries `X-Client: mobile`).
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);

  const refresh = useCallback(async () => {
    try {
      setMe(await api<Me>("/api/me"));
    } catch {
      setMe(null);
    }
  }, []);

  const clear = useCallback(async () => {
    disconnectRealtime();
    await setToken(null);
    setMe(null);
    mutate(() => true, undefined, { revalidate: false }); // drop every cached response
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { clear(); });
    (async () => {
      if (await loadToken()) await refresh();
      setReady(true);
    })();
  }, [refresh, clear]);

  const login = useCallback(async (email: string, password: string) => {
    const r = await api<{ token: string }>("/api/auth/login", "POST", { email, password });
    await setToken(r.token);
    await refresh();
  }, [refresh]);

  const register = useCallback(async (data: { firstName: string; lastName: string; email: string; password: string }) => {
    const r = await api<{ token?: string }>("/api/auth/register", "POST", data);
    if (r.token) await setToken(r.token);
    else await login(data.email, data.password);
    await refresh();
  }, [refresh, login]);

  // the server re-issues the token with the onboarded claim set
  const completeOnboarding = useCallback(async (data: { avatarUrl?: string | null; city?: string | null; bio?: string | null }) => {
    const r = await api<{ token?: string }>("/api/me", "PATCH", { ...data, onboarded: true });
    if (r.token) await setToken(r.token);
    await refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    await unregisterPush().catch(() => {});
    await api("/api/auth/logout", "POST").catch(() => {});
    await clear();
  }, [clear]);

  /** Permanently deletes the account (password, or the word DELETE for Google-only accounts), then signs out locally. */
  const deleteAccount = useCallback(async (input: { password?: string; confirm?: string }) => {
    await api("/api/me", "DELETE", input);
    await clear(); // push tokens & sessions are already gone with the account
  }, [clear]);

  const value = useMemo(() => ({ ready, me, login, register, logout, refresh, completeOnboarding, deleteAccount }), [ready, me, login, register, logout, refresh, completeOnboarding, deleteAccount]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}
