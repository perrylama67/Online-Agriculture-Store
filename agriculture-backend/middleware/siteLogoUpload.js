import { randomUUID } from "node:crypto";
import { mkdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import sharp from "sharp";

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const siteBrandingDirectory = path.join(backendDirectory, "uploads", "site-branding");
const siteLogoPath = path.join(siteBrandingDirectory, "logo.webp");

const acceptedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const acceptedFormats = new Set(["jpeg", "png", "webp"]);

const siteLogoUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
    fileFilter: (req, file, callback) => {
        if (!acceptedMimeTypes.has(file.mimetype)) {
            const error = new Error("Only JPG, PNG, and WEBP logos are allowed.");
            error.statusCode = 400;
            callback(error);
            return;
        }

        callback(null, true);
    }
});

export function parseSiteLogo(req, res, next) {
    siteLogoUpload.single("logo")(req, res, (error) => {
        if (!error) {
            next();
            return;
        }

        if (error instanceof multer.MulterError) {
            const tooLarge = error.code === "LIMIT_FILE_SIZE";
            res.status(tooLarge ? 413 : 400).json({
                message: tooLarge
                    ? "Logo image must be 5 MB or smaller."
                    : "Unable to process the uploaded logo."
            });
            return;
        }

        if (error.statusCode === 400) {
            res.status(400).json({ message: error.message });
            return;
        }

        next(error);
    });
}

export async function saveSiteLogo(file) {
    let imageBuffer;
    try {
        const image = sharp(file.buffer, { limitInputPixels: 40_000_000 });
        const metadata = await image.metadata();
        if (!acceptedFormats.has(metadata.format)) {
            const error = new Error("Only valid JPG, PNG, and WEBP logos are allowed.");
            error.statusCode = 400;
            throw error;
        }

        imageBuffer = await image
            .rotate()
            .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
            .webp({ quality: 85 })
            .toBuffer();
    } catch (error) {
        if (error.statusCode === 400) {
            throw error;
        }

        const invalidImageError = new Error("The uploaded file is not a valid supported image.");
        invalidImageError.statusCode = 400;
        throw invalidImageError;
    }

    await mkdir(siteBrandingDirectory, { recursive: true });
    const temporaryPath = path.join(siteBrandingDirectory, `.logo-${randomUUID()}.tmp`);
    try {
        await writeFile(temporaryPath, imageBuffer, { flag: "wx" });
        await rename(temporaryPath, siteLogoPath);
    } catch (error) {
        try {
            await unlink(temporaryPath);
        } catch (cleanupError) {
            if (cleanupError.code !== "ENOENT") {
                console.error("Temporary site logo cleanup failed:", cleanupError.message);
            }
        }
        throw error;
    }
}

export async function getSiteLogoUrl() {
    try {
        const metadata = await stat(siteLogoPath);
        return `/uploads/site-branding/logo.webp?v=${Math.round(metadata.mtimeMs)}`;
    } catch (error) {
        if (error.code === "ENOENT") {
            return null;
        }
        throw error;
    }
}
