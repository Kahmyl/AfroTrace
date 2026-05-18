import { createSeedDataSource } from "./seed-data-source";
import { runSeeds, systemSeeds } from "./seed-registry";

async function main(): Promise<void> {
  const dataSource = createSeedDataSource();
  await dataSource.initialize();

  try {
    await runSeeds(dataSource, systemSeeds);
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
