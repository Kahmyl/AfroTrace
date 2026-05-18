import { DataSource } from "typeorm";
import { seedArtworkCategories } from "./system/categories.seed";
import { seedDemoMarketplace } from "./development/demo-marketplace.seed";

export type SeedDefinition = {
  name: string;
  run: (dataSource: DataSource) => Promise<void>;
};

export const systemSeeds: SeedDefinition[] = [
  {
    name: "system:artwork-categories",
    run: seedArtworkCategories,
  },
];

export const developmentSeeds: SeedDefinition[] = [
  {
    name: "development:demo-marketplace",
    run: seedDemoMarketplace,
  },
];

export async function runSeeds(dataSource: DataSource, seeds: SeedDefinition[]): Promise<void> {
  for (const seed of seeds) {
    await seed.run(dataSource);
  }
}
