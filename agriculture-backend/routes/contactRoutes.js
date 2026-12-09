import express from "express";
import db from "../config/db.js";

const router = express.Router();

router.post("/contact", async (req, res) => {
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (
        name.length < 2 || name.length > 100 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150 ||
        phone.length > 20 || !/^[+0-9\s()-]{7,20}$/.test(phone) ||
        subject.length < 2 || subject.length > 200 ||
        message.length < 10 || message.length > 5000
    ) {
        return res.status(400).json({ message: "Please provide valid contact information and a message." });
    }

    try {
        const [result] = await db.promise().execute(
            `INSERT INTO contact_messages (name, email, phone, subject, message)
             VALUES (?, ?, ?, ?, ?)`,
            [name, email, phone, subject, message]
        );
        return res.status(201).json({
            message: "Thank you! Your message has been submitted.",
            messageId: result.insertId
        });
    } catch (error) {
        console.error("Contact message submission failed:", error.message);
        return res.status(500).json({ message: "Unable to submit your message right now." });
    }
});

export default router;
