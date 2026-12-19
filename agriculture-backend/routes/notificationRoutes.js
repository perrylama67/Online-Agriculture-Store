import express from "express";
import db from "../config/db.js";
import { authenticateToken } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/notifications", authenticateToken, async (req, res) => {
    try {
        const [notifications] = await db.promise().execute(
            `SELECT id, title, message, order_id, product_id, is_read, created_at
             FROM notifications
             WHERE user_id = ?
             ORDER BY created_at DESC, id DESC
             LIMIT 50`,
            [req.user.id]
        );
        return res.json({ notifications });
    } catch (error) {
        console.error("Notification lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to load notifications." });
    }
});

router.put("/notifications/read-all", authenticateToken, async (req, res) => {
    try {
        await db.promise().execute(
            "UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE",
            [req.user.id]
        );
        return res.json({ message: "Notifications marked as read." });
    } catch (error) {
        console.error("Mark all notifications as read failed:", error.message);
        return res.status(500).json({ message: "Unable to update notifications." });
    }
});

router.put("/notifications/:id/read", authenticateToken, async (req, res) => {
    const notificationId = Number(req.params.id);
    if (!Number.isSafeInteger(notificationId) || notificationId < 1) {
        return res.status(400).json({ message: "Invalid notification ID." });
    }

    try {
        const [result] = await db.promise().execute(
            "UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?",
            [notificationId, req.user.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Notification not found." });
        }
        return res.json({ message: "Notification marked as read." });
    } catch (error) {
        console.error("Mark notification as read failed:", error.message);
        return res.status(500).json({ message: "Unable to update notification." });
    }
});

export default router;
