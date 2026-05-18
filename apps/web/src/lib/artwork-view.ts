import type { ApiArtwork } from "./api";

export function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount / 100);
}

export function getPrimaryImage(artwork: ApiArtwork) {
  const primary = artwork.media?.find((item) => item.isPrimary) ?? artwork.media?.[0];
  return primary?.thumbnailUrl ?? primary?.secureUrl ?? "";
}

export function getCategory(artwork: ApiArtwork) {
  return artwork.categoryMaps?.[0]?.category?.name ?? "Artwork";
}

export function getArtistName(artwork: ApiArtwork) {
  return artwork.artist?.displayName ?? "Verified artist";
}

export function getArtworkSearchText(artwork: ApiArtwork) {
  return [
    artwork.title,
    artwork.description,
    artwork.culture,
    artwork.originRegion,
    artwork.originCountry,
    artwork.materials,
    getCategory(artwork),
    getArtistName(artwork),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}
