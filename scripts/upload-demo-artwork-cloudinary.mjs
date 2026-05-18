import { readFileSync } from "node:fs";
import { v2 as cloudinary } from "../apps/api/node_modules/cloudinary/lib/cloudinary.js";

function loadEnv(path) {
  return Object.fromEntries(
    readFileSync(path, "utf8")
      .split(/\r?\n/)
      .filter((line) => line && !line.trim().startsWith("#") && line.includes("="))
      .map((line) => {
        const index = line.indexOf("=");
        return [line.slice(0, index).trim(), line.slice(index + 1).trim().replace(/^['"]|['"]$/g, "")];
      }),
  );
}

const env = loadEnv(".env.development");

for (const key of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) {
  if (!env[key]) {
    throw new Error(`${key} is missing from .env.development`);
  }
}

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

const uploaded = [];

for (let index = 1; index <= 48; index += 1) {
  const id = String(index).padStart(2, "0");
  const result = await cloudinary.uploader.upload(`apps/web/public/demo-artwork/seed-${id}.svg`, {
    public_id: `afrotrace/development/seed-artworks/seed-${id}`,
    resource_type: "image",
    overwrite: true,
    invalidate: true,
  });

  uploaded.push({
    publicId: result.public_id,
    secureUrl: result.secure_url,
    format: result.format,
  });
}

console.log(
  JSON.stringify(
    {
      uploaded: uploaded.length,
      first: uploaded[0],
      last: uploaded.at(-1),
    },
    null,
    2,
  ),
);
