import { Controller, Headers, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { StripeWebhookService } from "../services/stripe-webhook.service";

type RawBodyRequest = Request & { rawBody?: Buffer };

@Controller("payments/webhooks")
export class StripeWebhookController {
  constructor(private readonly stripeWebhookService: StripeWebhookService) {}

  @Post("stripe")
  handleStripeWebhook(@Req() request: RawBodyRequest, @Headers("stripe-signature") signature?: string) {
    return this.stripeWebhookService.handleWebhook(request.rawBody, signature);
  }
}
