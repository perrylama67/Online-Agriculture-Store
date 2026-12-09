import "dotenv/config";
import db from "../config/db.js";
import { initializeDatabase } from "./initializeDatabase.js";

try {
    await initializeDatabase();
} catch (error) {
    console.error("Database initialization failed:", error.message);
    process.exitCode = 1;
} finally {
    try {
        await db.promise().end();
    } catch (error) {
        console.error("Database connection cleanup failed:", error.message);
        process.exitCode = 1;
    }
}
