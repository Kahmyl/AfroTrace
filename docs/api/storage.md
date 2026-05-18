# Storage Upload Policy

Cloudinary is the configured storage provider. Product logic should use the storage service abstraction rather than calling Cloudinary directly.

Baseline image policy:

- max image size: `15MB`
- allowed formats: `jpg`, `jpeg`, `png`, `webp`
- folder template: `afrotrace/{environment}/artworks/{artistId}`
- original transformation: automatic quality and format
- thumbnail size: `400x400` fill
- preview size: max `1200x1200`
- deletion policy: soft-delete the database record before destroying the Cloudinary asset

Database records should store Cloudinary public ID, secure URL, thumbnail URL, format, width, height, and resource type.
