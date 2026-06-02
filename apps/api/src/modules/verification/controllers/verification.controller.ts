import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../auth/decorators/current-user.decorator";
import { AuthGuard } from "../../auth/guards/auth.guard";
import { User } from "../../users/entities/user.entity";
import { SubmitArtistVerificationDto, SubmitArtworkVerificationDto, VerificationDecisionDto } from "../dto/verification.dto";
import { VerificationService } from "../services/verification.service";

@Controller()
@UseGuards(AuthGuard)
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Post("artists/:id/verification/submit")
  submitArtist(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: SubmitArtistVerificationDto) {
    return this.verificationService.submitArtist(actor, id, dto.evidence ?? {});
  }

  @Get("artists/:id/verification")
  getArtist(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.verificationService.getArtistVerification(actor, id);
  }

  @Post("admin/artists/:id/verification/approve")
  approveArtist(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: VerificationDecisionDto) {
    return this.verificationService.decideArtist(actor, id, "approve", dto.reason, dto.notes);
  }

  @Post("admin/artists/:id/verification/reject")
  rejectArtist(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: VerificationDecisionDto) {
    return this.verificationService.decideArtist(actor, id, "reject", dto.reason, dto.notes);
  }

  @Post("admin/artists/:id/verification/request-info")
  requestArtistInfo(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: VerificationDecisionDto) {
    return this.verificationService.decideArtist(actor, id, "request_info", dto.reason, dto.notes);
  }

  @Post("artworks/:id/verification/submit")
  submitArtwork(@CurrentUser() actor: User, @Param("id") id: string, @Body() _dto: SubmitArtworkVerificationDto) {
    void _dto;
    return this.verificationService.submitArtwork(actor, id);
  }

  @Get("artworks/:id/verification")
  getArtwork(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.verificationService.getArtworkVerification(actor, id);
  }

  @Get("admin/artworks/pending-verification")
  pendingArtworks(@CurrentUser() actor: User) {
    return this.verificationService.listPendingArtworks(actor);
  }

  @Post("admin/artworks/:id/verification/approve")
  approveArtwork(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: VerificationDecisionDto) {
    return this.verificationService.decideArtwork(actor, id, "approve", dto.reason, dto.notes);
  }

  @Post("admin/artworks/:id/verification/reject")
  rejectArtwork(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: VerificationDecisionDto) {
    return this.verificationService.decideArtwork(actor, id, "reject", dto.reason, dto.notes);
  }

  @Post("admin/artworks/:id/verification/flag")
  flagArtwork(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: VerificationDecisionDto) {
    return this.verificationService.decideArtwork(actor, id, "flag", dto.reason, dto.notes);
  }

  @Get("artworks/:id/image-hashes")
  imageHashes(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.verificationService.listImageHashes(actor, id);
  }

  @Post("artworks/:id/image-hashes/generate")
  generateImageHashes(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.verificationService.enqueueImageHash(actor, id);
  }

  @Get("artworks/:id/duplicate-checks")
  duplicateCheck(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.verificationService.getDuplicateCheck(actor, id);
  }

  @Post("artworks/:id/duplicate-checks/run")
  runDuplicateCheck(@CurrentUser() actor: User, @Param("id") id: string) {
    return this.verificationService.enqueueDuplicateCheck(actor, id);
  }

  @Post("admin/artworks/:id/duplicate-checks/clear")
  clearDuplicateCheck(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: VerificationDecisionDto) {
    return this.verificationService.reviewDuplicateCheck(actor, id, "clear", dto.notes ?? dto.reason);
  }

  @Post("admin/artworks/:id/duplicate-checks/confirm")
  confirmDuplicateCheck(@CurrentUser() actor: User, @Param("id") id: string, @Body() dto: VerificationDecisionDto) {
    return this.verificationService.reviewDuplicateCheck(actor, id, "confirm", dto.notes ?? dto.reason);
  }
}
