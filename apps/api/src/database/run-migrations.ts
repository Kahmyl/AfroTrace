import { createMigrationDataSource } from "./migration-data-source";

async function main(): Promise<void> {
  const dataSource = createMigrationDataSource();
  await dataSource.initialize();

  try {
    const migrations = await dataSource.runMigrations({ transaction: "each" });
    for (const migration of migrations) {
      console.log(`ran migration: ${migration.name}`);
    }
    if (migrations.length === 0) {
      console.log("no pending migrations");
    }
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
