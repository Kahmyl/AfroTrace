import { useState } from "react";
import type { ApiArtwork } from "../lib/api";
import { getPrimaryImage } from "../lib/artwork-view";

export function ArtworkImage({ artwork, className = "h-full w-full object-cover" }: { artwork: ApiArtwork; className?: string }) {
  const image = getPrimaryImage(artwork);
  const [failed, setFailed] = useState(false);

  if (!image || failed) {
    return (
      <div className="grid h-full min-h-48 place-items-center bg-emerald-50 px-6 text-center text-sm text-emerald-900">
        Artwork media pending
      </div>
    );
  }

  return <img src={image} alt={artwork.title} className={className} onError={() => setFailed(true)} loading="lazy" />;
}
