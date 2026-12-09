import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import sharp from "sharp";

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const productImagesDirectory = path.join(backendDirectory, "uploads", "product-images");

const acceptedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const acceptedFormats = new Set(["jpeg", "png", "webp"]);

export const productImageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 12, fieldSize: 32 * 1024 },
    fileFilter: (req, file, callback) => {
        if (!acceptedMimeTypes.has(file.mimetype)) {
            const error = new Error("Only JPG, PNG, and WEBP product images are allowed.");
            error.statusCode = 400;
            callback(error);
            return;
        }

        callback(null, true);
    }
});

export function parseProductImage(req, res, next) {
    productImageUpload.single("image")(req, res, (error) => {
        if (!error) {
            next();
            return;
        }

        if (error instanceof multer.MulterError) {
            const tooLarge = error.code === "LIMIT_FILE_SIZE";
            res.status(tooLarge ? 413 : 400).json({
                message: tooLarge
                    ? "Product image must be 5 MB or smaller."
                    : "Unable to process the uploaded product image."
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

export async function saveProductImage(file) {
    let imageBuffer;
    try {
        const image = sharp(file.buffer, { limitInputPixels: 40_000_000 });
        const metadata = await image.metadata();

        if (!acceptedFormats.has(metadata.format)) {
            const error = new Error("Only valid JPG, PNG, and WEBP product images are allowed.");
            error.statusCode = 400;
            throw error;
        }

        imageBuffer = await image
            .rotate()
            .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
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

    await mkdir(productImagesDirectory, { recursive: true });

    const filename = `${randomUUID()}.webp`;
    const destination = path.join(productImagesDirectory, filename);
    await writeFile(destination, imageBuffer, { flag: "wx" });
    return `/uploads/product-images/${filename}`;
}

export async function removeProductImage(imagePath) {
    const prefix = "/uploads/product-images/";
    if (!imagePath || !imagePath.startsWith(prefix)) {
        return;
    }

    const filename = imagePath.slice(prefix.length);
    if (path.basename(filename) !== filename) {
        return;
    }

    try {
        await unlink(path.join(productImagesDirectory, filename));
    } catch (error) {
        if (error.code !== "ENOENT") {
            throw error;
        }
    }
}
