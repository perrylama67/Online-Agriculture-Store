
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import db from "./config/db.js";

const router = express.Router();

router.post("/login", async (req, res) => {
    const { email, password } = req.body || {};

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
        return res.status(400).json({
            success: false,
            message: "Please provide email and password."
        });
    }

    if (!process.env.JWT_SECRET) {
        console.error("Login unavailable: JWT_SECRET is not configured.");
        return res.status(500).json({ success: false, message: "Authentication is not configured." });
    }

    try {
        const [users] = await db.promise().execute(
            `SELECT id, name, email, password, phone, address, address_line,
                    province, district, municipality, ward_number,
            role, is_active, profile_picture
             FROM users WHERE email = ?`,
            [email.trim().toLowerCase()]
        );

        if (users.length === 0 || !(await bcrypt.compare(password, users[0].password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const user = users[0];
        if (Number(user.is_active) !== 1) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive. Contact an administrator."
            });
        }

        const token = jwt.sign(
            { id: user.id },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                address: user.address,
                address_line: user.address_line,
                province: user.province,
                district: user.district,
                municipality: user.municipality,
                ward_number: user.ward_number,
                role: user.role,
                is_active: Number(user.is_active),
                profile_picture: user.profile_picture
            }
        });
    } catch (error) {
        console.error("Login database error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to complete login."
        });
    }
});

export default router;
