import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { v2 as cloudinary } from "cloudinary";

export type StoredAssetMetadata = {
  cloudinary_public_id: string;
  secure_url: string;
  thumbnail_url: string;
  format: string;
  width: number;
  height: number;
  resource_type: string;
};

@Injectable()
export class StorageService {
  constructor(private readonly config: ConfigService) {
    const { cloudName, apiKey, apiSecret } = this.getCloudinaryConfig();

    if (cloudName && apiKey && apiSecret) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
    }
  }

  normalizeCloudinaryAsset(asset: StoredAssetMetadata) {
    return asset;
  }

  createSignedUpload(folder = "afrotrace/artworks") {
    const { cloudName, apiKey, apiSecret } = this.getCloudinaryConfig();

    if (!cloudName || !apiKey || !apiSecret) {
      throw new ServiceUnavailableException({
        code: "CLOUDINARY_NOT_CONFIGURED",
        message: "Cloudinary credentials are not configured.",
      });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, apiSecret);

    return {
      cloudName,
      apiKey,
      folder,
      timestamp,
      signature,
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    };
  }

  private getCloudinaryConfig() {
    return {
      cloudName: this.config.get<string>("cloudinary.cloudName"),
      apiKey: this.config.get<string>("cloudinary.apiKey"),
      apiSecret: this.config.get<string>("cloudinary.apiSecret"),
    };
  }
}
