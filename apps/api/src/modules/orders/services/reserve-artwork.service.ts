import { Injectable } from "@nestjs/common";

@Injectable()
export class ReserveArtworkService {
  // Reservation is currently represented by the transactional order_items insert.
  // The unique artwork_id constraint prevents duplicate reservations and purchases.
}
