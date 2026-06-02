import { Body, Controller, Post } from "@nestjs/common";
import { CreateDiscoveryEventDto } from "../dto/create-discovery-event.dto";
import { DiscoveryEventService } from "../services/discovery-event.service";

@Controller("discovery/events")
export class DiscoveryEventsController {
  constructor(private readonly discoveryEventService: DiscoveryEventService) {}

  @Post()
  record(@Body() dto: CreateDiscoveryEventDto) {
    return this.discoveryEventService.record(dto);
  }
}
