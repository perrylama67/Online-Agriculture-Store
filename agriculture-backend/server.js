
import express from "express";
import cors from "cors";
import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initializeDatabase } from "./database/initializeDatabase.js";
import db from "./config/db.js";
import registrationRoutes from "./registration.js";
import loginRoutes from "./login.js";
import adminRoutes from "./routes/adminRoutes.js";
import profileRoutes from "./routes/profileRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import commerceRoutes from "./routes/commerceRoutes.js";
import farmerRoutes from "./routes/farmerRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import ratingRoutes from "./routes/ratingRoutes.js";
import siteSettingsRoutes from "./routes/siteSettingsRoutes.js";
import { siteBrandingDirectory } from "./middleware/siteLogoUpload.js";

const app = express();
const backendDirectory = path.dirname(fileURLToPath(import.meta.url));

app.use(cors({
    origin: (origin, callback) => {
        const localFrontend = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || "");

        if (!origin || origin === process.env.FRONTEND_URL || localFrontend) {
            callback(null, true);
            return;
        }

        callback(new Error("Origin is not allowed by CORS."));
    }
}));
app.use(express.json());
app.use(
    "/uploads/profile-pictures",
    express.static(path.join(backendDirectory, "uploads", "profile-pictures"), {
        dotfiles: "deny",
        index: false,
        setHeaders: (response) => {
            response.set("X-Content-Type-Options", "nosniff");
            response.set("Cache-Control", "public, max-age=31536000, immutable");
        }
    })
);
app.use(
    "/uploads/product-images",
    express.static(path.join(backendDirectory, "uploads", "product-images"), {
        dotfiles: "deny",
        index: false,
        setHeaders: (response) => {
            response.set("X-Content-Type-Options", "nosniff");
            response.set("Cache-Control", "public, max-age=31536000, immutable");
        }
    })
);
app.use(
    "/uploads/site-branding",
    express.static(siteBrandingDirectory, {
        dotfiles: "deny",
        index: false,
        setHeaders: (response) => {
            response.set("X-Content-Type-Options", "nosniff");
            response.set("Cache-Control", "no-store");
        }
    })
);

app.get("/", (req, res) => {
    res.send("Welcome to Online Agriculture Store Backend!");
});

app.use("/api", registrationRoutes);
app.use("/api", loginRoutes);
app.use("/api", profileRoutes);
app.use("/api", productRoutes);
app.use("/api", commerceRoutes);
app.use("/api/farmer", farmerRoutes);
app.use("/api", notificationRoutes);
app.use("/api", contactRoutes);
app.use("/api", ratingRoutes);
app.use("/api/settings", siteSettingsRoutes);
app.use("/api/admin", adminRoutes);

const startServer = async () => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET must be configured before starting the backend.");
    }

    await initializeDatabase();

    const port = Number(process.env.PORT || 5000);
    app.listen(port, () => {
        console.log(`Server running on http://localhost:${port}`);
    });
};

startServer().catch((error) => {
    console.error("Server startup failed:", error.message);
    db.promise().end().catch((closeError) => {
        console.error("Database connection cleanup failed:", closeError.message);
    });
    process.exitCode = 1;
});
