import { createHmac, timingSafeEqual } from "node:crypto";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { UserRole } from "../../users/enums/user-role.enum";

export type AuthTokenPayload = {
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
};

function base64UrlEncode(value: string): string {
  return Buffer.from(value).toString("base64url");
}

function base64UrlDecode(value: string): string {
  return Buffer.from(value, "base64url").toString("utf8");
}

@Injectable()
export class AuthTokenService {
  constructor(private readonly configService: ConfigService) {}

  sign(payload: Omit<AuthTokenPayload, "iat" | "exp">): string {
    const now = Math.floor(Date.now() / 1000);
    const tokenPayload: AuthTokenPayload = {
      ...payload,
      iat: now,
      exp: now + 15 * 60,
    };
    const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const body = base64UrlEncode(JSON.stringify(tokenPayload));
    const signature = this.signParts(header, body);

    return `${header}.${body}.${signature}`;
  }

  verify(token: string): AuthTokenPayload {
    const [header, body, signature] = token.split(".");

    if (!header || !body || !signature) {
      throw new UnauthorizedException("Invalid access token.");
    }

    const expected = this.signParts(header, body);
    const expectedBuffer = Buffer.from(expected);
    const signatureBuffer = Buffer.from(signature);

    if (expectedBuffer.length !== signatureBuffer.length || !timingSafeEqual(expectedBuffer, signatureBuffer)) {
      throw new UnauthorizedException("Invalid access token.");
    }

    const payload = JSON.parse(base64UrlDecode(body)) as AuthTokenPayload;

    if (payload.exp <= Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException("Access token has expired.");
    }

    return payload;
  }

  private signParts(header: string, body: string): string {
    return createHmac("sha256", this.configService.getOrThrow<string>("JWT_SECRET"))
      .update(`${header}.${body}`)
      .digest("base64url");
  }
}
