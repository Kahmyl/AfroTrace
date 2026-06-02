import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Image, Search, SlidersHorizontal, X } from "lucide-react";
import { ArtworkCard } from "../components/ArtworkCard";
import { fallbackArtworks } from "../data/fallback-artworks";
import { api, type ListArtworksParams } from "../lib/api";
import { getArtworkSearchText, getCategory } from "../lib/artwork-view";

const PAGE_SIZE = 9;
const categories = ["All", "Painting", "Sculpture", "Textile", "Mask", "Photography", "Mixed Media"];
const cultures = ["All", "Akan", "Yoruba", "Wolof"];
const regions = ["All", "Ashanti", "Lagos", "Dakar", "West Africa"];
const sortOptions: Array<{ label: string; value: NonNullable<ListArtworksParams["sort"]> }> = [
  { label: "Newest", value: "newest" },
  { label: "Oldest", value: "oldest" },
  { label: "Price low to high", value: "price_low_to_high" },
  { label: "Price high to low", value: "price_high_to_low" },
];

export function MarketplacePage() {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [culture, setCulture] = useState("All");
  const [region, setRegion] = useState("All");
  const [priceMax, setPriceMax] = useState(5000);
  const [sort, setSort] = useState<ListArtworksParams["sort"]>("newest");
  const [visualSearchOpen, setVisualSearchOpen] = useState(false);
  const [visualImageUrl, setVisualImageUrl] = useState("");
  const [submittedVisualImageUrl, setSubmittedVisualImageUrl] = useState("");
  const [visualUploadPending, setVisualUploadPending] = useState(false);
  const [visualUploadError, setVisualUploadError] = useState<string | null>(null);

  const apiParams = {
    page,
    limit: PAGE_SIZE,
    q: query.trim() || undefined,
    culture: culture === "All" ? undefined : culture,
    originRegion: region === "All" ? undefined : region,
    priceMax: priceMax * 100,
    sort,
  };

  const artworksQuery = useQuery({
    queryKey: ["artworks", apiParams, submittedVisualImageUrl],
    queryFn: () => {
      if (submittedVisualImageUrl) {
        return api.visualSearch({
          imageUrl: submittedVisualImageUrl,
          limit: PAGE_SIZE,
          culture: apiParams.culture,
          priceMax: apiParams.priceMax,
        });
      }

      if (apiParams.q) {
        return api.searchArtworks({ ...apiParams, q: apiParams.q });
      }

      return api.listArtworks(apiParams);
    },
    retry: false,
  });
  const trendingQuery = useQuery({ queryKey: ["marketplace", "trending"], queryFn: () => api.marketplaceTrending(), retry: false });

  const usingFallback = artworksQuery.isError;
  const usingApiSemanticSearch = Boolean(apiParams.q) && !submittedVisualImageUrl && !usingFallback;
  const sourceItems = usingFallback ? fallbackArtworks : (artworksQuery.data?.items ?? []);
  const filteredItems = useMemo(() => {
    return sourceItems.filter((artwork) => {
      const matchesCategory = category === "All" || getCategory(artwork) === category;
      const matchesQuery = usingApiSemanticSearch || !query.trim() || getArtworkSearchText(artwork).includes(query.trim().toLowerCase());
      return matchesCategory && matchesQuery;
    });
  }, [category, query, sourceItems, usingApiSemanticSearch]);

  const meta = artworksQuery.data?.meta ?? {
    page,
    limit: PAGE_SIZE,
    totalItems: filteredItems.length,
    totalPages: Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE)),
    hasNextPage: false,
    hasPreviousPage: page > 1,
  };

  return (
    <main>
      <section className="border-b border-zinc-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:px-8">
          <div className="max-w-4xl">
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-800">Verified cultural marketplace</p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight text-zinc-950 sm:text-5xl">
              Discover African art with operational provenance.
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-7 text-zinc-600">
              Browse reviewed artworks across culture, region, category, and price. Blockchain remains the trust layer while marketplace discovery stays fast and public.
            </p>
          </div>
          <div className="grid content-end gap-3 rounded-lg border border-zinc-200 bg-stone-50 p-4">
            <div>
              <p className="text-sm font-semibold text-zinc-950">Marketplace focus</p>
              <p className="mt-1 text-sm leading-6 text-zinc-600">Fast browsing, reviewed artists, clear provenance, and buyer checkout only when intent becomes transactional.</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Signal label="Cultures" value="3+" />
              <Signal label="Regions" value="4+" />
              <Signal label="Media" value="8" />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[280px_1fr] lg:px-8">
        <aside className="h-fit rounded-lg border border-zinc-200 bg-white p-4">
          <div className="mb-4 flex items-center gap-2">
            <SlidersHorizontal size={16} />
            <h2 className="font-semibold">Filters</h2>
          </div>
          <div className="space-y-4">
            <FilterSelect label="Category" value={category} values={categories} onChange={setCategory} />
            <FilterSelect label="Culture" value={culture} values={cultures} onChange={setCulture} />
            <FilterSelect label="Region" value={region} values={regions} onChange={setRegion} />
            <label className="block text-sm">
              <span className="font-medium text-zinc-800">Max price</span>
              <input
                type="range"
                min="500"
                max="6000"
                step="250"
                value={priceMax}
                onChange={(event) => setPriceMax(Number(event.target.value))}
                className="mt-3 w-full accent-emerald-800"
              />
              <span className="mt-1 block text-zinc-600">${priceMax.toLocaleString()}</span>
            </label>
          </div>
        </aside>

        <div>
          <div className="mb-4 grid gap-3 rounded-lg border border-zinc-200 bg-white p-3 md:grid-cols-[1fr_190px]">
            <label className="flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2">
              <Search size={18} className="text-zinc-500" />
              <input
                value={query}
                onChange={(event) => {
                  setPage(1);
                  setSubmittedVisualImageUrl("");
                  setQuery(event.target.value);
                }}
                placeholder="Search naturally by culture, region, material, or mood"
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as ListArtworksParams["sort"])}
              className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setVisualSearchOpen((value) => !value)}
            className="mb-3 inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
          >
            <Image size={16} />
            Visual search
          </button>

          {visualSearchOpen ? (
            <form
              className="mb-4 grid gap-3 rounded-lg border border-zinc-200 bg-white p-3"
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setQuery("");
                setVisualUploadError(null);
                setSubmittedVisualImageUrl(visualImageUrl.trim());
              }}
            >
              <div className="grid gap-3 md:grid-cols-[1fr_auto]">
                <label className="flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2">
                  <Image size={18} className="text-zinc-500" />
                  <input
                    value={visualImageUrl}
                    onChange={(event) => setVisualImageUrl(event.target.value)}
                    placeholder="Paste an image URL"
                    className="w-full bg-transparent text-sm outline-none"
                  />
                </label>
                <div className="flex gap-2">
                  {submittedVisualImageUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedVisualImageUrl("");
                        setVisualImageUrl("");
                        setVisualUploadError(null);
                      }}
                      className="inline-flex size-10 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:text-zinc-950"
                      aria-label="Clear visual search"
                    >
                      <X size={16} />
                    </button>
                  ) : null}
                  <button type="submit" disabled={!visualImageUrl.trim()} className="inline-flex items-center gap-2 rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-40">
                    <Search size={16} />
                    Search
                  </button>
                </div>
              </div>

              <label className="flex flex-col gap-2 rounded-md border border-dashed border-zinc-300 bg-stone-50 p-3 text-sm text-zinc-700">
                <span className="font-medium text-zinc-900">Upload reference image</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={visualUploadPending}
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;

                    setVisualUploadPending(true);
                    setVisualUploadError(null);
                    try {
                      const imageUrl = await api.uploadVisualSearchImage(file);
                      setVisualImageUrl(imageUrl);
                      setSubmittedVisualImageUrl(imageUrl);
                      setQuery("");
                      setPage(1);
                    } catch (error) {
                      setVisualUploadError(error instanceof Error ? error.message : "Image upload failed.");
                    } finally {
                      setVisualUploadPending(false);
                      event.target.value = "";
                    }
                  }}
                  className="text-sm"
                />
                {visualUploadPending ? <span className="text-zinc-600">Uploading image...</span> : null}
                {visualUploadError ? <span className="text-red-700">{visualUploadError}</span> : null}
              </label>
            </form>
          ) : null}

          <div className="mb-4 flex items-center justify-between gap-3 text-sm text-zinc-600">
            <span>{artworksQuery.isLoading ? "Loading artworks" : `${usingFallback ? filteredItems.length : meta.totalItems} artworks`}</span>
            {usingApiSemanticSearch ? <span>Sorted by semantic similarity.</span> : null}
            {submittedVisualImageUrl && !usingFallback ? <span>Sorted by visual similarity.</span> : null}
            {usingFallback ? <span>Showing local preview data until the API is available.</span> : null}
          </div>

          {trendingQuery.data?.length ? (
            <div className="mb-4 flex flex-wrap gap-2">
              {trendingQuery.data.slice(0, 5).map((item) => (
                <span key={item.id} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium capitalize text-emerald-900">
                  {item.categoryName ?? "Marketplace"} · {item.demandLevel} demand
                </span>
              ))}
            </div>
          ) : null}

          {artworksQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-80 animate-pulse rounded-lg bg-zinc-200" />
              ))}
            </div>
          ) : filteredItems.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((artwork) => (
                <ArtworkCard key={artwork.id} artwork={artwork} />
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-zinc-300 bg-white p-10 text-center">
              <h2 className="text-lg font-semibold">No artworks match those filters.</h2>
              <p className="mt-2 text-sm text-zinc-600">Clear a filter or broaden the keyword search.</p>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <button
              type="button"
              disabled={!meta.hasPreviousPage}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              Previous
            </button>
            <span className="text-sm text-zinc-600">
              Page {meta.page} of {meta.totalPages || 1}
            </span>
            <button
              type="button"
              disabled={!meta.hasNextPage}
              onClick={() => setPage((value) => value + 1)}
              className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm disabled:opacity-40"
            >
              Next
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-zinc-200 bg-white p-3">
      <p className="text-lg font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-zinc-600">{label}</p>
    </div>
  );
}

function FilterSelect({ label, value, values, onChange }: { label: string; value: string; values: string[]; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-zinc-800">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-800"
      >
        {values.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </label>
  );
}
