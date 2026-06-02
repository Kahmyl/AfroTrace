import { Injectable } from "@nestjs/common";

export type HttpMetricInput = {
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
};

type HttpMetricBucket = {
  count: number;
  totalDurationMs: number;
  errors: number;
};

@Injectable()
export class MetricsService {
  private readonly http = new Map<string, HttpMetricBucket>();
  private readonly startedAt = Date.now();

  recordHttpRequest(input: HttpMetricInput): void {
    const key = `${input.method} ${input.route} ${input.statusCode}`;
    const bucket = this.http.get(key) ?? { count: 0, totalDurationMs: 0, errors: 0 };
    bucket.count += 1;
    bucket.totalDurationMs += input.durationMs;
    if (input.statusCode >= 500) bucket.errors += 1;
    this.http.set(key, bucket);
  }

  renderPrometheus(extraMetrics: Record<string, number> = {}): string {
    const lines = [
      "# HELP afrotrace_process_uptime_seconds API process uptime in seconds.",
      "# TYPE afrotrace_process_uptime_seconds gauge",
      `afrotrace_process_uptime_seconds ${Math.floor((Date.now() - this.startedAt) / 1000)}`,
      "# HELP afrotrace_http_requests_total HTTP requests by method, route, and status.",
      "# TYPE afrotrace_http_requests_total counter",
    ];

    for (const [key, value] of this.http.entries()) {
      const [method, route, statusCode] = key.split(" ");
      lines.push(`afrotrace_http_requests_total{method="${escapeLabel(method)}",route="${escapeLabel(route)}",status_code="${escapeLabel(statusCode)}"} ${value.count}`);
    }

    lines.push("# HELP afrotrace_http_request_duration_ms_sum Total HTTP request duration in milliseconds.");
    lines.push("# TYPE afrotrace_http_request_duration_ms_sum counter");
    for (const [key, value] of this.http.entries()) {
      const [method, route, statusCode] = key.split(" ");
      lines.push(`afrotrace_http_request_duration_ms_sum{method="${escapeLabel(method)}",route="${escapeLabel(route)}",status_code="${escapeLabel(statusCode)}"} ${Math.round(value.totalDurationMs)}`);
    }

    lines.push("# HELP afrotrace_http_errors_total HTTP 5xx responses by method, route, and status.");
    lines.push("# TYPE afrotrace_http_errors_total counter");
    for (const [key, value] of this.http.entries()) {
      if (value.errors === 0) continue;
      const [method, route, statusCode] = key.split(" ");
      lines.push(`afrotrace_http_errors_total{method="${escapeLabel(method)}",route="${escapeLabel(route)}",status_code="${escapeLabel(statusCode)}"} ${value.errors}`);
    }

    for (const [name, value] of Object.entries(extraMetrics)) {
      lines.push(`# TYPE ${name} gauge`);
      lines.push(`${name} ${Number.isFinite(value) ? value : 0}`);
    }

    return `${lines.join("\n")}\n`;
  }
}

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}
