import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { CreateUserDto } from "../dto/create-user.dto";
import { LoginUserDto } from "../dto/login-user.dto";
import { CreateUserService } from "../services/create-user.service";
import { LoginUserService } from "../services/login-user.service";

function toUserResponse(user: { id: string; firstName: string; lastName: string; email: string; role: string; status: string }) {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    status: user.status,
  };
}

@Controller("auth")
export class AuthController {
  constructor(
    private readonly createUserService: CreateUserService,
    private readonly loginUserService: LoginUserService,
  ) {}

  @Post("register")
  async register(@Body() dto: CreateUserDto) {
    return toUserResponse(await this.createUserService.execute(dto));
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginUserDto) {
    return this.loginUserService.execute(dto);
  }
}
