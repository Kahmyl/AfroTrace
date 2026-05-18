import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "./App";
import type { ApiArtwork, AuthUser } from "./lib/api";
import { useAuthStore } from "./lib/auth-store";
import { useCartStore } from "./lib/cart-store";

const buyer: AuthUser = {
  id: "buyer-1",
  email: "buyer@example.com",
  firstName: "Buyer",
  lastName: "One",
  role: "buyer",
  status: "active",
};

const artwork: ApiArtwork = {
  id: "artwork-1",
  title: "Bronze Head Study",
  description: "Reviewed artwork",
  culture: "Yoruba",
  originRegion: "Ife",
  priceAmount: 120000,
  priceCurrency: "USD",
  status: "listed",
  createdAt: "2026-05-17T00:00:00.000Z",
  media: [{ id: "media-1", secureUrl: "https://example.com/artwork.jpg", isPrimary: true }],
  categoryMaps: [{ category: { id: "category-1", name: "Sculpture" } }],
};

const admin: AuthUser = {
  id: "admin-1",
  email: "admin@example.com",
  role: "admin",
  status: "active",
};

function testJwt(exp: number) {
  return `header.${window.btoa(JSON.stringify({ exp })).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")}.signature`;
}

function renderAt(path: string) {
  window.history.pushState({}, "", path);
  return render(<App />);
}

describe("App", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useAuthStore.setState({ token: null, user: null });
    useCartStore.setState({ items: [] });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the public marketplace shell", () => {
    renderAt("/");

    expect(screen.getByText("AfroTrace")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Discover African art with operational provenance." })).toBeTruthy();
    expect(screen.getByRole("link", { name: /home/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /cart/i })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /orders/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /dashboard/i })).toBeNull();
  });

  it("keeps checkout behind buyer authentication", () => {
    useCartStore.setState({ items: [artwork] });

    renderAt("/cart");

    expect(screen.getByRole("heading", { name: "Cart" })).toBeTruthy();
    expect(screen.getByText("Bronze Head Study")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sign in to checkout" })).toBeTruthy();
  });

  it("does not expose public admin registration", () => {
    renderAt("/register");

    expect(screen.getByRole("heading", { name: "Create an account" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Buyer" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Artist" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Admin" })).toBeNull();
  });

  it("shows buyer orders only to authenticated buyers", () => {
    useAuthStore.setState({ token: "buyer-token", user: buyer });

    renderAt("/");

    expect(screen.getByRole("link", { name: /orders/i })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /dashboard/i })).toBeNull();
  });

  it("treats expired admin tokens as signed out before loading admin data", () => {
    useAuthStore.setState({ token: testJwt(1), user: admin });

    renderAt("/admin");

    expect(screen.getByRole("heading", { name: "Sign in to AfroTrace" })).toBeTruthy();
  });
});
