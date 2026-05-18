import { ShieldCheck, ShoppingCart } from "lucide-react";
import { Link } from "react-router";
import type { ApiArtwork } from "../lib/api";
import { formatMoney, getArtistName, getCategory } from "../lib/artwork-view";
import { useCartStore } from "../lib/cart-store";
import { ArtworkImage } from "./ArtworkImage";

export function ArtworkCard({ artwork }: { artwork: ApiArtwork }) {
  const addToCart = useCartStore((state) => state.add);

  return (
    <article className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
      <Link to={`/artworks/${artwork.id}`} className="block">
        <div className="aspect-[4/3] bg-emerald-50">
          <ArtworkImage artwork={artwork} />
        </div>
      </Link>
      <div className="space-y-3 p-4">
        <div>
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-base font-semibold leading-snug">
              <Link to={`/artworks/${artwork.id}`} className="hover:underline">
                {artwork.title}
              </Link>
            </h2>
            <span className="shrink-0 text-sm font-medium">{formatMoney(artwork.priceAmount, artwork.priceCurrency)}</span>
          </div>
          <p className="mt-1 text-sm text-zinc-600">{getArtistName(artwork)}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700">{getCategory(artwork)}</span>
          {artwork.culture ? <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700">{artwork.culture}</span> : null}
          {artwork.originRegion ? <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-zinc-700">{artwork.originRegion}</span> : null}
        </div>
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
          <ShieldCheck size={14} />
          Provenance review enabled
        </p>
        <button
          type="button"
          onClick={() => addToCart(artwork)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50"
        >
          <ShoppingCart size={16} />
          Add to cart
        </button>
      </div>
    </article>
  );
}
