import assert from "node:assert/strict";
import { after, test } from "node:test";
import express from "express";
import db from "../config/db.js";
import registrationRoutes from "../registration.js";

const app = express();
app.use(express.json());
app.use("/api", registrationRoutes);

const server = app.listen(0, "127.0.0.1");
await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
});

after(async () => {
    await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    });
    await db.promise().end();
});

for (const role of ["FARMER", "CUSTOMER"]) {
    test(`${role.toLowerCase()} registration rejects a district outside the selected province`, async () => {
        const body = new FormData();
        const fields = {
            name: "Test Account",
            email: "test@example.com",
            phone: "9812345678",
            province: "Koshi Province",
            district: "Kathmandu",
            municipality: "Kathmandu",
            ward_number: "1",
            age: "30",
            password: "Abcdefg1!",
            confirmPassword: "Abcdefg1!",
            gender: "Other",
            role,
            terms: "true"
        };
        for (const [name, value] of Object.entries(fields)) {
            body.append(name, value);
        }

        const response = await fetch(
            `http://127.0.0.1:${server.address().port}/api/register`,
            { method: "POST", body }
        );
        const result = await response.json();

        assert.equal(response.status, 400);
        assert.match(result.message, /province, district, municipality, and ward/);
    });
}
