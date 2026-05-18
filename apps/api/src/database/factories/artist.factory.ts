import { randomUUID } from "crypto";
import { ArtistProfile } from "../../modules/artists/entities/artist-profile.entity";
import { ArtistVerificationStatus } from "../../modules/artists/enums/artist-verification-status.enum";

export type ArtistFactoryInput = Partial<ArtistProfile>;

export function createArtistFactory(overrides: ArtistFactoryInput = {}): ArtistProfile {
  const artist = new ArtistProfile();

  artist.id = overrides.id ?? randomUUID();
  artist.userId = overrides.userId ?? randomUUID();
  artist.displayName = overrides.displayName ?? "Test Artist";
  artist.bio = overrides.bio ?? "Factory-generated artist profile.";
  artist.country = overrides.country ?? "Nigeria";
  artist.region = overrides.region ?? "Lagos";
  artist.specialty = overrides.specialty ?? "Painting";
  artist.verificationStatus = overrides.verificationStatus ?? ArtistVerificationStatus.Pending;
  artist.verifiedAt = overrides.verifiedAt ?? null;
  artist.createdAt = overrides.createdAt ?? new Date();
  artist.updatedAt = overrides.updatedAt ?? new Date();

  return Object.assign(artist, overrides);
}
