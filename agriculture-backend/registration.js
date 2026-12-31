
import express from "express";
import bcrypt from "bcryptjs";
import db from "./config/db.js";
import {
    parseProfilePicture,
    removeProfilePicture,
    saveProfilePicture
} from "./middleware/profilePictureUpload.js";
import {
    formatNepalAddress,
    nepalAddressData,
    resolveNepalAddress
} from "./lib/nepalAddress.js";

const router = express.Router();

router.get("/addresses/nepal", (req, res) => {
    res.set("Cache-Control", "public, max-age=86400");
    return res.json({ provinces: nepalAddressData.provinces });
});

router.post("/register", parseProfilePicture, async (req, res) => {
    let profilePicturePath = null;

    try {
        const requestBody = req.body || {};
        const {
            name,
            email,
            phone,
            address,
            address_line,
            province,
            district,
            municipality,
            ward_number,
            age,
            password,
            confirmPassword,
            gender,
            role,
            terms
        } = requestBody;

        if (
                typeof name !== "string" || typeof email !== "string" ||
                typeof phone !== "string" ||
                typeof password !== "string" || typeof confirmPassword !== "string" ||
                typeof gender !== "string" || typeof role !== "string" || !age
        ) {
            return res.status(400).json({
                message: "Please fill all required fields."
            });
        }

        if (![true, "true", "on", 1, "1"].includes(terms)) {
            return res.status(400).json({
                message: "Please accept the terms and conditions."
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                message: "Passwords do not match."
            });
        }

            if (password.length < 8) {
            return res.status(400).json({
                    message: "Password must be at least 8 characters."
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();
        const cleanPhone = phone.trim();
        const cleanAddressLine =
            typeof address_line === "string"
                ? address_line.trim()
                : typeof address === "string"
                    ? address.trim()
                    : "";

        if (
            !cleanName || !cleanEmail || !cleanPhone ||
                !/^(?:\+977)?9\d{9}$/.test(cleanPhone) ||
                cleanAddressLine.length > 5000 ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
                !Number.isInteger(Number(age)) ||
            Number(age) < 13 || Number(age) > 120
        ) {
            return res.status(400).json({
                message: "Please enter valid registration information."
            });
        }

            if (!["Male", "Female", "Other"].includes(gender)) {
                return res.status(400).json({
                    message: "Please select a valid gender."
                });
            }

            const cleanRole = role.trim().toUpperCase();
            if (!["FARMER", "CUSTOMER"].includes(cleanRole)) {
                return res.status(400).json({
                    message: "Please select a valid role."
                });
            }

            const selectedAddress = resolveNepalAddress({
                province,
                district,
                municipality,
                ward_number
            });
            if (!selectedAddress) {
                return res.status(400).json({
                    message: "Please select a valid province, district, municipality, and ward."
                });
            }
            const cleanAddress = formatNepalAddress(cleanAddressLine, selectedAddress);

        const [existingUser] = await db.promise().execute(
            "SELECT id FROM users WHERE email = ?",
            [cleanEmail]
        );

        if (existingUser.length > 0) {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        // Check whether phone number is already registered
const [existingPhone] = await db.promise().execute(
  "SELECT id FROM users WHERE phone = ?",
  [cleanPhone]
);

if (existingPhone.length > 0) {
  return res.status(409).json({
    message: "This phone number is already registered. Please enter another number."
  });
}

        const hashedPassword = await bcrypt.hash(password, 10);

        if (req.file) {
            profilePicturePath = await saveProfilePicture(req.file);
        }

        const [result] = await db.promise().execute(
            `INSERT INTO users
            (name, email, phone, address, address_line, province, district,
             municipality, ward_number, age, password, gender, role, profile_picture)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                cleanName,
                cleanEmail,
                cleanPhone,
                cleanAddress,
                cleanAddressLine || null,
                selectedAddress.province,
                selectedAddress.district,
                selectedAddress.municipality.name,
                selectedAddress.wardNumber,
                Number(age),
                hashedPassword,
                gender,
                cleanRole,
                profilePicturePath
            ]
        );

        return res.status(201).json({
            message: "Registration successful!",
            userId: result.insertId,
            profile_picture: profilePicturePath
        });

    } catch (error) {
        console.error("Registration error:", error.code, error.message);

        if (profilePicturePath) {
            try {
                await removeProfilePicture(profilePicturePath);
            } catch (cleanupError) {
                console.error("Profile picture cleanup failed:", cleanupError.message);
            }
        }

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        if (error.statusCode === 400) {
            return res.status(400).json({ message: error.message });
        }

        return res.status(500).json({
            message: "Server error during registration."
        });
    }
});

router.use((error, req, res, next) => {
    console.error("Registration upload error:", error.message);
    if (res.headersSent) {
        next(error);
        return;
    }
    res.status(500).json({ message: "Unable to process registration." });
});

export default router;
