import { Controller, Get, NotFoundException, Req, Res, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";
import { MetricsService } from "../../../common/metrics/metrics.service";
import { OpsMonitoringService } from "../services/ops-monitoring.service";

@Controller("metrics")
export class MetricsController {
  constructor(
    private readonly config: ConfigService,
    private readonly metrics: MetricsService,
    private readonly opsMonitoring: OpsMonitoringService,
  ) {}

  @Get()
  async getMetrics(@Req() request: Request, @Res() response: Response) {
    if (!this.config.get<boolean>("metrics.enabled", false)) {
      throw new NotFoundException({ code: "METRICS_DISABLED", message: "Metrics endpoint is disabled." });
    }

    const token = this.config.get<string | undefined>("metrics.token");
    const supplied = readMetricsToken(request);
    if (!token || supplied !== token) {
      throw new UnauthorizedException({ code: "METRICS_TOKEN_REQUIRED", message: "A valid metrics token is required." });
    }

    response.type("text/plain; version=0.0.4; charset=utf-8").send(this.metrics.renderPrometheus(await this.opsMonitoring.getPrometheusMetrics()));
  }
}

function readMetricsToken(request: Request): string | undefined {
  const header = request.headers["x-metrics-token"];
  if (typeof header === "string") return header;
  const authorization = request.headers.authorization;
  return authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : undefined;
}
