import { Controller, Get, Res } from "@nestjs/common";
import type { Response } from "express";
import { HealthService } from "./health.service";

@Controller("health")
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  getHealth() {
    return { status: "ok", service: "api" };
  }

  @Get("live")
  getLive() {
    return { status: "ok", service: "api", uptimeSeconds: Math.floor(process.uptime()) };
  }

  @Get("ready")
  async getReady(@Res({ passthrough: true }) response: Response) {
    const result = await this.healthService.getReadiness();
    if (result.status !== "ok") response.status(503);
    return result;
  }
}
