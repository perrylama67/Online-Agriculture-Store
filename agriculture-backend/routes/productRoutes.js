import express from "express";
import { createHash } from "node:crypto";
import db from "../config/db.js";
import {
    authenticateToken,
    optionalAuthenticateToken,
    requireRoles
} from "../middleware/authMiddleware.js";
import {
    parseProductImage,
    removeProductImage,
    saveProductImage
} from "../middleware/productImageUpload.js";

const router = express.Router();
const availableProductFilter = `
    product.approval_status = 'Approved'
    AND product.quantity > 0
    AND product.stockStatus <> 'Out of Stock'
`;
const searchRetentionMs = 24 * 60 * 60 * 1000;
const searchRetentionDays = 180;
const searchDeduplicationMinutes = 15;
let lastSearchCleanupAt = 0;
const viewRetentionDays = 180;
const viewDeduplicationMinutes = 30;
let lastViewCleanupAt = 0;

function normalizeSearchQuery(value) {
    return String(value || "")
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 255);
}

async function recordSearchEvent(userId, query, productId, category) {
    const identity = `${query}|${productId || ""}|${category || ""}`;
    const queryHash = createHash("sha256").update(identity).digest("hex");
    const searchBucket = Math.floor(
        Date.now() / (searchDeduplicationMinutes * 60 * 1000)
    );

    await db.promise().execute(
        `INSERT INTO search_events
            (customer_id, product_id, category, normalized_query, query_hash, search_bucket)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
        [userId, productId, category, query, queryHash, searchBucket]
    );

    const now = Date.now();
    if (now - lastSearchCleanupAt >= searchRetentionMs) {
        await db.promise().execute(
            `DELETE FROM search_events
             WHERE searched_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL ? DAY)`,
            [searchRetentionDays]
        );
        lastSearchCleanupAt = now;
    }
}

async function recordProductView(userId, productId) {
    const viewBucket = Math.floor(
        Date.now() / (viewDeduplicationMinutes * 60 * 1000)
    );
    await db.promise().execute(
        `INSERT INTO product_view_events (customer_id, product_id, view_bucket)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
        [userId, productId, viewBucket]
    );

    const now = Date.now();
    if (now - lastViewCleanupAt >= searchRetentionMs) {
        await db.promise().execute(
            `DELETE FROM product_view_events
             WHERE viewed_at < DATE_SUB(CURRENT_TIMESTAMP, INTERVAL ? DAY)`,
            [viewRetentionDays]
        );
        lastViewCleanupAt = now;
    }
}

function parseProductFields(body) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const location = typeof body.location === "string" ? body.location.trim() : "";
    const unit = typeof body.unit === "string" ? body.unit.trim() : "";
    const brand = typeof body.brand === "string" ? body.brand.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const price = Number(body.price);
    const quantity = Number(body.quantity);
    const requestedStockStatus = typeof body.stockStatus === "string"
        ? body.stockStatus.trim()
        : "Available";

    if (
        name.length < 2 || name.length > 150 ||
        category.length < 1 || category.length > 100 ||
        location.length < 2 || location.length > 200 ||
        unit.length < 1 || unit.length > 30 ||
        brand.length > 100 || description.length > 5000 ||
        !Number.isFinite(price) || price <= 0 || price > 99999999.99 ||
        !Number.isFinite(quantity) || quantity < 0 || quantity > 99999999.99 ||
        !["Available", "Limited Stock", "Out of Stock"].includes(requestedStockStatus)
    ) {
        const error = new Error("Please provide valid product information.");
        error.statusCode = 400;
        throw error;
    }

    return {
        name,
        category,
        price: price.toFixed(2),
        quantity: quantity.toFixed(2),
        unit,
        description,
        brand,
        stockStatus: quantity === 0 ? "Out of Stock" : requestedStockStatus,
        location
    };
}

function handleProductError(res, error, action) {
    if (error.statusCode) {
        return res.status(error.statusCode).json({ message: error.message });
    }

    console.error(`${action} failed:`, error.message);
    return res.status(500).json({ message: `Unable to ${action}.` });
}

router.get("/products/categories", async (req, res) => {
    try {
        const [categories] = await db.promise().query(
            `SELECT DISTINCT product.category
             FROM products AS product
             WHERE ${availableProductFilter}
             ORDER BY product.category`
        );
        return res.json({ categories: categories.map((item) => item.category) });
    } catch (error) {
        return handleProductError(res, error, "load product categories");
    }
});

router.get("/products", optionalAuthenticateToken, async (req, res) => {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
    const conditions = [availableProductFilter];
    const parameters = [];

    if (search) {
        conditions.push("(product.name LIKE ? OR product.description LIKE ? OR product.category LIKE ?)");
        const term = `%${search}%`;
        parameters.push(term, term, term);
    }
    if (category) {
        conditions.push("product.category = ?");
        parameters.push(category);
    }

    try {
        let searchTracked = false;
        const [products] = await db.promise().execute(
            `SELECT product.id, product.farmer_id, product.name, product.category,
                    product.price, product.quantity, product.unit, product.description,
                    product.brand, product.stockStatus, product.location, product.image,
                    product.created_at, farmer.name AS farmer_name, farmer.phone AS farmer_phone,
                    farmer.province AS farmer_province, farmer.district AS farmer_district,
                    farmer.municipality AS farmer_municipality, farmer.ward_number AS farmer_ward,
                    farmer.address_line AS farmer_address_line
             FROM products AS product
             INNER JOIN users AS farmer ON farmer.id = product.farmer_id
             WHERE ${conditions.join(" AND ")}
             ORDER BY product.created_at DESC, product.id DESC`,
            parameters
        );

        const role = String(req.user?.role || "").toLowerCase();
        if (["customer", "user"].includes(role)) {
            const normalizedSearch = normalizeSearchQuery(search);
            const normalizedCategory = normalizeSearchQuery(category);
            const productMatch = normalizedSearch
                ? products.find((product) =>
                    normalizeSearchQuery(product.name) === normalizedSearch
                )
                : null;
            const searchedCategory = normalizedSearch
                ? products.find((product) =>
                    normalizeSearchQuery(product.category) === normalizedSearch
                )?.category
                : null;
            const matchedCategory = productMatch?.category ||
                searchedCategory ||
                (normalizedCategory
                    ? products.find((product) =>
                        normalizeSearchQuery(product.category) === normalizedCategory
                    )?.category
                    : null);
            const normalizedQuery = normalizedSearch || normalizedCategory;

            if (normalizedQuery && (productMatch || matchedCategory)) {
                await recordSearchEvent(
                    req.user.id,
                    normalizedQuery,
                    productMatch?.id || null,
                    matchedCategory || null
                );
                searchTracked = true;
            }
        }

        return res.json({ products, searchTracked });
    } catch (error) {
        return handleProductError(res, error, "load products");
    }
});

router.get("/products/:id", optionalAuthenticateToken, async (req, res) => {
    const productId = Number(req.params.id);
    if (!Number.isSafeInteger(productId) || productId < 1) {
        return res.status(400).json({ message: "Invalid product ID." });
    }

    try {
        const [products] = await db.promise().execute(
            `SELECT product.id, product.farmer_id, product.name, product.category,
                    product.price, product.quantity, product.unit, product.description,
                    product.brand, product.stockStatus, product.location, product.image,
                    product.created_at, farmer.name AS farmer_name, farmer.phone AS farmer_phone,
                    farmer.province AS farmer_province, farmer.district AS farmer_district,
                    farmer.municipality AS farmer_municipality, farmer.ward_number AS farmer_ward,
                    farmer.address_line AS farmer_address_line
             FROM products AS product
             INNER JOIN users AS farmer ON farmer.id = product.farmer_id
             WHERE product.id = ? AND ${availableProductFilter}`,
            [productId]
        );
        if (products.length === 0) {
            return res.status(404).json({ message: "Product not found." });
        }
        if (["customer", "user"].includes(String(req.user?.role || "").toLowerCase())) {
            try {
                await recordProductView(req.user.id, productId);
            } catch (trackingError) {
                console.error("Product view tracking failed:", trackingError.message);
            }
        }
        return res.json({ product: products[0] });
    } catch (error) {
        return handleProductError(res, error, "load product details");
    }
});

router.get(
    "/farmer/products",
    authenticateToken,
    requireRoles("farmer"),
    async (req, res) => {
        try {
            const [products] = await db.promise().execute(
                `SELECT id, farmer_id, name, category, price, quantity, unit,
                        description, brand, stockStatus, location, image,
                        approval_status, approval_reason, created_at, updated_at
                 FROM products
                 WHERE farmer_id = ?
                 ORDER BY created_at DESC, id DESC`,
                [req.user.id]
            );
            return res.json({ products });
        } catch (error) {
            return handleProductError(res, error, "load your products");
        }
    }
);

router.get(
    "/farmer/products/:id",
    authenticateToken,
    requireRoles("farmer"),
    async (req, res) => {
        const productId = Number(req.params.id);
        if (!Number.isSafeInteger(productId) || productId < 1) {
            return res.status(400).json({ message: "Invalid product ID." });
        }

        try {
            const [products] = await db.promise().execute(
                `SELECT id, farmer_id, name, category, price, quantity, unit,
                        description, brand, stockStatus, location, image,
                        approval_status, approval_reason
                 FROM products
                 WHERE id = ? AND farmer_id = ?`,
                [productId, req.user.id]
            );
            if (products.length === 0) {
                return res.status(404).json({ message: "Product not found." });
            }
            return res.json({ product: products[0] });
        } catch (error) {
            return handleProductError(res, error, "load product");
        }
    }
);

router.post(
    "/farmer/products",
    authenticateToken,
    requireRoles("farmer"),
    parseProductImage,
    async (req, res) => {
        let imagePath = null;
        try {
            if (!req.file) {
                return res.status(400).json({ message: "Please upload a product image." });
            }

            const product = parseProductFields(req.body || {});
            imagePath = await saveProductImage(req.file);
            const [result] = await db.promise().execute(
                `INSERT INTO products
                    (farmer_id, name, category, price, quantity, unit, description,
                     brand, stockStatus, location, image, approval_status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
                [
                    req.user.id,
                    product.name,
                    product.category,
                    product.price,
                    product.quantity,
                    product.unit,
                    product.description || null,
                    product.brand || null,
                    product.stockStatus,
                    product.location,
                    imagePath
                ]
            );
            return res.status(201).json({
                message: "Product submitted for administrator approval.",
                product: { id: result.insertId, ...product, image: imagePath, approval_status: "Pending" }
            });
        } catch (error) {
            if (imagePath) {
                try {
                    await removeProductImage(imagePath);
                } catch (cleanupError) {
                    console.error("Unused product image cleanup failed:", cleanupError.message);
                }
            }
            return handleProductError(res, error, "add product");
        }
    }
);

router.put(
    "/farmer/products/:id",
    authenticateToken,
    requireRoles("farmer"),
    parseProductImage,
    async (req, res) => {
        const productId = Number(req.params.id);
        if (!Number.isSafeInteger(productId) || productId < 1) {
            return res.status(400).json({ message: "Invalid product ID." });
        }

        let newImagePath = null;
        try {
            const shouldRemoveImage = req.body?.removeImage === "true";
            if (
                (req.body?.removeImage !== undefined &&
                    !["true", "false", true, false].includes(req.body.removeImage)) ||
                (req.file && shouldRemoveImage)
            ) {
                return res.status(400).json({ message: "Choose a new image or request image removal, not both." });
            }
            const product = parseProductFields(req.body || {});
            const [existing] = await db.promise().execute(
                "SELECT image FROM products WHERE id = ? AND farmer_id = ?",
                [productId, req.user.id]
            );
            if (existing.length === 0) {
                return res.status(404).json({ message: "Product not found." });
            }

            if (req.file) {
                newImagePath = await saveProductImage(req.file);
            }
            const imagePath = newImagePath || (shouldRemoveImage ? null : existing[0].image);
            await db.promise().execute(
                `UPDATE products
                 SET name = ?, category = ?, price = ?, quantity = ?, unit = ?,
                     description = ?, brand = ?, stockStatus = ?, location = ?, image = ?,
                     approval_status = 'Pending', approval_reason = NULL,
                     approval_reviewed_at = NULL, approval_reviewed_by = NULL
                 WHERE id = ? AND farmer_id = ?`,
                [
                    product.name,
                    product.category,
                    product.price,
                    product.quantity,
                    product.unit,
                    product.description || null,
                    product.brand || null,
                    product.stockStatus,
                    product.location,
                    imagePath,
                    productId,
                    req.user.id
                ]
            );

            if ((newImagePath || shouldRemoveImage) && existing[0].image) {
                try {
                    await removeProductImage(existing[0].image);
                } catch (cleanupError) {
                    console.error("Replaced product image cleanup failed:", cleanupError.message);
                }
            }
            return res.json({
                message: "Product updated and submitted for approval.",
                product: { id: productId, ...product, image: imagePath, approval_status: "Pending" }
            });
        } catch (error) {
            if (newImagePath) {
                try {
                    await removeProductImage(newImagePath);
                } catch (cleanupError) {
                    console.error("Unused updated product image cleanup failed:", cleanupError.message);
                }
            }
            return handleProductError(res, error, "update product");
        }
    }
);

router.delete(
    "/farmer/products/:id",
    authenticateToken,
    requireRoles("farmer"),
    async (req, res) => {
        const productId = Number(req.params.id);
        if (!Number.isSafeInteger(productId) || productId < 1) {
            return res.status(400).json({ message: "Invalid product ID." });
        }

        try {
            const [products] = await db.promise().execute(
                "SELECT image FROM products WHERE id = ? AND farmer_id = ?",
                [productId, req.user.id]
            );
            if (products.length === 0) {
                return res.status(404).json({ message: "Product not found." });
            }

            try {
                await db.promise().execute(
                    "DELETE FROM products WHERE id = ? AND farmer_id = ?",
                    [productId, req.user.id]
                );
            } catch (error) {
                if (error.code === "ER_ROW_IS_REFERENCED_2") {
                    return res.status(409).json({
                        message: "This product is part of an order and cannot be deleted."
                    });
                }
                throw error;
            }

            if (products[0].image) {
                try {
                    await removeProductImage(products[0].image);
                } catch (cleanupError) {
                    console.error("Deleted product image cleanup failed:", cleanupError.message);
                }
            }
            return res.json({ message: "Product deleted." });
        } catch (error) {
            return handleProductError(res, error, "delete product");
        }
    }
);

export default router;
