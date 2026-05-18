import { Controller, ForbiddenException, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { AuthGuard } from "../auth/guards/auth.guard";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../users/enums/user-role.enum";
import { StorageService } from "./storage.service";

@Controller("storage")
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post("cloudinary/signature")
  @UseGuards(AuthGuard)
  createCloudinarySignature(@CurrentUser() actor: User) {
    if (actor.role !== UserRole.Artist && actor.role !== UserRole.Admin) {
      throw new ForbiddenException({
        code: "STORAGE_UPLOAD_FORBIDDEN",
        message: "Only artists and admins can request artwork upload signatures.",
      });
    }

    return this.storageService.createSignedUpload();
  }

  @Post("cloudinary/visual-search-signature")
  createVisualSearchSignature() {
    return this.storageService.createSignedUpload("afrotrace/visual-search");
  }
}
