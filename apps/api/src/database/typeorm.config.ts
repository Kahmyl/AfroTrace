import type { ConfigService } from "@nestjs/config";
import type { TypeOrmModuleOptions } from "@nestjs/typeorm";

export function typeOrmConfig(config: ConfigService): TypeOrmModuleOptions {
  return {
    type: "postgres",
    url: config.getOrThrow<string>("databaseUrl"),
    autoLoadEntities: true,
    synchronize: false,
    migrations: ["dist/database/migrations/*.js"],
  };
}
