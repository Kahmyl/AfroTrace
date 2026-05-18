import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, ShieldCheck, Wallet } from "lucide-react";
import { fallbackArtworks } from "../data/fallback-artworks";
import { api } from "../lib/api";
import { useAuthStore } from "../lib/auth-store";
import { useCartStore } from "../lib/cart-store";
import { formatMoney, getArtistName, getCategory } from "../lib/artwork-view";
import { ArtworkImage } from "../components/ArtworkImage";
import { ArtworkCard } from "../components/ArtworkCard";

export function ArtworkDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const addToCart = useCartStore((state) => state.add);

  const artworkQuery = useQuery({
    queryKey: ["artwork", id],
    queryFn: () => api.getArtwork(id),
    enabled: Boolean(id),
    retry: false,
  });

  const similarQuery = useQuery({
    queryKey: ["artwork", id, "similar"],
    queryFn: () => api.getSimilarArtworks(id),
    enabled: Boolean(id),
    retry: false,
  });

  const aiMetadataQuery = useQuery({
    queryKey: ["artwork", id, "ai-metadata"],
    queryFn: () => api.getArtworkAiMetadata(token ?? "", id),
    enabled: Boolean(id && token && (user?.role === "artist" || user?.role === "admin")),
    retry: false,
  });

  const provenanceQuery = useQuery({
    queryKey: ["artwork", id, "provenance"],
    queryFn: () => api.getProvenance(id),
    enabled: Boolean(id),
    retry: false,
  });

  const onChainProofQuery = useQuery({
    queryKey: ["artwork", id, "on-chain-proof"],
    queryFn: () => api.getOnChainProof(id),
    enabled: Boolean(id),
    retry: false,
  });

  const artwork = artworkQuery.data ?? fallbackArtworks.find((item) => item.id === id) ?? fallbackArtworks[0];

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <Link to="/" className="mb-5 inline-flex items-center gap-2 text-sm text-zinc-600 hover:text-zinc-950">
        <ArrowLeft size={16} />
        Back to marketplace
      </Link>

      <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
          <div className="aspect-[4/3]">
            <ArtworkImage artwork={artwork} />
          </div>
        </div>

        <aside className="h-fit rounded-lg border border-zinc-200 bg-white p-5">
          <p className="text-sm font-medium text-emerald-800">{getCategory(artwork)}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{artwork.title}</h1>
          <p className="mt-2 text-zinc-600">{getArtistName(artwork)}</p>
          <p className="mt-5 text-2xl font-semibold">{formatMoney(artwork.priceAmount, artwork.priceCurrency)}</p>

          <button
            type="button"
            onClick={() => {
              addToCart(artwork);
              navigate(user?.role === "buyer" ? "/cart" : "/login", { state: user?.role === "buyer" ? undefined : { intendedRole: "buyer", from: "/cart" } });
            }}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-zinc-950 px-4 py-3 text-sm font-medium text-white hover:bg-zinc-800"
          >
            <Wallet size={16} />
            Add to cart
          </button>

          <div className="mt-5 grid gap-3 border-t border-zinc-200 pt-5 text-sm">
            <Fact label="Culture" value={artwork.culture ?? "Not specified"} />
            <Fact label="Region" value={[artwork.originRegion, artwork.originCountry].filter(Boolean).join(", ") || "Not specified"} />
            <Fact label="Materials" value={artwork.materials ?? "Not specified"} />
            <Fact label="Year" value={artwork.yearCreated ? String(artwork.yearCreated) : "Not specified"} />
          </div>

          <p className="mt-5 inline-flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900">
            <ShieldCheck size={16} />
            {onChainProofQuery.data?.minted ? "On-chain provenance anchored." : "Reviewed off-chain, anchored when trust-critical."}
          </p>

          {onChainProofQuery.data?.nft ? (
            <div className="mt-5 border-t border-zinc-200 pt-5 text-sm">
              <p className="font-semibold text-zinc-950">On-chain proof</p>
              <div className="mt-3 grid gap-2">
                <Fact label="Mint status" value={onChainProofQuery.data.nft.mintStatus} />
                <Fact label="Token" value={onChainProofQuery.data.nft.tokenId ?? "Pending event"} />
                <Fact label="Royalty" value={`${onChainProofQuery.data.nft.royaltyBps / 100}%`} />
              </div>
              <p className="mt-3 break-all text-xs text-zinc-500">Contract {onChainProofQuery.data.nft.contractAddress}</p>
              <p className="mt-2 break-all text-xs text-zinc-500">Metadata {onChainProofQuery.data.nft.metadataHash}</p>
              {onChainProofQuery.data.nft.currentOwnerWalletAddress ? <p className="mt-2 break-all text-xs text-zinc-500">Owner {onChainProofQuery.data.nft.currentOwnerWalletAddress}</p> : null}
            </div>
          ) : null}

          {aiMetadataQuery.data ? (
            <div className="mt-5 border-t border-zinc-200 pt-5">
              <p className="text-sm font-semibold text-zinc-950">AI suggestions</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {aiMetadataQuery.data.tags.slice(0, 8).map((tag) => (
                  <span key={tag} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-700">
                    {tag}
                  </span>
                ))}
              </div>
              {aiMetadataQuery.data.suggestedDescription ? <p className="mt-3 text-sm leading-6 text-zinc-600">{aiMetadataQuery.data.suggestedDescription}</p> : null}
            </div>
          ) : null}
        </aside>
      </section>

      <section className="mt-8 max-w-3xl">
        <h2 className="text-xl font-semibold">Artwork story</h2>
        <p className="mt-3 leading-7 text-zinc-700">{artwork.story ?? artwork.description ?? "No story has been published for this artwork yet."}</p>
      </section>

      <section className="mt-8 max-w-3xl">
        <h2 className="text-xl font-semibold">Provenance timeline</h2>
        {provenanceQuery.data?.length ? (
          <div className="mt-4 grid gap-3">
            {provenanceQuery.data.map((record) => (
              <div key={record.id} className="rounded-md border border-zinc-200 bg-white p-3">
                <p className="text-sm font-medium text-zinc-950">{record.eventType.replaceAll("_", " ")}</p>
                <p className="mt-1 text-xs text-zinc-500">{new Date(record.createdAt).toLocaleString()}</p>
                <p className="mt-2 break-all text-xs text-zinc-500">Hash {record.recordHash}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-zinc-600">No provenance events have been published yet.</p>
        )}
      </section>

      {similarQuery.data?.length ? (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Similar artworks</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {similarQuery.data.map((item) => (
              <ArtworkCard key={item.id} artwork={item} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-zinc-500">{label}</span>
      <span className="text-right font-medium text-zinc-900">{value}</span>
    </div>
  );
}
