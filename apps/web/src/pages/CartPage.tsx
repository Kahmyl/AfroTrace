import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { ShoppingBag, ShoppingCart, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import { useAuthStore } from "../lib/auth-store";
import { useCartStore } from "../lib/cart-store";
import { formatMoney, getArtistName, getPrimaryImage } from "../lib/artwork-view";
import { toastError, toastSuccess } from "../lib/toast-store";

export function CartPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const items = useCartStore((state) => state.items);
  const remove = useCartStore((state) => state.remove);
  const clear = useCartStore((state) => state.clear);
  const canCheckout = user?.role === "buyer" && token;
  const subtotal = items.reduce((sum, item) => sum + item.priceAmount, 0);

  const checkout = useMutation({
    mutationFn: () => api.createOrder(token ?? "", items.map((item) => item.id)),
    onSuccess: () => {
      clear();
      toastSuccess("Order created.");
      navigate("/buyer/orders");
    },
    onError: (error) => toastError(error, "Order could not be created."),
  });

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <section className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-md bg-emerald-50 text-emerald-900">
            <ShoppingCart size={20} />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Cart</h1>
            <p className="mt-1 text-sm text-zinc-600">Review artwork before creating an order.</p>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="mt-8 rounded-lg border border-dashed border-zinc-300 bg-stone-50 p-8 text-center">
            <ShoppingBag className="mx-auto text-zinc-500" size={28} />
            <h2 className="mt-3 text-lg font-semibold">Your cart is empty</h2>
            <p className="mt-2 text-sm text-zinc-600">Add artwork from the marketplace when you are ready to buy.</p>
            <Link to="/" className="mt-5 inline-flex rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50">
              Continue browsing
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_280px]">
            <div className="grid gap-3">
              {items.map((artwork) => (
                <article key={artwork.id} className="flex gap-4 rounded-lg border border-zinc-200 p-3">
                  <img src={getPrimaryImage(artwork)} alt={artwork.title} className="size-20 rounded-md object-cover" />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold">{artwork.title}</h2>
                    <p className="text-sm text-zinc-600">{getArtistName(artwork)}</p>
                    <p className="mt-2 text-sm font-medium">{formatMoney(artwork.priceAmount, artwork.priceCurrency)}</p>
                  </div>
                  <button type="button" aria-label={`Remove ${artwork.title}`} onClick={() => remove(artwork.id)} className="grid size-9 place-items-center rounded-md border border-zinc-200 hover:bg-zinc-50">
                    <Trash2 size={16} />
                  </button>
                </article>
              ))}
            </div>
            <aside className="h-fit rounded-lg border border-zinc-200 bg-stone-50 p-4">
              <div className="flex justify-between text-sm">
                <span>Subtotal</span>
                <span className="font-medium">{formatMoney(subtotal, "USD")}</span>
              </div>
              <div className="mt-2 flex justify-between text-sm">
                <span>Platform fee estimate</span>
                <span className="font-medium">{formatMoney(Math.round(subtotal * 0.1), "USD")}</span>
              </div>
              <div className="mt-4 border-t border-zinc-200 pt-4">
                {canCheckout ? (
                  <button
                    type="button"
                    disabled={checkout.isPending}
                    onClick={() => checkout.mutate()}
                    className="w-full rounded-md bg-zinc-950 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                  >
                    {checkout.isPending ? "Creating order" : "Create order"}
                  </button>
                ) : (
                  <Link to="/login" state={{ intendedRole: "buyer", from: "/cart" }} className="block rounded-md bg-zinc-950 px-4 py-2 text-center text-sm font-medium text-white">
                    Sign in to checkout
                  </Link>
                )}
                {checkout.error ? <p className="mt-3 text-sm text-red-700">{checkout.error.message}</p> : null}
              </div>
            </aside>
          </div>
        )}
      </section>
    </main>
  );
}
