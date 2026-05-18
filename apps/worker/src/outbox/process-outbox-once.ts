import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import { OutboxConsumerService } from "./outbox-consumer.service";
import { WorkerModule } from "../worker.module";

async function main(): Promise<void> {
  process.env.OUTBOX_CONSUMER_AUTOSTART = "false";

  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));

  try {
    const processed = await app.get(OutboxConsumerService).processBatch();
    console.log(`processed outbox events: ${processed}`);
  } finally {
    await app.close();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
