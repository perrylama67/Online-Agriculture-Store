import assert from "node:assert/strict";
import test from "node:test";
import { saveSiteHeroImage } from "../middleware/siteHeroUpload.js";

test("site hero upload rejects unrecognized image keys", async () => {
    await assert.rejects(
        saveSiteHeroImage("../logo", null),
        (error) => error.statusCode === 400
    );
});
