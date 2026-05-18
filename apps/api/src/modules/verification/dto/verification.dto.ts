export class SubmitArtistVerificationDto {
  evidence?: Record<string, unknown>;
}

export class VerificationDecisionDto {
  notes?: string;
  reason?: string;
  metadata?: Record<string, unknown>;
}

export class SubmitArtworkVerificationDto {
  evidence?: Record<string, unknown>;
}
