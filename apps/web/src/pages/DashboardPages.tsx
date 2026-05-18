import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api, type ApiOrder } from "../lib/api";
import { useAuthStore } from "../lib/auth-store";
import { formatMoney } from "../lib/artwork-view";

export function BuyerOrdersPage() {
  const token = useAuthStore((state) => state.token);
  const orders = useQuery({ queryKey: ["orders", "me"], queryFn: () => api.myOrders(token ?? ""), enabled: Boolean(token) });

  return (
    <DashboardFrame title="Orders" eyebrow="Buyer workspace">
      <MetricRow items={[["Orders", orders.data?.length ?? 0], ["Awaiting payment", orders.data?.filter((order) => order.paymentStatus !== "paid").length ?? 0], ["Completed", orders.data?.filter((order) => order.status === "completed").length ?? 0]]} />
      <OrderList orders={orders.data ?? []} empty="Artwork purchases and order status will appear here after checkout." />
    </DashboardFrame>
  );
}

function OrderList({ orders, empty }: { orders: ApiOrder[]; empty: string }) {
  if (orders.length === 0) return <EmptyPanel title="No orders yet" description={empty} action={<LinkButton to="/">Browse marketplace</LinkButton>} />;
  return <div className="mt-6 grid gap-3">{orders.map((order) => <OrderRow key={order.id} order={order} />)}</div>;
}

function OrderRow({ order, actions }: { order: ApiOrder; actions?: React.ReactNode }) {
  return (
    <article className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 p-3">
      <div>
        <h3 className="font-medium">{order.orderNumber}</h3>
        <p className="text-sm text-zinc-600">{order.status} · {order.paymentStatus} · {formatMoney(order.totalAmount, order.currency)}</p>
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
