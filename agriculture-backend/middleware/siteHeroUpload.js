import { randomUUID } from "node:crypto";
import { mkdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import sharp from "sharp";

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const heroImagesDirectory = path.join(backendDirectory, "uploads", "site-branding", "heroes");
const heroIds = new Set(["home", "products", "about", "contact", "customer-dashboard", "farmers"]);
const acceptedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const acceptedFormats = new Set(["jpeg", "png", "webp"]);

const heroImageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
    fileFilter: (req, file, callback) => {
        if (!acceptedMimeTypes.has(file.mimetype)) {
            const error = new Error("Only JPG, PNG, and WEBP hero images are allowed.");
            error.statusCode = 400;
            callback(error);
            return;
        }

        callback(null, true);
    }
});

export function isSiteHeroId(heroId) {
    return heroIds.has(heroId);
}

export function parseSiteHeroImage(req, res, next) {
    heroImageUpload.single("image")(req, res, (error) => {
        if (!error) {
            next();
            return;
        }

        if (error instanceof multer.MulterError) {
            const tooLarge = error.code === "LIMIT_FILE_SIZE";
            res.status(tooLarge ? 413 : 400).json({
                message: tooLarge
                    ? "Hero image must be 5 MB or smaller."
                    : "Unable to process the uploaded hero image."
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

export async function saveSiteHeroImage(heroId, file) {
    if (!isSiteHeroId(heroId)) {
        const error = new Error("Invalid hero image selection.");
        error.statusCode = 400;
        throw error;
    }

    let imageBuffer;
    try {
        const image = sharp(file.buffer, { limitInputPixels: 40_000_000 });
        const metadata = await image.metadata();
        if (!acceptedFormats.has(metadata.format)) {
            const error = new Error("Only valid JPG, PNG, and WEBP hero images are allowed.");
            error.statusCode = 400;
            throw error;
        }

        imageBuffer = await image
            .rotate()
            .resize({ width: 1920, height: 1200, fit: "inside", withoutEnlargement: true })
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

    await mkdir(heroImagesDirectory, { recursive: true });
    const destination = path.join(heroImagesDirectory, `${heroId}.webp`);
    const temporaryPath = path.join(heroImagesDirectory, `.${heroId}-${randomUUID()}.tmp`);
    try {
        await writeFile(temporaryPath, imageBuffer, { flag: "wx" });
        await rename(temporaryPath, destination);
    } catch (error) {
        try {
            await unlink(temporaryPath);
        } catch (cleanupError) {
            if (cleanupError.code !== "ENOENT") {
                console.error("Temporary hero image cleanup failed:", cleanupError.message);
            }
        }
        throw error;
    }
}

async function getSiteHeroImageUrl(heroId) {
    const filePath = path.join(heroImagesDirectory, `${heroId}.webp`);
    try {
        const metadata = await stat(filePath);
        return `/uploads/site-branding/heroes/${heroId}.webp?v=${Math.round(metadata.mtimeMs)}`;
    } catch (error) {
        if (error.code === "ENOENT") {
            return null;
        }
        throw error;
    }
}

export async function getSiteHeroImages() {
    const entries = await Promise.all(
        [...heroIds].map(async (heroId) => [heroId, await getSiteHeroImageUrl(heroId)])
    );
    return Object.fromEntries(entries);
}

export async function getSiteHeroImage(heroId) {
    if (!isSiteHeroId(heroId)) {
        const error = new Error("Invalid hero image selection.");
        error.statusCode = 400;
        throw error;
    }

    return getSiteHeroImageUrl(heroId);
}
