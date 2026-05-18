export const OrderEvents = {
  Created: "order.created",
  ArtworkReserved: "artwork.reserved",
  PaymentConfirmed: "payment.confirmed",
  Completed: "order.completed",
  Cancelled: "order.cancelled",
} as const;

export type OrderEventName = (typeof OrderEvents)[keyof typeof OrderEvents];

export type OrderCreatedEvent = {
  orderId: string;
  orderNumber: string;
  buyerId: string;
  artworkIds: string[];
  requestId?: string;
};

export type OrderCompletedEvent = {
  orderId: string;
  orderNumber: string;
  buyerId: string;
  artworkIds: string[];
  completedAt: Date;
  requestId?: string;
};

export type OrderEventPayloads = {
  [OrderEvents.Created]: OrderCreatedEvent;
  [OrderEvents.Completed]: OrderCompletedEvent;
};
