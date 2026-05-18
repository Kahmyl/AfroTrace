import { Navigate, Outlet, useLocation } from "react-router";
import type { UserRole } from "../lib/api";
import { useAuthStore } from "../lib/auth-store";

export function RoleGuard({ role }: { role: UserRole }) {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname, intendedRole: role }} />;
  }

  if (user.role !== role) {
    return <Navigate to={`/${user.role === "buyer" ? "buyer/orders" : user.role}`} replace />;
  }

  return <Outlet />;
}
