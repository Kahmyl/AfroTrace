import { create } from "zustand";
import type { ApiArtwork } from "./api";

type CartState = {
  items: ApiArtwork[];
  add: (artwork: ApiArtwork) => void;
  remove: (artworkId: string) => void;
  clear: () => void;
};

const storedItems =
  typeof window !== "undefined" && window.localStorage.getItem("afrotrace.cart")
    ? JSON.parse(window.localStorage.getItem("afrotrace.cart") ?? "[]")
    : [];

function persist(items: ApiArtwork[]) {
  window.localStorage.setItem("afrotrace.cart", JSON.stringify(items));
}

export const useCartStore = create<CartState>((set) => ({
  items: storedItems,
  add: (artwork) =>
    set((state) => {
      const items = state.items.some((item) => item.id === artwork.id) ? state.items : [...state.items, artwork];
      persist(items);
      return { items };
    }),
  remove: (artworkId) =>
    set((state) => {
      const items = state.items.filter((item) => item.id !== artworkId);
      persist(items);
      return { items };
    }),
  clear: () => {
    persist([]);
    set({ items: [] });
  },
}));
