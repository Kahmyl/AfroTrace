import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import helmet from "helmet";
import { Logger } from "nestjs-pino";
import { API_GLOBAL_PREFIX } from "@afrotrace/shared-utils";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";
import { ApiResponseInterceptor } from "./common/interceptors/api-response.interceptor";
import { RequestIdInterceptor } from "./common/interceptors/request-id.interceptor";
import { RequestContextInterceptor } from "./common/interceptors/request-context.interceptor";
import { HttpMetricsInterceptor } from "./common/metrics/http-metrics.interceptor";
import { requestContextMiddleware } from "./common/middleware/request-context.middleware";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true, rawBody: true });
  const config = app.get(ConfigService);

  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.enableCors({
    origin: config.getOrThrow<string[]>("corsOrigins"),
    credentials: true,
  });
  app.setGlobalPrefix(API_GLOBAL_PREFIX);
  app.use(requestContextMiddleware);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new RequestContextInterceptor(), new RequestIdInterceptor(), app.get(HttpMetricsInterceptor), new ApiResponseInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());

  await app.listen(config.getOrThrow<number>("port"));
}

void bootstrap();
