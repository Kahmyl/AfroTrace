import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { UserRepository } from "../../users/repositories/user.repository";
import { AuthTokenService } from "../services/auth-token.service";
import type { RequestContextRequest } from "../../../common/request-context/request-context.types";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly authTokenService: AuthTokenService,
    private readonly userRepository: UserRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & RequestContextRequest & { user?: unknown }>();
    const authorization = request.headers.authorization;
    const token = authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : undefined;

    if (!token) {
      throw new UnauthorizedException("Bearer token is required.");
    }

    const payload = this.authTokenService.verify(token);
    const user = await this.userRepository.findById(payload.sub);

    if (!user) {
      throw new UnauthorizedException("Authenticated user was not found.");
    }

    request.user = user;
    request.actorId = user.id;
    request.role = user.role;

    return true;
  }
}
