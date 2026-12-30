import express from "express";
import { authenticateToken, requireAdmin } from "../middleware/authMiddleware.js";
import { getSiteLogoUrl, parseSiteLogo, saveSiteLogo } from "../middleware/siteLogoUpload.js";

const router = express.Router();

router.get("/logo", async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
        return res.json({ logoUrl: await getSiteLogoUrl() });
    } catch (error) {
        console.error("Site logo lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to load the store logo." });
    }
});

router.put("/logo", authenticateToken, requireAdmin, parseSiteLogo, async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!req.file) {
        return res.status(400).json({ message: "Please select a logo image to upload." });
    }

    try {
        await saveSiteLogo(req.file);
        return res.json({
            message: "Store logo updated.",
            logoUrl: await getSiteLogoUrl()
        });
    } catch (error) {
        if (error.statusCode === 400) {
            return res.status(400).json({ message: error.message });
        }

        console.error("Site logo update failed:", error.message);
        return res.status(500).json({ message: "Unable to update the store logo." });
    }
});

export default router;
