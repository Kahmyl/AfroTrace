import { create } from "zustand";
import { api, type AuthUser, type UserRole } from "./api";

type AuthState = {
  token: string | null;
  user: AuthUser | null;
  setSession: (token: string, user: AuthUser) => void;
  clearSession: () => void;
  canAccessRole: (role: UserRole) => boolean;
};

const storedToken = typeof window !== "undefined" ? window.localStorage.getItem(api.tokenStorageKey) : null;
const storedUser =
  typeof window !== "undefined" && window.localStorage.getItem("afrotrace.auth.user")
    ? JSON.parse(window.localStorage.getItem("afrotrace.auth.user") ?? "null")
    : null;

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
