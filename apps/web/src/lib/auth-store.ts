import { create } from "zustand";
import { api, type AuthUser, type UserRole } from "./api";

type AuthState = {
  token: string | null;
  user: AuthUser | null;
  setSession: (token: string, user: AuthUser) => void;
  clearSession: () => void;
  canAccessRole: (role: UserRole) => boolean;
};

function decodeBase64Url(value: string) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
  return window.atob(padded);
}

export function isAuthTokenUsable(token: string | null) {
  if (!token || typeof window === "undefined") return false;

  try {
    const [, payload] = token.split(".");
    if (!payload) return false;
    const decoded = JSON.parse(decodeBase64Url(payload)) as { exp?: number };
    return typeof decoded.exp === "number" && decoded.exp * 1000 > Date.now() + 30_000;
  } catch {
    return false;
  }
}

function readStoredUser() {
  if (typeof window === "undefined") return null;

  try {
    return JSON.parse(window.localStorage.getItem("afrotrace.auth.user") ?? "null") as AuthUser | null;
  } catch {
    return null;
  }
}

const rawStoredToken = typeof window !== "undefined" ? window.localStorage.getItem(api.tokenStorageKey) : null;
const storedToken = isAuthTokenUsable(rawStoredToken) ? rawStoredToken : null;
const storedUser = storedToken ? readStoredUser() : null;

if (typeof window !== "undefined" && rawStoredToken && !storedToken) {
  window.localStorage.removeItem(api.tokenStorageKey);
  window.localStorage.removeItem("afrotrace.auth.user");
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: storedToken,
  user: storedUser,
  setSession: (token, user) => {
    window.localStorage.setItem(api.tokenStorageKey, token);
    window.localStorage.setItem("afrotrace.auth.user", JSON.stringify(user));
    set({ token, user });
  },
  clearSession: () => {
    window.localStorage.removeItem(api.tokenStorageKey);
    window.localStorage.removeItem("afrotrace.auth.user");
    set({ token: null, user: null });
  },
  canAccessRole: (role) => get().user?.role === role,
}));
