import { DataSource } from "typeorm";

export const marketplaceCategories = [
  { name: "Painting", slug: "painting", description: "Paintings and works on canvas, panel, paper, or similar surfaces." },
  { name: "Sculpture", slug: "sculpture", description: "Three-dimensional carved, cast, modeled, or assembled works." },
  { name: "Textile", slug: "textile", description: "Woven, dyed, embroidered, or fiber-based works." },
  { name: "Mask", slug: "mask", description: "Traditional, ceremonial, decorative, or contemporary masks." },
  { name: "Beadwork", slug: "beadwork", description: "Jewelry, adornment, and artworks primarily made with beads." },
  { name: "Pottery", slug: "pottery", description: "Ceramic, clay, and fired vessel-based works." },
  { name: "Photography", slug: "photography", description: "Photographic prints and image-based editions." },
  { name: "Mixed Media", slug: "mixed-media", description: "Works combining multiple materials or techniques." },
] as const;

export async function seedArtworkCategories(dataSource: DataSource): Promise<void> {
  await dataSource
    .createQueryBuilder()
    .insert()
    .into("artwork_categories")
    .values(marketplaceCategories.map((category) => ({ ...category, is_active: true })))
    .orUpdate(["name", "description", "is_active", "updated_at"], ["slug"])
    .execute();
}
