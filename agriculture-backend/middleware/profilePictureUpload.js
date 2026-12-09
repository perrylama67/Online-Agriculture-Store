import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import sharp from "sharp";

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const profilePicturesDirectory = path.join(backendDirectory, "uploads", "profile-pictures");

const acceptedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const acceptedFormats = new Set(["jpeg", "png", "webp"]);

export const profilePictureUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 10, fieldSize: 16 * 1024 },
    fileFilter: (req, file, callback) => {
        if (!acceptedMimeTypes.has(file.mimetype)) {
            const error = new Error("Only JPG, PNG, and WEBP images are allowed.");
            error.statusCode = 400;
            callback(error);
            return;
        }

        callback(null, true);
    }
});

export function parseProfilePicture(req, res, next) {
    profilePictureUpload.single("profilePicture")(req, res, (error) => {
        if (!error) {
            next();
            return;
        }

        if (error instanceof multer.MulterError) {
            const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
            res.status(status).json({
                message: status === 413
                    ? "Profile picture must be 2 MB or smaller."
                    : "Unable to process the uploaded file."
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

export async function saveProfilePicture(file) {
    let webpBuffer;
    try {
        const image = sharp(file.buffer, { limitInputPixels: 40_000_000 });
        const metadata = await image.metadata();

        if (!acceptedFormats.has(metadata.format)) {
            const error = new Error("Only valid JPG, PNG, and WEBP images are allowed.");
            error.statusCode = 400;
            throw error;
        }

        webpBuffer = await image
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

    await mkdir(profilePicturesDirectory, { recursive: true });

    const filename = `${randomUUID()}.webp`;
    const destination = path.join(profilePicturesDirectory, filename);
    try {
        await writeFile(destination, webpBuffer, { flag: "wx" });
    } catch (error) {
        if (error.code !== "EEXIST") {
            try {
                await unlink(destination);
            } catch (cleanupError) {
                if (cleanupError.code !== "ENOENT") {
                    console.error("Partial profile picture cleanup failed:", cleanupError.message);
                }
            }
        }
        throw error;
    }

    return `/uploads/profile-pictures/${filename}`;
}

export async function removeProfilePicture(profilePicturePath) {
    const prefix = "/uploads/profile-pictures/";
    if (!profilePicturePath || !profilePicturePath.startsWith(prefix)) {
        return;
    }

    const filename = profilePicturePath.slice(prefix.length);
    if (path.basename(filename) !== filename) {
        return;
    }

    try {
        await unlink(path.join(profilePicturesDirectory, filename));
    } catch (error) {
        if (error.code !== "ENOENT") {
            throw error;
        }
    }
}
