import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { CheckCircle2, FileImage, Plus, TrendingUp, UserCheck, Wallet } from "lucide-react";
import { MintIntentPanel } from "../components/MintIntentPanel";
import { api, type ApiArtistProfile, type ApiArtwork } from "../lib/api";
import { useAuthStore } from "../lib/auth-store";
import { formatMoney } from "../lib/artwork-view";
import { africanCountryOptions, regionsForCountry } from "../lib/geo-options";
import { toastError, toastSuccess } from "../lib/toast-store";
import { getConnectedWalletAccount, getInjectedEthereumProvider, requestWalletAccount, shortWalletAddress, signWalletMessage } from "../lib/wallet";

type ProfileFormState = {
  displayName: string;
  bio: string;
  country: string;
  region: string;
  specialty: string;
};

type ArtworkFormState = {
  title: string;
  description: string;
  price: string;
  culture: string;
  originCountry: string;
  originRegion: string;
  materials: string;
};

const defaultProfileForm: ProfileFormState = {
  displayName: "",
  bio: "",
  country: "NG",
  region: "Lagos",
  specialty: "Textile",
};

const defaultArtworkForm: ArtworkFormState = {
  title: "",
  description: "",
  price: "2500",
  culture: "Yoruba",
  originCountry: "NG",
  originRegion: "Lagos",
  materials: "Cotton, natural dye",
};

export function ArtistDashboardPage() {
  return (
    <ArtistWorkspace title="Artist Dashboard" eyebrow="Artist workspace">
      {({ profile, artworks, openWalletModal }) => {
        const owned = artworks.data?.items ?? [];
        const hasWallet = Boolean(useAuthStore.getState().user?.walletAddress);

        return (
          <>
            <MetricRow
              items={[
                ["Drafts", owned.filter((artwork) => artwork.status === "draft").length],
                ["In review", owned.filter((artwork) => artwork.status === "pending_review").length],
                ["Listed", owned.filter((artwork) => artwork.status === "listed").length],
                ["Sold", owned.filter((artwork) => artwork.status === "sold").length],
              ]}
            />

            <div className="mt-6 grid gap-4 lg:grid-cols-3">
              <Panel icon={UserCheck} title="Profile">
                <p className="text-sm leading-6 text-zinc-600">
                  {profile.displayName} is {profile.verificationStatus ?? "pending"}.
                </p>
                <LinkButton to="/artist/profile">Manage profile</LinkButton>
              </Panel>
              <Panel icon={Wallet} title="Wallet">
                <p className="text-sm leading-6 text-zinc-600">{hasWallet ? "Wallet linked for trust-sensitive actions." : "Link a wallet before minting or provenance anchoring."}</p>
                <button type="button" onClick={openWalletModal} className="mt-4 rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white">
                  {hasWallet ? "Manage wallet" : "Link wallet"}
                </button>
              </Panel>
              <Panel icon={FileImage} title="Artworks">
                <p className="text-sm leading-6 text-zinc-600">Create drafts, upload media, submit reviews, and list approved work.</p>
                <LinkButton to="/artist/artworks">Go to artworks</LinkButton>
              </Panel>
            </div>

            <div className="mt-4">
              <PayoutConnectPanel />
            </div>

            <ArtistIntelligencePanels />
          </>
        );
      }}
    </ArtistWorkspace>
  );
}

export function ArtistArtworksPage() {
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <ArtistWorkspace title="Artworks" eyebrow="Artist workspace">
      {({ artworks }) => (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-zinc-600">Manage drafts, review submissions, listings, and mint preparation.</p>
            <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white">
              <Plus size={16} />
              Create artwork
            </button>
          </div>
          <Panel icon={FileImage} title="Artwork library">
            <ArtworkOperations artworks={artworks.data?.items ?? []} />
          </Panel>
          {createOpen ? <CreateArtworkModal onClose={() => setCreateOpen(false)} /> : null}
        </>
      )}
    </ArtistWorkspace>
  );
}

export function ArtistProfilePage() {
  const [tab, setTab] = useState<"profile" | "wallet">("profile");

  return (
    <ArtistWorkspace title="Profile" eyebrow="Artist workspace">
      {({ profile, openWalletModal }) => (
        <>
          <div className="mb-5 flex border-b border-zinc-200">
            <TabButton active={tab === "profile"} onClick={() => setTab("profile")}>Profile</TabButton>
            <TabButton active={tab === "wallet"} onClick={() => setTab("wallet")}>Wallet</TabButton>
          </div>
          {tab === "profile" ? <ArtistProfileForm profile={profile} /> : <WalletPanel openWalletModal={openWalletModal} />}
        </>
      )}
    </ArtistWorkspace>
  );
}

function ArtistWorkspace({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow: string;
  children: (context: { profile: ApiArtistProfile; artworks: ReturnType<typeof useArtistArtworks>; openWalletModal: () => void }) => ReactNode;
}) {
  const [walletOpen, setWalletOpen] = useState(false);
  const profileQuery = useArtistProfile();
  const artworks = useArtistArtworks(Boolean(profileQuery.data));

  if (profileQuery.isLoading) {
    return <ArtistFrame title="Artist setup" eyebrow="Artist workspace"><p className="text-sm text-zinc-600">Loading artist workspace.</p></ArtistFrame>;
  }

  if (!profileQuery.data) {
    return (
      <ArtistFrame title="Create Artist Profile" eyebrow="Artist onboarding">
        <div className="max-w-3xl">
          <Panel icon={UserCheck} title="Artist profile required">
            <p className="mb-5 text-sm leading-6 text-zinc-600">Create your artist profile before using the dashboard, wallet, artwork creation, or review tools.</p>
            <ArtistProfileForm />
          </Panel>
        </div>
      </ArtistFrame>
    );
  }

  return (
    <ArtistFrame title={title} eyebrow={eyebrow}>
      {children({ profile: profileQuery.data, artworks, openWalletModal: () => setWalletOpen(true) })}
      {walletOpen ? <WalletLinkModal onClose={() => setWalletOpen(false)} /> : null}
    </ArtistFrame>
  );
}

function useArtistProfile() {
  const token = useAuthStore((state) => state.token);
  return useQuery({ queryKey: ["artist-profile"], queryFn: () => api.myArtistProfile(token ?? ""), enabled: Boolean(token), retry: false });
}

function useArtistArtworks(enabled: boolean) {
  const token = useAuthStore((state) => state.token);
  return useQuery({ queryKey: ["artworks", "me"], queryFn: () => api.myArtworks(token ?? ""), enabled: Boolean(token && enabled) });
}

function PayoutConnectPanel() {
  const token = useAuthStore((state) => state.token);
  const payoutAccount = useQuery({ queryKey: ["payments", "connect", "me"], queryFn: () => api.myPayoutAccount(token ?? ""), enabled: Boolean(token), retry: false });
  const createAccount = useMutation({
    mutationFn: () => api.createPayoutAccount(token ?? ""),
    onSuccess: async (account) => {
      payoutAccount.refetch();
      const link = await api.createPayoutOnboardingLink(token ?? "", account.id);
      window.location.assign(link.url);
    },
    onError: (error) => toastError(error, "Payout setup could not be started."),
  });
  const continueOnboarding = useMutation({
    mutationFn: async () => {
      const account = payoutAccount.data ?? (await api.createPayoutAccount(token ?? ""));
      return api.createPayoutOnboardingLink(token ?? "", account.id);
    },
    onSuccess: (link) => window.location.assign(link.url),
    onError: (error) => toastError(error, "Payout onboarding could not be opened."),
  });
  const account = payoutAccount.data;

  return (
    <Panel icon={Wallet} title="Payout account">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm leading-6 text-zinc-600">
          {account ? `Stripe Connect is ${account.status}. Payouts ${account.payoutsEnabled ? "enabled" : "not enabled yet"}.` : "Set up Stripe Connect before marketplace payouts can be released."}
        </p>
        <button type="button" disabled={createAccount.isPending || continueOnboarding.isPending} onClick={() => (account ? continueOnboarding.mutate() : createAccount.mutate())} className="rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">
          {account ? "Continue onboarding" : "Set up payouts"}
        </button>
      </div>
    </Panel>
  );
}

function ArtistProfileForm({ profile }: { profile?: ApiArtistProfile }) {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ProfileFormState>(() => profileToForm(profile));
  const regions = regionsForCountry(form.country);

  useEffect(() => {
    setForm(profileToForm(profile));
  }, [profile]);

  const saveProfile = useMutation({
    mutationFn: () => (profile?.id ? api.updateArtistProfile(token ?? "", profile.id, form) : api.createArtistProfile(token ?? "", form)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["artist-profile"] });
      toastSuccess("Profile saved.");
    },
    onError: (error) => toastError(error, "Profile could not be saved."),
  });

  return (
    <form onSubmit={(event) => { event.preventDefault(); saveProfile.mutate(); }} className="grid gap-4">
      <Input label="Display name" value={form.displayName} onChange={(displayName) => setForm((value) => ({ ...value, displayName }))} />
      <Textarea label="Bio" value={form.bio} onChange={(bio) => setForm((value) => ({ ...value, bio }))} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Select
          label="Country"
          value={form.country}
          values={africanCountryOptions.map((country) => ({ value: country.code, label: country.name }))}
          onChange={(country) => setForm((value) => ({ ...value, country, region: regionsForCountry(country)[0] ?? "" }))}
        />
        <Select label="Region" value={form.region} values={regions.map((region) => ({ value: region, label: region }))} onChange={(region) => setForm((value) => ({ ...value, region }))} />
        <Input label="Specialty" value={form.specialty} onChange={(specialty) => setForm((value) => ({ ...value, specialty }))} />
      </div>
      <div>
        <SubmitButton pending={saveProfile.isPending}>{profile ? "Update profile" : "Create profile"}</SubmitButton>
      </div>
      <StatusLine error={saveProfile.error} success={saveProfile.isSuccess ? "Profile saved" : undefined} />
    </form>
  );
}

function CreateArtworkModal({ onClose }: { onClose: () => void }) {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ArtworkFormState>(defaultArtworkForm);
  const [file, setFile] = useState<File | null>(null);
  const regions = regionsForCountry(form.originCountry);

  const createArtwork = useMutation({
    mutationFn: async () => {
      if (!file) {
        throw new Error("Upload artwork media before creating the draft.");
      }

      const media = await api.uploadArtworkMedia(token ?? "", file);
      return api.createArtwork(token ?? "", {
        title: form.title,
        description: form.description,
        priceAmount: Math.round(Number(form.price) * 100),
        priceCurrency: "USD",
        culture: form.culture,
        originCountry: form.originCountry,
        originRegion: form.originRegion,
        materials: form.materials,
        yearCreated: new Date().getFullYear(),
        media: [media],
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["artworks", "me"] });
      toastSuccess("Artwork draft created.");
      onClose();
    },
    onError: (error) => toastError(error, "Artwork could not be created."),
  });

  return (
    <Modal title="Create artwork" onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); createArtwork.mutate(); }} className="grid gap-4">
        <div className="grid gap-3 md:grid-cols-2">
          <Input label="Title" value={form.title} onChange={(title) => setForm((value) => ({ ...value, title }))} />
          <Input label="Price USD" type="number" value={form.price} onChange={(price) => setForm((value) => ({ ...value, price }))} />
          <Input label="Culture" value={form.culture} onChange={(culture) => setForm((value) => ({ ...value, culture }))} />
          <Input label="Materials" value={form.materials} onChange={(materials) => setForm((value) => ({ ...value, materials }))} />
          <Select
            label="Origin country"
            value={form.originCountry}
            values={africanCountryOptions.map((country) => ({ value: country.code, label: country.name }))}
            onChange={(originCountry) => setForm((value) => ({ ...value, originCountry, originRegion: regionsForCountry(originCountry)[0] ?? "" }))}
          />
          <Select label="Origin region" value={form.originRegion} values={regions.map((region) => ({ value: region, label: region }))} onChange={(originRegion) => setForm((value) => ({ ...value, originRegion }))} />
        </div>
        <FileInput label="Artwork media" onChange={setFile} />
        <Textarea label="Description" value={form.description} onChange={(description) => setForm((value) => ({ ...value, description }))} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium">Cancel</button>
          <SubmitButton pending={createArtwork.isPending}>{createArtwork.isPending ? "Uploading media" : "Create draft"}</SubmitButton>
        </div>
        <StatusLine error={createArtwork.error} />
      </form>
    </Modal>
  );
}

function WalletPanel({ openWalletModal }: { openWalletModal: () => void }) {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const setSession = useAuthStore((state) => state.setSession);
  const unlinkWallet = useMutation({
    mutationFn: () => api.unlinkWallet(token ?? ""),
    onSuccess: () => {
      if (token && user) {
        setSession(token, { ...user, walletAddress: null });
      }
      toastSuccess("Wallet unlinked.");
    },
    onError: (error) => toastError(error, "Wallet could not be unlinked."),
  });

  return (
    <Panel icon={Wallet} title="Wallet">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-zinc-950">{user?.walletAddress ? "Linked wallet" : "No wallet linked"}</p>
          {user?.walletAddress ? <p className="mt-1 break-all text-sm text-zinc-600">{user.walletAddress}</p> : <p className="mt-1 text-sm text-zinc-600">Link a wallet for minting and provenance actions.</p>}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openWalletModal} className="rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white">{user?.walletAddress ? "Change wallet" : "Link wallet"}</button>
          {user?.walletAddress ? <button type="button" onClick={() => unlinkWallet.mutate()} className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium">Unlink</button> : null}
        </div>
      </div>
      <StatusLine error={unlinkWallet.error} success={unlinkWallet.isSuccess ? "Wallet unlinked" : undefined} />
    </Panel>
  );
}

function WalletLinkModal({ onClose }: { onClose: () => void }) {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const setSession = useAuthStore((state) => state.setSession);
  const [selectedWallet, setSelectedWallet] = useState<string | null>(user?.walletAddress ?? null);
  const [walletError, setWalletError] = useState<Error | null>(null);
  const hasProvider = Boolean(getInjectedEthereumProvider());

  useEffect(() => {
    let active = true;

    getConnectedWalletAccount()
      .then((account) => {
        if (active && account) {
          setSelectedWallet(account);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  async function chooseWallet() {
    setWalletError(null);

    try {
      const walletAddress = await requestWalletAccount();
      setSelectedWallet(walletAddress);
    } catch (error) {
      const normalizedError = error as Error;
      setWalletError(normalizedError);
      toastError(normalizedError, "Wallet selection failed.");
    }
  }

  const linkWallet = useMutation({
    mutationFn: async () => {
      const walletAddress = selectedWallet ?? await requestWalletAccount();
      if (!walletAddress) {
        throw new Error("No wallet account was selected.");
      }

      setSelectedWallet(walletAddress);
      const nonce = await api.walletNonce(token ?? "", walletAddress);
      const signature = await signWalletMessage(nonce.message, nonce.walletAddress);
      return api.verifyWallet(token ?? "", { walletAddress: nonce.walletAddress, nonce: nonce.nonce, message: nonce.message, signature });
    },
    onSuccess: (result) => {
      if (token && user) {
        setSession(token, { ...user, walletAddress: result.walletAddress });
      }
      toastSuccess("Wallet linked.");
      onClose();
    },
    onError: (error) => toastError(error, "Wallet could not be linked."),
  });

  return (
    <Modal title="Link wallet" onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); linkWallet.mutate(); }} className="grid gap-4">
        <div className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-zinc-950">{selectedWallet ? "Wallet selected" : hasProvider ? "Choose a wallet account" : "Browser wallet unavailable"}</p>
              {selectedWallet ? (
                <p className="mt-2 break-all text-sm text-zinc-600">{shortWalletAddress(selectedWallet)} · {selectedWallet}</p>
              ) : (
                <p className="mt-2 text-sm leading-6 text-zinc-600">{hasProvider ? "AfroTrace will use the account selected in your wallet extension." : "Install or enable MetaMask to link a wallet."}</p>
              )}
            </div>
            <button type="button" onClick={() => void chooseWallet()} disabled={!hasProvider || linkWallet.isPending} className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium disabled:opacity-60">
              {selectedWallet ? "Change wallet" : "Choose wallet"}
            </button>
          </div>
        </div>
        <p className="text-sm leading-6 text-zinc-600">After choosing the account, your wallet will ask you to sign an AfroTrace verification message. This proves ownership and does not authorize a transaction.</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium">Cancel</button>
          <SubmitButton pending={linkWallet.isPending} disabled={!hasProvider || !selectedWallet}>{linkWallet.isPending ? "Waiting for signature" : "Sign and link"}</SubmitButton>
        </div>
        <StatusLine error={walletError ?? linkWallet.error} />
      </form>
    </Modal>
  );
}

function ArtworkOperations({ artworks }: { artworks: ApiArtwork[] }) {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const mutate = useMutation({
    mutationFn: (input: { run: () => Promise<unknown>; success: string }) => input.run(),
    onSuccess: (_result, input) => {
      queryClient.invalidateQueries({ queryKey: ["artworks", "me"] });
      toastSuccess(input.success);
    },
    onError: (error) => toastError(error, "Artwork action failed."),
  });

  if (artworks.length === 0) {
    return <p className="text-sm text-zinc-600">No artworks yet. Create your first draft when you are ready.</p>;
  }

  return (
    <div className="grid gap-3">
      {artworks.map((artwork) => (
        <div key={artwork.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 p-3">
          <div>
            <h3 className="font-medium">{artwork.title}</h3>
            <p className="text-sm text-zinc-600">{artwork.status} · {formatMoney(artwork.priceAmount, artwork.priceCurrency)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {artwork.status === "draft" ? <SmallButton onClick={() => mutate.mutate({ run: () => api.submitArtwork(token ?? "", artwork.id), success: "Artwork submitted for review." })}>Submit review</SmallButton> : null}
            {artwork.status === "pending_review" ? <SmallButton onClick={() => mutate.mutate({ run: () => api.submitArtworkVerification(token ?? "", artwork.id), success: "Verification submitted." })}>Submit verification</SmallButton> : null}
            {artwork.status === "approved" ? <SmallButton onClick={() => mutate.mutate({ run: () => api.listArtwork(token ?? "", artwork.id), success: "Artwork listed." })}>List</SmallButton> : null}
          </div>
          <div className="basis-full"><MintIntentPanel artwork={artwork} invalidateQueryKeys={[["artworks", "me"]]} /></div>
        </div>
      ))}
      <StatusLine error={mutate.error} />
    </div>
  );
}

function profileToForm(profile?: ApiArtistProfile): ProfileFormState {
  const country = normalizeCountryValue(profile?.country);

  return {
    displayName: profile?.displayName ?? defaultProfileForm.displayName,
    bio: profile?.bio ?? defaultProfileForm.bio,
    country,
    region: profile?.region ?? defaultProfileForm.region,
    specialty: profile?.specialty ?? defaultProfileForm.specialty,
  };
}

function normalizeCountryValue(value?: string | null) {
  if (!value) {
    return defaultProfileForm.country;
  }

  const match = africanCountryOptions.find((country) => country.code === value || country.name.toLowerCase() === value.toLowerCase());
  return match?.code ?? defaultProfileForm.country;
}

function ArtistFrame({ title, eyebrow, children }: { title: string; eyebrow: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 border-b border-zinc-200 pb-5">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-800">{eyebrow}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
      </div>
      {children}
    </main>
  );
}

function MetricRow({ items }: { items: Array<[string, number]> }) {
  return <div className="grid gap-4 md:grid-cols-4">{items.map(([label, value]) => <section key={label} className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"><p className="text-sm text-zinc-600">{label}</p><p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p></section>)}</div>;
}

function Insight({ label, value }: { label: string; value: string }) {
  return <div className="rounded-md border border-zinc-200 bg-white p-3"><p className="text-xs uppercase tracking-[0.14em] text-zinc-500">{label}</p><p className="mt-2 font-medium text-zinc-950">{value}</p></div>;
}

function ArtistIntelligencePanels() {
  const token = useAuthStore((state) => state.token);
  const intelligence = useQuery({ queryKey: ["artist", "intelligence"], queryFn: () => api.artistIntelligenceOverview(token ?? ""), enabled: Boolean(token) });
  const performance = intelligence.data?.performance;
  const topSuggestion = intelligence.data?.pricingSuggestions[0];

  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <Panel icon={TrendingUp} title="Performance intelligence">
        <div className="grid gap-3 text-sm text-zinc-600 sm:grid-cols-2">
          <Insight label="Sell-through" value={performance ? `${Math.round(performance.sellThroughRate * 100)}%` : "No signal"} />
          <Insight label="Demand" value={performance?.demandLevel ?? "No signal"} />
          <Insight label="Avg sale" value={performance ? formatMoney(performance.averageSaleAmount, performance.currency) : "No sales"} />
          <Insight label="Royalties" value={performance ? formatMoney(performance.royaltyAmount, performance.currency) : "No royalties"} />
        </div>
      </Panel>
      <Panel icon={TrendingUp} title="Pricing suggestion">
        {topSuggestion ? (
          <div className="text-sm text-zinc-600">
            <p className="font-medium text-zinc-950">
              {formatMoney(topSuggestion.suggestedMinAmount, topSuggestion.currency)} - {formatMoney(topSuggestion.suggestedMaxAmount, topSuggestion.currency)}
            </p>
            <p className="mt-2 capitalize">{topSuggestion.confidence} confidence · {topSuggestion.reasonCodes.join(", ").replaceAll("_", " ")}</p>
          </div>
        ) : (
          <p className="text-sm leading-6 text-zinc-600">{intelligence.isLoading ? "Loading intelligence." : "Pricing suggestions appear after listings or sales create enough market signal."}</p>
        )}
      </Panel>
    </div>
  );
}

function Panel({ icon: Icon, title, children, className = "" }: { icon: typeof CheckCircle2; title: string; children: ReactNode; className?: string }) {
  return <section className={`rounded-lg border border-zinc-200 bg-white p-4 shadow-sm ${className}`}><div className="mb-4 flex items-center gap-3"><span className="grid size-9 place-items-center rounded-md bg-emerald-50 text-emerald-900"><Icon size={18} /></span><h2 className="font-semibold">{title}</h2></div>{children}</section>;
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className={`border-b-2 px-4 py-3 text-sm font-medium ${active ? "border-zinc-950 text-zinc-950" : "border-transparent text-zinc-500 hover:text-zinc-950"}`}>{children}</button>;
}

function Input({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return <label className="block text-sm"><span className="font-medium text-zinc-800">{label}</span><input required type={type} value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 w-full rounded-md border border-zinc-200 px-3 py-2 outline-none focus:border-emerald-800" /></label>;
}

function Textarea({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block text-sm"><span className="font-medium text-zinc-800">{label}</span><textarea required value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 min-h-28 w-full rounded-md border border-zinc-200 px-3 py-2 outline-none focus:border-emerald-800" /></label>;
}

function Select({ label, value, values, onChange }: { label: string; value: string; values: Array<{ value: string; label: string }>; onChange: (value: string) => void }) {
  return <label className="block text-sm"><span className="font-medium text-zinc-800">{label}</span><select required value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 w-full rounded-md border border-zinc-200 bg-white px-3 py-2 outline-none focus:border-emerald-800">{values.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>;
}

function FileInput({ label, onChange }: { label: string; onChange: (file: File | null) => void }) {
  return <label className="block text-sm"><span className="font-medium text-zinc-800">{label}</span><input required type="file" accept="image/*" onChange={(event) => onChange(event.target.files?.[0] ?? null)} className="mt-2 w-full rounded-md border border-zinc-200 px-3 py-2 text-sm" /></label>;
}

function SubmitButton({ pending, disabled = false, children }: { pending: boolean; disabled?: boolean; children: ReactNode }) {
  return <button type="submit" disabled={pending || disabled} className="rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">{children}</button>;
}

function SmallButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50">{children}</button>;
}

function LinkButton({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="mt-4 inline-flex rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50">{children}</Link>;
}

function StatusLine({ error, success }: { error?: Error | null; success?: string }) {
  if (error) return <p className="text-sm text-red-700">{error.message}</p>;
  if (success) return <p className="text-sm text-emerald-800">{success}</p>;
  return null;
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-zinc-950/40 px-4 py-8">
      <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white p-5 shadow-xl">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium">Close</button>
        </div>
        {children}
      </section>
    </div>
  );
}
