import { Test } from "@nestjs/testing";
import request from "supertest";
import { HealthController } from "../src/modules/health/health.controller";
import { HealthService } from "../src/modules/health/health.service";

describe("HealthController", () => {
  it("returns api health", async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthService, useValue: { getReadiness: jest.fn() } }],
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

  it("returns readiness checks", async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthService,
          useValue: {
            getReadiness: jest.fn().mockResolvedValue({
              status: "ok",
              service: "api",
              checks: { postgres: { status: "ok" }, redis: { status: "ok" }, blockchainRpc: { status: "ok" } },
            }),
          },
        },
      ],
    }).compile();

    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    await app.init();

    await request(app.getHttpServer()).get("/api/v1/health/ready").expect(200).expect((response) => {
      expect(response.body.status).toBe("ok");
      expect(response.body.checks.postgres.status).toBe("ok");
    });

    await app.close();
  });
});
