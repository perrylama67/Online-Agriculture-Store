import express from "express";
import db from "../config/db.js";
import { authenticateToken } from "../middleware/authMiddleware.js";
import {
    parseProfilePicture,
    removeProfilePicture,
    saveProfilePicture
} from "../middleware/profilePictureUpload.js";
import { withTransaction } from "../database/withTransaction.js";

const router = express.Router();

function createRequestError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

router.get("/profile", authenticateToken, async (req, res) => {
    try {
        const [users] = await db.promise().execute(
            `SELECT id, name, email, phone, address, role, profile_picture
             FROM users WHERE id = ?`,
            [req.user.id]
        );

        if (users.length === 0) {
            return res.status(404).json({ message: "Profile not found." });
        }

        return res.json({ user: users[0] });
    } catch (error) {
        console.error("Profile lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to load your profile." });
    }
});

router.get("/profile/update-requests", authenticateToken, async (req, res) => {
    try {
        const [requests] = await db.promise().execute(
            `SELECT id, requested_name, requested_email, requested_phone,
                    requested_address, requested_profile_picture,
                    remove_profile_picture, status, rejection_reason,
                    created_at, reviewed_at
             FROM profile_update_requests
             WHERE user_id = ?
             ORDER BY created_at DESC, id DESC`,
            [req.user.id]
        );

        return res.json({ requests });
    } catch (error) {
        console.error("Profile update request history lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to load profile update history." });
    }
});

router.post("/profile/update-request", authenticateToken, parseProfilePicture, async (req, res) => {
    let uploadedPicturePath = null;

    try {
        const body = req.body || {};
        if (Object.prototype.hasOwnProperty.call(body, "role")) {
            return res.status(400).json({ message: "Account roles cannot be changed through profile requests." });
        }

        const { name, email, phone, address } = body;
        const shouldRemoveProfilePicture =
            body.removeProfilePicture === true || body.removeProfilePicture === "true";
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof phone !== "string" ||
            typeof address !== "string" ||
            (body.removeProfilePicture !== undefined &&
                ![true, false, "true", "false"].includes(body.removeProfilePicture)) ||
            (req.file && shouldRemoveProfilePicture)
        ) {
            return res.status(400).json({ message: "Please provide valid profile information." });
        }

        const requestedName = name.trim();
        const requestedEmail = email.trim().toLowerCase();
        const requestedPhone = phone.trim();
        const requestedAddress = address.trim();

        if (
            requestedName.length < 2 ||
            requestedName.length > 100 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requestedEmail) ||
            requestedEmail.length > 150 ||
            requestedPhone.length > 20 ||
            (requestedPhone && !/^(?:\+977)?9\d{9}$/.test(requestedPhone)) ||
            requestedAddress.length > 5000
        ) {
            return res.status(400).json({ message: "Please provide valid profile information." });
        }

        if (req.file) {
            uploadedPicturePath = await saveProfilePicture(req.file);
        }

        const requestId = await withTransaction(async (connection) => {
            const [users] = await connection.execute(
                "SELECT id FROM users WHERE id = ? FOR UPDATE",
                [req.user.id]
            );
            if (users.length === 0) {
                throw createRequestError(401, "Authentication required.");
            }

            const [pendingRequests] = await connection.execute(
                `SELECT id FROM profile_update_requests
                 WHERE user_id = ? AND status = 'Pending'
                 LIMIT 1`,
                [req.user.id]
            );
            if (pendingRequests.length > 0) {
                throw createRequestError(409, "You already have a pending profile update request.");
            }

            const [emailOwners] = await connection.execute(
                "SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1",
                [requestedEmail, req.user.id]
            );
            if (emailOwners.length > 0) {
                throw createRequestError(409, "That email address is already in use.");
            }

            const [result] = await connection.execute(
                `INSERT INTO profile_update_requests
                    (user_id, requested_name, requested_email, requested_phone,
                     requested_address, requested_profile_picture, remove_profile_picture)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    req.user.id,
                    requestedName,
                    requestedEmail,
                    requestedPhone,
                    requestedAddress,
                    uploadedPicturePath,
                    shouldRemoveProfilePicture
                ]
            );

            await connection.execute(
                `INSERT INTO notifications (user_id, message)
                 VALUES (?, ?)`,
                [req.user.id, "Your profile update request is awaiting admin approval."]
            );

            return result.insertId;
        });

        return res.status(201).json({
            message: "Your profile update request is awaiting admin approval.",
            requestId,
            status: "Pending"
        });
    } catch (error) {
        if (uploadedPicturePath) {
            try {
                await removeProfilePicture(uploadedPicturePath);
            } catch (cleanupError) {
                console.error("Unused profile request image cleanup failed:", cleanupError.message);
            }
        }

        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }

        console.error("Profile update request submission failed:", error.message);
        return res.status(500).json({ message: "Unable to submit your profile update request." });
    }
});

export default router;
