import { AsyncLocalStorage } from "node:async_hooks";
import { Injectable } from "@nestjs/common";
import type { RequestContextData } from "./request-context.types";

@Injectable()
export class RequestContextService {
  private static readonly storage = new AsyncLocalStorage<RequestContextData>();

  static run<T>(context: RequestContextData, callback: () => T): T {
    return RequestContextService.storage.run(context, callback);
  }

  static getStore(): RequestContextData | undefined {
    return RequestContextService.storage.getStore();
  }

  get context(): RequestContextData | undefined {
    return RequestContextService.getStore();
  }

  get requestId(): string {
    return this.context?.requestId ?? "req_unavailable";
  }

  get actorId(): string | undefined {
    return this.context?.actorId;
  }
}
