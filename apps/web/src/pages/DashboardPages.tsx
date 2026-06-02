import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { api, type ApiOrder, type ApiPaymentIntent } from "../lib/api";
import { useAuthStore } from "../lib/auth-store";
import { formatMoney } from "../lib/artwork-view";
import { toastError, toastSuccess } from "../lib/toast-store";

export function BuyerOrdersPage() {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const orders = useQuery({ queryKey: ["orders", "me"], queryFn: () => api.myOrders(token ?? ""), enabled: Boolean(token) });
  const [checkout, setCheckout] = useState<{ order: ApiOrder; intent: ApiPaymentIntent } | null>(null);
  const intent = useMutation({
    mutationFn: (order: ApiOrder) => api.createPaymentIntent(token ?? "", order.id).then((paymentIntent) => ({ order, paymentIntent })),
    onSuccess: () => {
      return undefined;
    },
    onError: () => undefined,
  });
  const startCheckout = (order: ApiOrder) => {
    intent.mutate(order, {
      onSuccess: ({ order: selectedOrder, paymentIntent }) => {
        if (!paymentIntent.clientSecret || !paymentIntent.publishableKey) {
          toastError(new Error("Stripe checkout is not configured for this environment."), "Checkout unavailable.");
          return;
        }
        setCheckout({ order: selectedOrder, intent: paymentIntent });
      },
      onError: async () => {
        try {
          await api.payOrder(token ?? "", order.id);
          toastSuccess("Local test payment recorded.");
          void queryClient.invalidateQueries({ queryKey: ["orders", "me"] });
        } catch (error) {
          toastError(error, "Payment could not be recorded.");
        }
      },
    });
  };

  return (
    <DashboardFrame title="Orders" eyebrow="Buyer workspace">
      <MetricRow items={[["Orders", orders.data?.length ?? 0], ["Awaiting payment", orders.data?.filter((order) => order.paymentStatus !== "paid").length ?? 0], ["Completed", orders.data?.filter((order) => order.status === "completed").length ?? 0]]} />
      <OrderList orders={orders.data ?? []} empty="Artwork purchases and order status will appear here after checkout." onPay={startCheckout} paying={intent.isPending} />
      {checkout ? (
        <StripeCheckoutPanel
          order={checkout.order}
          intent={checkout.intent}
          onClose={() => setCheckout(null)}
          onSettled={() => {
            setCheckout(null);
            void queryClient.invalidateQueries({ queryKey: ["orders", "me"] });
          }}
        />
      ) : null}
    </DashboardFrame>
  );
}

function OrderList({ orders, empty, onPay, paying }: { orders: ApiOrder[]; empty: string; onPay?: (order: ApiOrder) => void; paying?: boolean }) {
  if (orders.length === 0) return <EmptyPanel title="No orders yet" description={empty} action={<LinkButton to="/">Browse marketplace</LinkButton>} />;
  return <div className="mt-6 grid gap-3">{orders.map((order) => <OrderRow key={order.id} order={order} actions={order.paymentStatus !== "paid" && onPay ? <button type="button" disabled={paying} onClick={() => onPay(order)} className="rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">Pay</button> : null} />)}</div>;
}

function OrderRow({ order, actions }: { order: ApiOrder; actions?: React.ReactNode }) {
  return (
    <article className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 p-3">
      <div>
        <h3 className="font-medium">{order.orderNumber}</h3>
        <p className="text-sm text-zinc-600">{order.status} · {order.paymentStatus} · {order.settlementStatus ?? "pending"} · {formatMoney(order.totalAmount, order.currency)}</p>
      </div>
      <div className="flex gap-2">{actions}</div>
    </article>
  );
}

function DashboardFrame({ title, eyebrow, children }: { title: string; eyebrow: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-800">{eyebrow}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
        </div>
        <Link to="/" className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm hover:bg-zinc-50">Home</Link>
      </div>
      {children}
    </main>
  );
}

function MetricRow({ items }: { items: Array<[string, number]> }) {
  return <div className="grid gap-4 md:grid-cols-4">{items.map(([label, value]) => <section key={label} className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"><p className="text-sm text-zinc-600">{label}</p><p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p></section>)}</div>;
}

function EmptyPanel({ title, description, action }: { title: string; description: string; action: React.ReactNode }) {
  return <section className="mt-6 rounded-lg border border-dashed border-zinc-300 bg-white p-8 text-center"><h2 className="text-lg font-semibold">{title}</h2><p className="mt-2 text-sm text-zinc-600">{description}</p><div className="mt-5">{action}</div></section>;
}

function LinkButton({ to, children }: { to: string; children: React.ReactNode }) {
  return <Link to={to} className="inline-flex rounded-md bg-zinc-950 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800">{children}</Link>;
}

function StripeCheckoutPanel({ order, intent, onClose, onSettled }: { order: ApiOrder; intent: ApiPaymentIntent; onClose: () => void; onSettled: () => void }) {
  const stripePromise = useMemo<Promise<Stripe | null>>(() => loadStripe(intent.publishableKey ?? ""), [intent.publishableKey]);
  if (!intent.clientSecret) return null;
  return (
    <section className="mt-6 rounded-md border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Secure checkout</h2>
          <p className="mt-1 text-sm text-zinc-600">
            {order.orderNumber} · {formatMoney(order.totalAmount, order.currency)}
          </p>
        </div>
        <button type="button" onClick={onClose} className="rounded-md border border-zinc-200 px-3 py-2 text-sm hover:bg-zinc-50">
          Close
        </button>
      </div>
      <Elements stripe={stripePromise} options={{ clientSecret: intent.clientSecret }}>
        <StripePaymentForm onSettled={onSettled} />
      </Elements>
    </section>
  );
}

function StripePaymentForm({ onSettled }: { onSettled: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    const { error } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: {
        return_url: window.location.href,
      },
    });
    setSubmitting(false);
    if (error) {
      toastError(error, "Payment failed.");
      return;
    }
    toastSuccess("Payment submitted. We will confirm it from Stripe.");
    onSettled();
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <PaymentElement />
      <button type="submit" disabled={!stripe || submitting} className="rounded-md bg-zinc-950 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
        {submitting ? "Processing..." : "Submit payment"}
      </button>
    </form>
  );
}
