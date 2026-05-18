import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";
import { useMemo } from "react";
import { AppShell } from "./components/AppShell";
import { RoleGuard } from "./components/RoleGuard";
import { ToastViewport } from "./components/ToastViewport";
import { AdminArtistsPage, AdminArtworksPage, AdminDashboardPage, AdminOrdersPage, AdminUsersPage } from "./pages/AdminPages";
import { ArtworkDetailPage } from "./pages/ArtworkDetailPage";
import { ArtistArtworksPage, ArtistDashboardPage, ArtistProfilePage } from "./pages/ArtistPages";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import { CartPage } from "./pages/CartPage";
import { BuyerOrdersPage } from "./pages/DashboardPages";
import { MarketplacePage } from "./pages/MarketplacePage";

function createRouter() {
  return createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <MarketplacePage /> },
      { path: "/artworks/:id", element: <ArtworkDetailPage /> },
      { path: "/cart", element: <CartPage /> },
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
      {
        element: <RoleGuard role="buyer" />,
        children: [{ path: "/buyer/orders", element: <BuyerOrdersPage /> }],
      },
      {
        element: <RoleGuard role="artist" />,
        children: [
          { path: "/artist", element: <ArtistDashboardPage /> },
          { path: "/artist/artworks", element: <ArtistArtworksPage /> },
          { path: "/artist/profile", element: <ArtistProfilePage /> },
        ],
      },
      {
        element: <RoleGuard role="admin" />,
        children: [
          { path: "/admin", element: <AdminDashboardPage /> },
          { path: "/admin/artists", element: <AdminArtistsPage /> },
          { path: "/admin/artworks", element: <AdminArtworksPage /> },
          { path: "/admin/orders", element: <AdminOrdersPage /> },
          { path: "/admin/users", element: <AdminUsersPage /> },
        ],
      },
    ],
  },
  ]);
}

export function App() {
  const queryClient = useMemo(() => new QueryClient(), []);
  const router = useMemo(() => createRouter(), []);

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <ToastViewport />
    </QueryClientProvider>
  );
}
