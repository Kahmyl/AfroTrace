import { Injectable } from "@nestjs/common";
import { canonicalizeJson, hashMetadata } from "@afrotrace/blockchain-sdk";
import { Artwork } from "../../artworks/entities/artwork.entity";

export type ArtworkMetadataSnapshot = {
  name: string;
  description: string | null;
  image: string | null;
  external_url: string;
  artist: {
    id: string;
    displayName: string | null;
    wallet: string;
  };
  attributes: Array<{ trait_type: string; value: string | number | boolean }>;
};

@Injectable()
export class MetadataAnchorService {
  buildArtworkMetadataSnapshot(artwork: Artwork, creatorWalletAddress: string): ArtworkMetadataSnapshot {
    const primaryMedia = artwork.media?.find((media) => media.isPrimary) ?? artwork.media?.[0] ?? null;
    const attributes = [
      artwork.culture ? { trait_type: "Culture", value: artwork.culture } : null,
      artwork.originCountry ? { trait_type: "Origin Country", value: artwork.originCountry } : null,
      artwork.originRegion ? { trait_type: "Origin Region", value: artwork.originRegion } : null,
      artwork.materials ? { trait_type: "Materials", value: artwork.materials } : null,
      artwork.yearCreated ? { trait_type: "Year Created", value: artwork.yearCreated } : null,
      { trait_type: "Original", value: artwork.isOriginal },
    ].filter((attribute): attribute is { trait_type: string; value: string | number | boolean } => Boolean(attribute));

    return {
      name: artwork.title,
      description: artwork.description ?? artwork.story,
      image: primaryMedia?.secureUrl ?? null,
      external_url: `afrotrace://artworks/${artwork.id}`,
      artist: {
        id: artwork.artistId,
        displayName: artwork.artist?.displayName ?? null,
        wallet: creatorWalletAddress,
      },
      attributes,
    };
  }

  hashMetadata(metadata: unknown): `0x${string}` {
    return hashMetadata(metadata);
  }

  buildMetadataUri(metadata: unknown): string {
    const metadataHash = this.hashMetadata(metadata);
    return `afrotrace://metadata/${metadataHash}`;
  }

  canonicalize(metadata: unknown): string {
    return canonicalizeJson(metadata);
  }
}
