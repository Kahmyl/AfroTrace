import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, FileImage, ShieldCheck, Users } from "lucide-react";
import { MintIntentPanel } from "../components/MintIntentPanel";
import { api, isUnauthorizedError, type AdminArtworkVerificationSummary, type ApiArtistProfile, type ApiArtwork, type ApiOrder, type ApiUser } from "../lib/api";
import { formatMoney, getArtistName } from "../lib/artwork-view";
import { isAuthTokenUsable, useAuthStore } from "../lib/auth-store";
import { toastError, toastSuccess } from "../lib/toast-store";

const artistTabs = ["all", "active", "pending_verification", "suspended"] as const;
const artworkTabs = ["all", "draft", "pending_review", "approved", "listed", "sold", "rejected", "archived"] as const;
const orderTabs = ["all", "pending", "payment_pending", "paid", "completed", "cancelled"] as const;
const userTabs = ["all", "buyer", "artist", "admin"] as const;

export function AdminDashboardPage() {
  return (
    <AdminDataFrame title="Admin Dashboard" eyebrow="Operations workspace">
      {({ users, pendingArtists, artworks, pendingVerifications, orders, actions }) => {
        const openOrders = orders.filter((order) => order.status !== "completed" && order.status !== "cancelled");
        const latestArtists = pendingArtists.slice(0, 5);
        const latestArtworkReviews = pendingVerifications.slice(0, 5);

        return (
          <>
            <MetricRow
              items={[
                ["Artists", users.filter((user) => user.role === "artist").length],
                ["Artist reviews", pendingArtists.length],
                ["Artwork reviews", pendingVerifications.length],
                ["Open orders", openOrders.length],
              ]}
            />
            <div className="mt-6 grid gap-4 xl:grid-cols-2">
              <Panel icon={ShieldCheck} title="Next artist approvals">
                <ArtistReviewList profiles={latestArtists} actions={actions} empty="No pending artist approvals." />
              </Panel>
              <Panel icon={FileImage} title="Next artwork approvals">
                <ArtworkReviewList summaries={latestArtworkReviews} actions={actions} empty="No pending artwork approvals." />
              </Panel>
            </div>
            <Panel icon={CheckCircle2} title="Operational snapshot" className="mt-6">
              <div className="grid gap-3 md:grid-cols-3">
                <Snapshot label="Listed artworks" value={artworks.filter((artwork) => artwork.status === "listed").length} />
                <Snapshot label="Paid orders" value={orders.filter((order) => order.paymentStatus === "paid").length} />
                <Snapshot label="Suspended users" value={users.filter((user) => user.status === "suspended").length} />
              </div>
            </Panel>
            <AdminIntelligencePanel actions={actions} />
          </>
        );
      }}
    </AdminDataFrame>
  );
}

export function AdminArtistsPage() {
  const [tab, setTab] = useState<(typeof artistTabs)[number]>("all");
  const [selected, setSelected] = useState<ApiUser | ApiArtistProfile | null>(null);

  return (
    <AdminDataFrame title="Artists" eyebrow="Admin workspace">
      {({ users, pendingArtists, actions }) => {
        const artistUsers = users.filter((user) => user.role === "artist");
        const pendingUserIds = new Set(pendingArtists.map((profile) => profile.userId));
        const rows = artistUsers.filter((user) => tab === "all" || (tab === "pending_verification" ? pendingUserIds.has(user.id) : user.status === tab));

        return (
          <>
            <Tabs values={artistTabs} active={tab} onChange={setTab} labels={{ all: "All", active: "Active", pending_verification: "Pending", suspended: "Suspended" }} />
            <Panel icon={Users} title="Artist accounts" className="mt-5">
              <div className="grid gap-3">
                {rows.map((user) => {
                  const pendingProfile = pendingArtists.find((profile) => profile.userId === user.id);
                  return (
                    <button key={user.id} type="button" onClick={() => setSelected(pendingProfile ?? user)} className="rounded-md border border-zinc-200 bg-white p-3 text-left hover:bg-zinc-50">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="font-medium">{pendingProfile?.displayName ?? ([user.firstName, user.lastName].filter(Boolean).join(" ") || user.email)}</h3>
                          <p className="text-sm text-zinc-600">{user.email} · {pendingProfile?.verificationStatus ?? user.status}</p>
                        </div>
                        <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-700">{pendingProfile ? "profile review" : user.status ?? "active"}</span>
                      </div>
                    </button>
                  );
                })}
                {rows.length === 0 ? <p className="text-sm text-zinc-600">No artists match this state.</p> : null}
              </div>
            </Panel>
            {selected ? <ArtistDetailModal item={selected} pendingProfiles={pendingArtists} actions={actions} onClose={() => setSelected(null)} /> : null}
          </>
        );
      }}
    </AdminDataFrame>
  );
}

export function AdminArtworksPage() {
  const [tab, setTab] = useState<(typeof artworkTabs)[number]>("all");
  const [selected, setSelected] = useState<ApiArtwork | null>(null);

  return (
    <AdminDataFrame title="Artworks" eyebrow="Admin workspace">
      {({ artworks, pendingVerifications, actions }) => {
        const rows = artworks.filter((artwork) => tab === "all" || artwork.status === tab);
        return (
          <>
            <Tabs values={artworkTabs} active={tab} onChange={setTab} labels={{ all: "All", pending_review: "In review" }} />
            <Panel icon={FileImage} title="Artwork inventory" className="mt-5">
              <div className="grid gap-3">
                {rows.map((artwork) => (
                  <button key={artwork.id} type="button" onClick={() => setSelected(artwork)} className="rounded-md border border-zinc-200 bg-white p-3 text-left hover:bg-zinc-50">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-medium">{artwork.title}</h3>
                        <p className="text-sm text-zinc-600">{getArtistName(artwork)} · {formatMoney(artwork.priceAmount, artwork.priceCurrency)} · {artwork.status}</p>
                      </div>
                      <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-700">{artwork.mintStatus ?? "not minted"}</span>
                    </div>
                  </button>
                ))}
                {rows.length === 0 ? <p className="text-sm text-zinc-600">No artworks match this state.</p> : null}
              </div>
            </Panel>
            {selected ? <ArtworkDetailModal artwork={selected} verification={pendingVerifications.find((summary) => summary.artwork?.id === selected.id)} actions={actions} onClose={() => setSelected(null)} /> : null}
          </>
        );
      }}
    </AdminDataFrame>
  );
}

export function AdminOrdersPage() {
  const [tab, setTab] = useState<(typeof orderTabs)[number]>("all");

  return (
    <AdminDataFrame title="Orders" eyebrow="Admin workspace">
      {({ orders, actions }) => {
        const rows = orders.filter((order) => tab === "all" || order.status === tab || order.paymentStatus === tab);
        return (
          <>
            <Tabs values={orderTabs} active={tab} onChange={setTab} labels={{ all: "All", payment_pending: "Payment pending" }} />
            <Panel icon={CheckCircle2} title="Order operations" className="mt-5">
              <div className="grid gap-3">
                {rows.map((order) => <OrderRow key={order.id} order={order} actions={actions} />)}
                {rows.length === 0 ? <p className="text-sm text-zinc-600">No orders match this state.</p> : null}
              </div>
            </Panel>
          </>
        );
      }}
    </AdminDataFrame>
  );
}

export function AdminUsersPage() {
  const [tab, setTab] = useState<(typeof userTabs)[number]>("all");

  return (
    <AdminDataFrame title="Users" eyebrow="Admin workspace">
      {({ users, actions }) => {
        const rows = users.filter((user) => tab === "all" || user.role === tab);
        return (
          <>
            <Tabs values={userTabs} active={tab} onChange={setTab} labels={{ all: "All" }} />
            <Panel icon={Users} title="User status" className="mt-5">
              <div className="grid gap-3">
                {rows.map((user) => (
                  <div key={user.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 p-3">
                    <div>
                      <h3 className="font-medium">{user.email}</h3>
                      <p className="text-sm text-zinc-600">{user.role} · {user.status}</p>
                    </div>
                    <UserStatusActionButtons user={user} actions={actions} />
                  </div>
                ))}
              </div>
            </Panel>
          </>
        );
      }}
    </AdminDataFrame>
  );
}

function AdminDataFrame({ title, eyebrow, children }: { title: string; eyebrow: string; children: (context: AdminContext) => ReactNode }) {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);
  const queryClient = useQueryClient();
  const canLoadAdmin = isAuthTokenUsable(token) && user?.role === "admin";
  const users = useQuery({ queryKey: ["admin", "users", token], queryFn: () => api.users(token!), enabled: canLoadAdmin, retry: false });
  const pendingArtists = useQuery({ queryKey: ["admin", "pending-artists", token], queryFn: () => api.pendingArtists(token!), enabled: canLoadAdmin, retry: false });
  const artworks = useQuery({ queryKey: ["admin", "artworks", token], queryFn: () => api.adminArtworks(token!), enabled: canLoadAdmin, retry: false });
  const pendingVerifications = useQuery({ queryKey: ["admin", "artwork-verifications", token], queryFn: () => api.pendingArtworkVerifications(token!), enabled: canLoadAdmin, retry: false });
  const orders = useQuery({ queryKey: ["admin", "orders", token], queryFn: () => api.adminOrders(token!), enabled: canLoadAdmin, retry: false });
  const intelligenceHealth = useQuery({ queryKey: ["admin", "intelligence", "health", token], queryFn: () => api.intelligenceHealth(token!), enabled: canLoadAdmin, retry: false });
  const anomalies = useQuery({ queryKey: ["admin", "intelligence", "anomalies", token], queryFn: () => api.intelligenceAnomalies(token!), enabled: canLoadAdmin, retry: false });
  const mutate = useMutation({
    mutationFn: (input: { run: () => Promise<unknown>; success: string }) => input.run(),
    onSuccess: (_result, input) => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      toastSuccess(input.success);
    },
    onError: (error) => toastError(error, "Admin action failed."),
  });
  const hasUnauthorizedError = [users.error, pendingArtists.error, artworks.error, pendingVerifications.error, orders.error, mutate.error].some(isUnauthorizedError);

  useEffect(() => {
    if (hasUnauthorizedError) {
      clearSession();
      queryClient.removeQueries({ queryKey: ["admin"] });
    }
  }, [clearSession, hasUnauthorizedError, queryClient]);

  const context: AdminContext = {
    users: users.data ?? [],
    pendingArtists: pendingArtists.data ?? [],
    artworks: artworks.data?.items ?? [],
    pendingVerifications: pendingVerifications.data ?? [],
    orders: orders.data ?? [],
    actions: {
      approveArtist: (id) => mutate.mutate({ run: () => api.approveArtistVerification(token ?? "", id), success: "Artist approved." }),
      rejectArtist: (id) => mutate.mutate({ run: () => api.rejectArtist(token ?? "", id, "Needs stronger profile details."), success: "Artist rejected." }),
      approveArtwork: (id) => mutate.mutate({ run: () => api.approveArtwork(token ?? "", id), success: "Artwork approved." }),
      rejectArtwork: (id) => mutate.mutate({ run: () => api.rejectArtwork(token ?? "", id, "Needs stronger provenance details."), success: "Artwork rejected." }),
      flagArtwork: (id) => mutate.mutate({ run: () => api.flagArtwork(token ?? "", id, "Needs duplicate or metadata review."), success: "Artwork flagged." }),
      clearDuplicate: (id) => mutate.mutate({ run: () => api.clearDuplicateCheck(token ?? "", id), success: "Duplicate check cleared." }),
      confirmPayment: (id) => mutate.mutate({ run: () => api.confirmPayment(token ?? "", id), success: "Payment confirmed." }),
      completeOrder: (id) => mutate.mutate({ run: () => api.completeOrder(token ?? "", id), success: "Order completed." }),
      updateUserStatus: (id, status) => mutate.mutate({ run: () => api.updateUserStatus(token ?? "", id, status), success: "User status updated." }),
      refreshIntelligence: () => mutate.mutate({ run: () => api.runIntelligenceRefresh(token ?? ""), success: "Intelligence refreshed." }),
    },
    intelligenceHealth: intelligenceHealth.data ?? null,
    anomalies: anomalies.data ?? [],
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 border-b border-zinc-200 pb-5">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-800">{eyebrow}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
      </div>
      {!canLoadAdmin ? <p className="text-sm text-zinc-600">Sign in with an admin account to continue.</p> : users.isLoading || artworks.isLoading || orders.isLoading ? <p className="text-sm text-zinc-600">Loading admin workspace.</p> : children(context)}
    </main>
  );
}

type AdminContext = {
  users: ApiUser[];
  pendingArtists: ApiArtistProfile[];
  artworks: ApiArtwork[];
  pendingVerifications: Awaited<ReturnType<typeof api.pendingArtworkVerifications>>;
  orders: ApiOrder[];
  actions: {
    approveArtist: (id: string) => void;
    rejectArtist: (id: string) => void;
    approveArtwork: (id: string) => void;
    rejectArtwork: (id: string) => void;
    flagArtwork: (id: string) => void;
    clearDuplicate: (id: string) => void;
    confirmPayment: (id: string) => void;
    completeOrder: (id: string) => void;
    updateUserStatus: (id: string, status: "active" | "inactive" | "suspended") => void;
    refreshIntelligence: () => void;
  };
  intelligenceHealth: Awaited<ReturnType<typeof api.intelligenceHealth>> | null;
  anomalies: Awaited<ReturnType<typeof api.intelligenceAnomalies>>;
};

export type ArtistReviewActionName = "approve" | "reject";
export type ArtworkReviewActionName = "approve" | "clearDuplicate" | "flag" | "reject";
export type OrderActionName = "confirmPayment" | "complete";
export type UserStatusActionName = "activate" | "suspend";

const openArtistReviewStatuses = new Set(["pending", "under_review"]);
const openArtworkVerificationStatuses = new Set(["pending", "submitted", "flagged", "needs_changes"]);

export function getArtistReviewActionNames(profile?: Pick<ApiArtistProfile, "verificationStatus"> | null): ArtistReviewActionName[] {
  return profile?.verificationStatus && openArtistReviewStatuses.has(profile.verificationStatus) ? ["approve", "reject"] : [];
}

export function getArtworkReviewActionNames(
  artwork?: Pick<ApiArtwork, "status"> | null,
  verification?: AdminArtworkVerificationSummary | null,
): ArtworkReviewActionName[] {
  if (artwork?.status !== "pending_review") return [];

  const verificationStatus = verification?.verification?.status;
  if (verificationStatus && !openArtworkVerificationStatuses.has(verificationStatus)) return [];

  const actions: ArtworkReviewActionName[] = [];
  if (verification?.checks?.canApprove === true) {
    actions.push("approve");
  }
  if (verification?.duplicateCheck?.status && !["passed", "cleared"].includes(verification.duplicateCheck.status)) {
    actions.push("clearDuplicate");
  }
  actions.push("flag", "reject");
  return actions;
}

export function getOrderActionNames(order: Pick<ApiOrder, "status" | "paymentStatus">): OrderActionName[] {
  const actions: OrderActionName[] = [];
  if (order.status === "pending" && order.paymentStatus !== "paid") actions.push("confirmPayment");
  if (order.paymentStatus === "paid" && order.status !== "completed" && order.status !== "cancelled") actions.push("complete");
  return actions;
}

export function getUserStatusActionNames(user: Pick<ApiUser, "status">): UserStatusActionName[] {
  const status = user.status ?? "active";
  const actions: UserStatusActionName[] = [];
  if (status !== "active") actions.push("activate");
  if (status !== "suspended") actions.push("suspend");
  return actions;
}

function ArtistReviewList({ profiles, actions, empty }: { profiles: ApiArtistProfile[]; actions: AdminContext["actions"]; empty: string }) {
  if (profiles.length === 0) return <p className="text-sm text-zinc-600">{empty}</p>;
  return <div className="grid gap-3">{profiles.map((profile) => <div key={profile.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 p-3"><div><h3 className="font-medium">{profile.displayName}</h3><p className="text-sm text-zinc-600">{[profile.region, profile.country, profile.specialty].filter(Boolean).join(" · ")}</p></div><ArtistActionButtons profile={profile} actions={actions} /></div>)}</div>;
}

function ArtworkReviewList({ summaries, actions, empty }: { summaries: AdminContext["pendingVerifications"]; actions: AdminContext["actions"]; empty: string }) {
  if (summaries.length === 0) return <p className="text-sm text-zinc-600">{empty}</p>;
  return <div className="grid gap-3">{summaries.map((summary) => summary.artwork ? <div key={summary.artwork.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 p-3"><div><h3 className="font-medium">{summary.artwork.title}</h3><p className="text-sm text-zinc-600">{getArtistName(summary.artwork)} · {summary.duplicateCheck?.status ?? "duplicate pending"}</p></div><ArtworkActionButtons artwork={summary.artwork} verification={summary} actions={actions} /></div> : null)}</div>;
}

function ArtistDetailModal({ item, pendingProfiles, actions, onClose }: { item: ApiUser | ApiArtistProfile; pendingProfiles: ApiArtistProfile[]; actions: AdminContext["actions"]; onClose: () => void }) {
  const profile = "displayName" in item ? item : pendingProfiles.find((pending) => pending.userId === item.id);
  const user = "email" in item ? item : null;
  return <Modal title={profile?.displayName ?? user?.email ?? "Artist"} onClose={onClose}><div className="grid gap-3 text-sm"><Detail label="Email" value={user?.email ?? "Profile review"} /><Detail label="Status" value={profile?.verificationStatus ?? user?.status ?? "Unknown"} /><Detail label="Region" value={[profile?.region, profile?.country].filter(Boolean).join(", ") || "Not specified"} /><Detail label="Specialty" value={profile?.specialty ?? "Not specified"} />{profile?.bio ? <p className="leading-6 text-zinc-600">{profile.bio}</p> : null}{profile ? <ArtistActionButtons profile={profile} actions={actions} emptyMessage="No review actions available for this artist." /> : null}</div></Modal>;
}

function ArtworkDetailModal({ artwork, verification, actions, onClose }: { artwork: ApiArtwork; verification?: AdminContext["pendingVerifications"][number]; actions: AdminContext["actions"]; onClose: () => void }) {
  const token = useAuthStore((state) => state.token);
  const onChain = useQuery({ queryKey: ["admin", "artwork", artwork.id, "on-chain"], queryFn: () => api.getOnChainProof(artwork.id), enabled: Boolean(artwork.id) });
  const ai = useQuery({ queryKey: ["admin", "artwork", artwork.id, "ai"], queryFn: () => api.getArtworkAiMetadata(token ?? "", artwork.id), enabled: Boolean(token && artwork.id) });
  const provenance = useQuery({ queryKey: ["admin", "artwork", artwork.id, "provenance"], queryFn: () => api.getProvenance(artwork.id), enabled: Boolean(artwork.id) });
  return <Modal title={artwork.title} onClose={onClose}><div className="grid gap-5"><div className="grid gap-2 text-sm"><Detail label="Artist" value={getArtistName(artwork)} /><Detail label="Status" value={artwork.status ?? "Unknown"} /><Detail label="Price" value={formatMoney(artwork.priceAmount, artwork.priceCurrency)} /><Detail label="Origin" value={[artwork.originRegion, artwork.originCountry].filter(Boolean).join(", ") || "Not specified"} /><Detail label="Materials" value={artwork.materials ?? "Not specified"} /></div><div className="rounded-md bg-zinc-50 p-3 text-sm"><p className="font-medium text-zinc-950">Duplicate check</p><p className="mt-1 text-zinc-600">{verification?.duplicateCheck?.status ?? "No open duplicate review"}</p>{verification?.checks ? <p className="mt-1 text-zinc-600">Score {String(verification.checks.score ?? "pending")}</p> : null}</div>{verification ? <ApprovalChecks artwork={artwork} verification={verification} /> : null}{onChain.data?.nft ? <div className="rounded-md bg-zinc-50 p-3 text-sm"><p className="font-medium text-zinc-950">On-chain record</p><Detail label="Mint" value={onChain.data.nft.mintStatus} /><Detail label="Token" value={onChain.data.nft.tokenId ?? "Pending event"} /><Detail label="Royalty" value={`${onChain.data.nft.royaltyBps / 100}%`} /></div> : null}<MintIntentPanel artwork={artwork} allowPlatformMint invalidateQueryKeys={[["admin"], ["admin", "artwork", artwork.id, "on-chain"], ["admin", "artwork", artwork.id, "provenance"]]} />{ai.data?.tags?.length ? <div className="flex flex-wrap gap-2">{ai.data.tags.slice(0, 8).map((tag) => <span key={tag} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-700">{tag}</span>)}</div> : null}{provenance.data?.length ? <div className="grid gap-2">{provenance.data.slice(0, 4).map((record) => <div key={record.id} className="rounded-md border border-zinc-200 p-3 text-sm"><p className="font-medium">{record.eventType.replaceAll("_", " ")}</p><p className="text-xs text-zinc-500">{new Date(record.createdAt).toLocaleString()}</p></div>)}</div> : null}<ArtworkActionButtons artwork={artwork} verification={verification} actions={actions} emptyMessage="No review actions available for this artwork." /></div></Modal>;
}

function OrderRow({ order, actions }: { order: ApiOrder; actions: AdminContext["actions"] }) {
  const actionNames = getOrderActionNames(order);
  return <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 p-3"><div><h3 className="font-medium">{order.orderNumber}</h3><p className="text-sm text-zinc-600">{order.status} · {order.paymentStatus} · {formatMoney(order.totalAmount, order.currency)}</p></div><div className="flex gap-2">{actionNames.includes("confirmPayment") ? <SmallButton onClick={() => actions.confirmPayment(order.id)}>Confirm payment</SmallButton> : null}{actionNames.includes("complete") ? <SmallButton onClick={() => actions.completeOrder(order.id)}>Complete</SmallButton> : null}{actionNames.length === 0 ? <NoActions /> : null}</div></div>;
}

function ArtistActionButtons({ profile, actions, emptyMessage }: { profile: ApiArtistProfile; actions: AdminContext["actions"]; emptyMessage?: string }) {
  const actionNames = getArtistReviewActionNames(profile);
  return <ActionGroup emptyMessage={emptyMessage}>{actionNames.includes("approve") ? <SmallButton onClick={() => actions.approveArtist(profile.id)}>Approve</SmallButton> : null}{actionNames.includes("reject") ? <SmallButton onClick={() => actions.rejectArtist(profile.id)}>Reject</SmallButton> : null}</ActionGroup>;
}

function ArtworkActionButtons({ artwork, verification, actions, emptyMessage }: { artwork: ApiArtwork; verification?: AdminContext["pendingVerifications"][number]; actions: AdminContext["actions"]; emptyMessage?: string }) {
  const actionNames = getArtworkReviewActionNames(artwork, verification);
  return <ActionGroup emptyMessage={emptyMessage}>{actionNames.includes("approve") ? <SmallButton onClick={() => actions.approveArtwork(artwork.id)}>Approve</SmallButton> : null}{actionNames.includes("clearDuplicate") ? <SmallButton onClick={() => actions.clearDuplicate(artwork.id)}>Clear duplicate</SmallButton> : null}{actionNames.includes("flag") ? <SmallButton onClick={() => actions.flagArtwork(artwork.id)}>Flag</SmallButton> : null}{actionNames.includes("reject") ? <SmallButton onClick={() => actions.rejectArtwork(artwork.id)}>Reject</SmallButton> : null}</ActionGroup>;
}

function UserStatusActionButtons({ user, actions }: { user: ApiUser; actions: AdminContext["actions"] }) {
  const actionNames = getUserStatusActionNames(user);
  return <ActionGroup>{actionNames.includes("activate") ? <SmallButton onClick={() => actions.updateUserStatus(user.id, "active")}>Activate</SmallButton> : null}{actionNames.includes("suspend") ? <SmallButton onClick={() => actions.updateUserStatus(user.id, "suspended")}>Suspend</SmallButton> : null}</ActionGroup>;
}

function AdminIntelligencePanel({ actions }: { actions: AdminContext["actions"] }) {
  const token = useAuthStore((state) => state.token);
  const health = useQuery({ queryKey: ["admin", "intelligence", "health", token], queryFn: () => api.intelligenceHealth(token ?? ""), enabled: Boolean(token) });
  const anomalies = useQuery({ queryKey: ["admin", "intelligence", "anomalies", token], queryFn: () => api.intelligenceAnomalies(token ?? ""), enabled: Boolean(token) });

  return (
    <Panel icon={CheckCircle2} title="Marketplace intelligence" className="mt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-3 md:grid-cols-4">
          <Snapshot label="Open anomalies" value={health.data?.openAnomalies ?? 0} />
          <Snapshot label="High severity" value={health.data?.highSeverityAnomalies ?? 0} />
          <Snapshot label="Demand signals" value={health.data?.demandSignals ?? 0} />
          <Snapshot label="Price signals" value={health.data?.pricingSuggestions ?? 0} />
        </div>
        <button type="button" onClick={actions.refreshIntelligence} className="rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white">Refresh intelligence</button>
      </div>
      <div className="grid gap-2">
        {(anomalies.data ?? []).slice(0, 4).map((signal) => (
          <div key={signal.id} className="rounded-md border border-zinc-200 p-3 text-sm">
            <p className="font-medium capitalize text-zinc-950">{signal.signalType.replaceAll("_", " ")} · {signal.severity}</p>
            <p className="mt-1 text-zinc-600">{signal.reasonCodes.join(", ").replaceAll("_", " ")}</p>
          </div>
        ))}
        {!anomalies.isLoading && !(anomalies.data ?? []).length ? <p className="text-sm text-zinc-600">No open anomaly signals.</p> : null}
      </div>
    </Panel>
  );
}

export function getApprovalRequirementRows(verification: AdminArtworkVerificationSummary) {
  const requirements = verification.checks?.requirements;
  if (Array.isArray(requirements) && requirements.length > 0) {
    return requirements.map((requirement) => ({
      code: requirement.code,
      label: requirement.label,
      passed: requirement.passed,
      details: requirement.details ?? [],
    }));
  }

  const checks = verification.checks ?? {};
  return [
    { code: "artist_verified", label: "Artist verified", passed: checks.artistVerified === true, details: [] },
    { code: "metadata_complete", label: "Metadata complete", passed: checks.metadataValid === true, details: [] },
    { code: "image_hash_generated", label: "Image hash generated", passed: checks.imageHashValid === true, details: [] },
    { code: "duplicate_check_passed", label: "Duplicate check passed", passed: checks.duplicateCheckPassed === true, details: [] },
  ];
}

function ApprovalChecks({ verification }: { artwork: ApiArtwork; verification: AdminArtworkVerificationSummary }) {
  const rows = getApprovalRequirementRows(verification);
  return (
    <div className="rounded-md border border-zinc-200 p-3 text-sm">
      <p className="font-medium text-zinc-950">Approval checks</p>
      <div className="mt-2 grid gap-1 text-zinc-600 sm:grid-cols-2">
        {rows.map((row) => <CheckRow key={row.code} label={row.label} value={row.passed} details={row.details} />)}
      </div>
    </div>
  );
}

function CheckRow({ label, value, details }: { label: string; value: boolean; details?: string[] }) {
  return <div className="grid gap-1"><div className="flex items-center justify-between gap-3"><span>{label}</span><span className={value ? "font-medium text-emerald-700" : "font-medium text-amber-700"}>{value ? "Ready" : "Needed"}</span></div>{!value && details?.length ? <p className="text-xs leading-5 text-zinc-500">{details.join(" ")}</p> : null}</div>;
}

function ActionGroup({ children, emptyMessage }: { children: ReactNode; emptyMessage?: string }) {
  const hasActions = Array.isArray(children) ? children.some(Boolean) : Boolean(children);
  return <div className="flex flex-wrap gap-2">{hasActions ? children : emptyMessage ? <NoActions message={emptyMessage} /> : null}</div>;
}

function Tabs<T extends string>({ values, active, onChange, labels = {} }: { values: readonly T[]; active: T; onChange: (value: T) => void; labels?: Partial<Record<T, string>> }) {
  return <div className="flex flex-wrap gap-2 border-b border-zinc-200 pb-3">{values.map((value) => <button key={value} type="button" onClick={() => onChange(value)} className={`rounded-md px-3 py-2 text-sm font-medium ${active === value ? "bg-zinc-950 text-white" : "border border-zinc-200 bg-white text-zinc-700 hover:text-zinc-950"}`}>{labels[value] ?? value.replaceAll("_", " ")}</button>)}</div>;
}

function MetricRow({ items }: { items: Array<[string, number]> }) {
  return <div className="grid gap-4 md:grid-cols-4">{items.map(([label, value]) => <section key={label} className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"><p className="text-sm text-zinc-600">{label}</p><p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p></section>)}</div>;
}

function Panel({ icon: Icon, title, children, className = "" }: { icon: typeof CheckCircle2; title: string; children: ReactNode; className?: string }) {
  return <section className={`rounded-lg border border-zinc-200 bg-white p-4 shadow-sm ${className}`}><div className="mb-4 flex items-center gap-3"><span className="grid size-9 place-items-center rounded-md bg-emerald-50 text-emerald-900"><Icon size={18} /></span><h2 className="font-semibold">{title}</h2></div>{children}</section>;
}

function Snapshot({ label, value }: { label: string; value: number }) {
  return <div className="rounded-md border border-zinc-200 p-3"><p className="text-sm text-zinc-600">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-4"><span className="text-zinc-500">{label}</span><span className="text-right font-medium text-zinc-900">{value}</span></div>;
}

function NoActions({ message = "No available actions" }: { message?: string }) {
  return <span className="rounded-md bg-zinc-50 px-3 py-2 text-sm text-zinc-500">{message}</span>;
}

function SmallButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50">{children}</button>;
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-40 grid place-items-center bg-zinc-950/40 px-4 py-8"><section className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-lg bg-white p-5 shadow-xl"><div className="mb-5 flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">{title}</h2><button type="button" onClick={onClose} className="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium">Close</button></div>{children}</section></div>;
}
