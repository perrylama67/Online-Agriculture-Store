import jwt from "jsonwebtoken";
import db from "../config/db.js";

export async function authenticateToken(req, res, next) {
    const authorization = req.headers.authorization || "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);

    if (!match) {
        return res.status(401).json({ message: "Authentication required." });
    }

    if (!process.env.JWT_SECRET) {
        console.error("Authentication unavailable: JWT_SECRET is not configured.");
        return res.status(500).json({ message: "Authentication is not configured." });
    }

    try {
        const payload = jwt.verify(match[1], process.env.JWT_SECRET);
        if (!payload || typeof payload !== "object" || !payload.id) {
            return res.status(401).json({ message: "Invalid or expired token." });
        }

        const [users] = await db.promise().execute(
            "SELECT id, name, email, role, is_active FROM users WHERE id = ?",
            [payload.id]
        );

        if (users.length === 0) {
            return res.status(401).json({ message: "Invalid or expired token." });
        }
        if (Number(users[0].is_active) !== 1) {
            return res.status(401).json({ message: "Your account is inactive." });
        }

        req.user = users[0];
        return next();
    } catch (error) {
        if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
            return res.status(401).json({ message: "Invalid or expired token." });
        }

        console.error("Authentication lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to verify authentication." });
    }
}

export async function optionalAuthenticateToken(req, res, next) {
    const authorization = req.headers.authorization || "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match || !process.env.JWT_SECRET) {
        return next();
    }

    try {
        const payload = jwt.verify(match[1], process.env.JWT_SECRET);
        if (!payload || typeof payload !== "object" || !payload.id) {
            return next();
        }

        const [users] = await db.promise().execute(
            "SELECT id, name, email, role, is_active FROM users WHERE id = ?",
            [payload.id]
        );
        if (users.length > 0 && Number(users[0].is_active) === 1) {
            req.user = users[0];
        }
        return next();
    } catch (error) {
        if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
            return next();
        }
        console.error("Optional authentication lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to verify authentication." });
    }
}

export function requireAdmin(req, res, next) {
    if (!req.user || String(req.user.role).toLowerCase() !== "admin") {
        return res.status(403).json({ message: "Administrator access required." });
    }

    return next();
}

export function requireRoles(...roles) {
    const allowedRoles = new Set(roles.map((role) => role.toLowerCase()));

    return (req, res, next) => {
        if (!req.user || !allowedRoles.has(String(req.user.role || "").toLowerCase())) {
            return res.status(403).json({ message: "You do not have permission to perform this action." });
        }

        return next();
    };
}
