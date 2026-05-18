import { Test } from "@nestjs/testing";
import request from "supertest";
import { HealthModule } from "../src/modules/health/health.module";

describe("HealthController", () => {
  it("returns api health", async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [HealthModule],
    }).compile();

    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    await app.init();

    await request(app.getHttpServer()).get("/api/v1/health").expect(200).expect({
      status: "ok",
      service: "api",
    });

    await app.close();
  });
});
