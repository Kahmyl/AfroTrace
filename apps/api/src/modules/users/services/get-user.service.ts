import { Injectable, NotFoundException } from "@nestjs/common";
import { User } from "../entities/user.entity";
import { UserRepository } from "../repositories/user.repository";

@Injectable()
export class GetUserService {
  constructor(private readonly userRepository: UserRepository) {}

  async byId(id: string): Promise<User> {
    const user = await this.userRepository.findById(id);

    if (!user) {
      throw new NotFoundException({
        code: "USER_NOT_FOUND",
        message: "User was not found.",
      });
    }

    return user;
  }
}
