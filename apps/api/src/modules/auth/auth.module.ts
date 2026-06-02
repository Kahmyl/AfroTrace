import { Global, Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { UsersModule } from "../users/users.module";
import { AuthGuard } from "./guards/auth.guard";
import { AuthTokenService } from "./services/auth-token.service";
import { LoginUserService } from "../users/services/login-user.service";
import { AuthController } from "../users/controllers/auth.controller";

@Global()
@Module({
  imports: [UsersModule, AuditModule],
  controllers: [AuthController],
  providers: [AuthTokenService, AuthGuard, LoginUserService],
  exports: [AuthTokenService, AuthGuard, LoginUserService],
})
export class AuthModule {}
