import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { User } from "./entities/user.entity";
import { UserRepository } from "./repositories/user.repository";
import { CreateUserService } from "./services/create-user.service";
import { GetUserService } from "./services/get-user.service";
import { UpdateUserStatusService } from "./services/update-user-status.service";
import { UsersController } from "./controllers/users.controller";

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([User]), AuditModule],
  controllers: [UsersController],
  providers: [UserRepository, CreateUserService, GetUserService, UpdateUserStatusService],
  exports: [TypeOrmModule, UserRepository, CreateUserService, GetUserService, UpdateUserStatusService],
})
export class UsersModule {}
