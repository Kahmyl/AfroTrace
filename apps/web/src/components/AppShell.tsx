import { FileImage, LayoutDashboard, LogOut, PackageCheck, Search, ShoppingCart, Store, Users } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router";
import type { UserRole } from "../lib/api";
import { useAuthStore } from "../lib/auth-store";

function dashboardPath(role?: UserRole) {
  if (role === "buyer") return "/buyer/orders";
  if (role === "artist") return "/artist";
  if (role === "admin") return "/admin";
  return "/";
}

function navItemsFor(role?: UserRole) {
  if (role === "artist") {
    return [
      { to: "/artist", label: "Dashboard", icon: LayoutDashboard },
      { to: "/artist/artworks", label: "Artworks", icon: FileImage },
    ];
  }

  if (role === "admin") {
    return [
      { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { to: "/admin/artists", label: "Artists", icon: Users },
      { to: "/admin/artworks", label: "Artworks", icon: FileImage },
      { to: "/admin/orders", label: "Orders", icon: PackageCheck },
      { to: "/admin/users", label: "Users", icon: Users },
    ];
  }

  const items = [
    { to: "/", label: "Home", icon: Store },
    { to: "/cart", label: "Cart", icon: ShoppingCart },
  ];

  if (role === "buyer") {
    items.push({ to: "/buyer/orders", label: "Orders", icon: LayoutDashboard });
  }

  return items;
}

export function AppShell() {
  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);
  const navItems = navItemsFor(user?.role);
  const logoTarget = dashboardPath(user?.role);
  const isArtist = user?.role === "artist";
  const isAdmin = user?.role === "admin";
  const initials = user ? `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.trim() || user.email.slice(0, 2).toUpperCase() : "";

  return (
    <div className="min-h-screen bg-stone-50 text-zinc-950">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-stone-50/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to={logoTarget} className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid size-8 place-items-center rounded-md bg-emerald-800 text-sm text-white">AT</span>
            <span>AfroTrace</span>
          </Link>

          <nav className="flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
                    isActive ? "bg-white text-zinc-950 shadow-sm ring-1 ring-zinc-200" : "text-zinc-600 hover:bg-white hover:text-zinc-950"
                  }`
                }
              >
                <item.icon size={16} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {!isArtist && !isAdmin ? (
              <Link
                to="/?focus=search"
                aria-label="Search marketplace"
                className="grid size-9 place-items-center rounded-md border border-zinc-200 bg-white text-zinc-700 hover:text-zinc-950"
              >
                <Search size={16} />
              </Link>
            ) : null}
            {isArtist ? (
              <Link
                to="/artist/profile"
                aria-label="Artist profile"
                className="grid size-9 place-items-center rounded-full bg-zinc-950 text-xs font-semibold uppercase text-white ring-1 ring-zinc-200"
              >
                {initials}
              </Link>
            ) : null}
            {user ? (
              <button
                type="button"
                onClick={clearSession}
                className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 hover:text-zinc-950"
              >
                <LogOut size={16} />
                Sign out
              </button>
            ) : (
              <Link className="rounded-md bg-zinc-950 px-3 py-2 text-sm text-white hover:bg-zinc-800" to="/login">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <Outlet />
    </div>
  );
}
