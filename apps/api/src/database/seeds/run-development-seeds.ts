import { createSeedDataSource } from "./seed-data-source";
import { developmentSeeds, runSeeds, systemSeeds } from "./seed-registry";

async function main(): Promise<void> {
  const dataSource = createSeedDataSource();
  await dataSource.initialize();

  try {
    await runSeeds(dataSource, [...systemSeeds, ...developmentSeeds]);
  } finally {
    await dataSource.destroy();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
