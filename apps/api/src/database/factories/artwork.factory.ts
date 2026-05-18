import { randomUUID } from "crypto";
import { Artwork } from "../../modules/artworks/entities/artwork.entity";
import { ArtworkStatus } from "../../modules/artworks/enums/artwork-status.enum";
import { ArtworkVisibility } from "../../modules/artworks/enums/artwork-visibility.enum";

export type ArtworkFactoryInput = Partial<Artwork>;

export function createArtworkFactory(overrides: ArtworkFactoryInput = {}): Artwork {
  const artwork = new Artwork();

  artwork.id = overrides.id ?? randomUUID();
  artwork.artistId = overrides.artistId ?? randomUUID();
  artwork.title = overrides.title ?? "Factory Artwork";
  artwork.description = overrides.description ?? "Factory-generated artwork listing.";
  artwork.story = overrides.story ?? "Created for tests.";
  artwork.priceAmount = overrides.priceAmount ?? 50000;
  artwork.priceCurrency = overrides.priceCurrency ?? "USD";
  artwork.status = overrides.status ?? ArtworkStatus.Draft;
  artwork.originCountry = overrides.originCountry ?? "Ghana";
  artwork.originRegion = overrides.originRegion ?? "Greater Accra";
  artwork.culture = overrides.culture ?? "Akan";
  artwork.materials = overrides.materials ?? "Canvas, pigment";
  artwork.yearCreated = overrides.yearCreated ?? 2025;
  artwork.isOriginal = overrides.isOriginal ?? true;
  artwork.visibility = overrides.visibility ?? ArtworkVisibility.Private;
  artwork.createdAt = overrides.createdAt ?? new Date();
  artwork.updatedAt = overrides.updatedAt ?? new Date();
  artwork.deletedAt = overrides.deletedAt ?? null;

  return Object.assign(artwork, overrides);
}
