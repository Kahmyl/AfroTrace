import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { SearchArtworksQueryDto } from "../dto/search-artworks-query.dto";
import { VisualSearchDto } from "../dto/visual-search.dto";
import { SearchArtworksService } from "../services/search-artworks.service";

@Controller("search")
export class SearchController {
  constructor(private readonly searchArtworksService: SearchArtworksService) {}

  @Get("artworks")
  searchArtworks(@Query() query: SearchArtworksQueryDto) {
    return this.searchArtworksService.semantic(query);
  }

  @Post("visual")
  visualSearch(@Body() dto: VisualSearchDto) {
    return this.searchArtworksService.visual(dto);
  }
}
