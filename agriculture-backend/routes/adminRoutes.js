import express from "express";
import db from "../config/db.js";
import { authenticateToken, requireAdmin } from "../middleware/authMiddleware.js";
import { withTransaction } from "../database/withTransaction.js";
import {
    parseProfilePicture,
    removeProfilePicture,
    saveProfilePicture
} from "../middleware/profilePictureUpload.js";
import { formatNepalAddress, resolveNepalAddress } from "../lib/nepalAddress.js";

const router = express.Router();

router.use(authenticateToken, requireAdmin);

function createRequestError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function handleProfileRequestError(res, error, action) {
    if (error.statusCode) {
        return res.status(error.statusCode).json({ message: error.message });
    }

    if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ message: "The requested email address is already in use." });
    }

    console.error(`${action} failed:`, error.message);
    return res.status(500).json({ message: `Unable to ${action}.` });
}

router.get("/me", (req, res) => {
    res.json({
        user: {
            id: req.user.id,
            name: req.user.name,
            email: req.user.email,
            role: req.user.role
        }
    });
});

router.get("/profile-update-requests", async (req, res) => {
    const { status } = req.query;
    if (status && !["Pending", "Approved", "Rejected"].includes(status)) {
        return res.status(400).json({ message: "Invalid request status filter." });
    }

    try {
        const sql = `
            SELECT request.id, request.user_id, request.requested_name,
                   request.requested_email, request.requested_phone,
                   request.requested_address, request.requested_address_line,
                   request.requested_province, request.requested_district,
                   request.requested_municipality, request.requested_ward_number,
                   request.requested_profile_picture,
                   request.remove_profile_picture, request.status,
                   request.rejection_reason, request.created_at,
                   request.reviewed_at, request.reviewed_by,
                   account.name AS current_name, account.email AS current_email,
                   account.phone AS current_phone, account.address AS current_address,
                   account.address_line AS current_address_line,
                   account.province AS current_province,
                   account.district AS current_district,
                   account.municipality AS current_municipality,
                   account.ward_number AS current_ward_number,
                   account.profile_picture AS current_profile_picture,
                   account.role AS account_role
            FROM profile_update_requests AS request
            INNER JOIN users AS account ON account.id = request.user_id
            ${status ? "WHERE request.status = ?" : ""}
            ORDER BY request.created_at DESC, request.id DESC
        `;
        const [requests] = status
            ? await db.promise().execute(sql, [status])
            : await db.promise().query(sql);

        return res.json({ requests });
    } catch (error) {
        console.error("Admin profile request lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to load profile update requests." });
    }
});

router.put("/profile-update-requests/:id/approve", async (req, res) => {
    const requestId = Number(req.params.id);
    if (!Number.isSafeInteger(requestId) || requestId < 1) {
        return res.status(400).json({ message: "Invalid profile update request ID." });
    }

    try {
        const cleanup = await withTransaction(async (connection) => {
            const [requests] = await connection.execute(
                "SELECT * FROM profile_update_requests WHERE id = ? FOR UPDATE",
                [requestId]
            );
            if (requests.length === 0) {
                throw createRequestError(404, "Profile update request not found.");
            }

            const request = requests[0];
            if (request.status !== "Pending") {
                throw createRequestError(409, "This profile update request has already been reviewed.");
            }

            const [users] = await connection.execute(
                "SELECT id, profile_picture FROM users WHERE id = ? FOR UPDATE",
                [request.user_id]
            );
            if (users.length === 0) {
                throw createRequestError(404, "The requesting user no longer exists.");
            }

            const [emailOwners] = await connection.execute(
                "SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1",
                [request.requested_email, request.user_id]
            );
            if (emailOwners.length > 0) {
                throw createRequestError(409, "The requested email address is already in use.");
            }

            const currentPicture = users[0].profile_picture;
            const profilePicture = request.remove_profile_picture
                ? null
                : request.requested_profile_picture || currentPicture;

            await connection.execute(
                `UPDATE users
                 SET name = ?, email = ?, phone = ?, address = ?, address_line = ?,
                     province = ?, district = ?, municipality = ?, ward_number = ?,
                     profile_picture = ?
                 WHERE id = ?`,
                [
                    request.requested_name,
                    request.requested_email,
                    request.requested_phone,
                    request.requested_address,
                    request.requested_address_line,
                    request.requested_province,
                    request.requested_district,
                    request.requested_municipality,
                    request.requested_ward_number,
                    profilePicture,
                    request.user_id
                ]
            );

            await connection.execute(
                `UPDATE profile_update_requests
                 SET status = 'Approved', rejection_reason = NULL,
                     reviewed_at = CURRENT_TIMESTAMP, reviewed_by = ?
                 WHERE id = ?`,
                [req.user.id, requestId]
            );

            await connection.execute(
                "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
                [request.user_id, "Your profile has been successfully updated."]
            );

            let deleteOldPicture = false;
            if (currentPicture && currentPicture !== profilePicture) {
                const [references] = await connection.execute(
                    "SELECT COUNT(*) AS count FROM profile_update_requests WHERE requested_profile_picture = ?",
                    [currentPicture]
                );
                deleteOldPicture = Number(references[0].count) === 0;
            }

            return { oldPicture: currentPicture, deleteOldPicture };
        });

        if (cleanup.deleteOldPicture) {
            try {
                await removeProfilePicture(cleanup.oldPicture);
            } catch (cleanupError) {
                console.error("Unused approved profile picture cleanup failed:", cleanupError.message);
            }
        }

        return res.json({
            message: "Profile update request approved.",
            requestId,
            status: "Approved"
        });
    } catch (error) {
        return handleProfileRequestError(res, error, "approve profile update request");
    }
});

router.put("/profile-update-requests/:id/reject", async (req, res) => {
    const requestId = Number(req.params.id);
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (!Number.isSafeInteger(requestId) || requestId < 1) {
        return res.status(400).json({ message: "Invalid profile update request ID." });
    }
    if (!reason || reason.length > 1000) {
        return res.status(400).json({ message: "Provide a rejection reason of 1,000 characters or fewer." });
    }

    try {
        await withTransaction(async (connection) => {
            const [requests] = await connection.execute(
                "SELECT user_id, status FROM profile_update_requests WHERE id = ? FOR UPDATE",
                [requestId]
            );
            if (requests.length === 0) {
                throw createRequestError(404, "Profile update request not found.");
            }
            if (requests[0].status !== "Pending") {
                throw createRequestError(409, "This profile update request has already been reviewed.");
            }

            await connection.execute(
                `UPDATE profile_update_requests
                 SET status = 'Rejected', rejection_reason = ?,
                     reviewed_at = CURRENT_TIMESTAMP, reviewed_by = ?
                 WHERE id = ?`,
                [reason, req.user.id, requestId]
            );
            await connection.execute(
                "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
                [
                    requests[0].user_id,
                    `Your profile update request was rejected. Please review the administrator's feedback: ${reason}`
                ]
            );
        });

        return res.json({
            message: "Profile update request rejected.",
            requestId,
            status: "Rejected",
            rejectionReason: reason
        });
    } catch (error) {
        return handleProfileRequestError(res, error, "reject profile update request");
    }
});

router.get("/overview", async (req, res) => {
    try {
        const [users] = await db.promise().query(
            "SELECT COUNT(*) AS count FROM users WHERE UPPER(role) IN ('CUSTOMER', 'FARMER')"
        );
        const [products] = await db.promise().query("SELECT COUNT(*) AS count FROM products");
        const [orders] = await db.promise().query("SELECT COUNT(*) AS count FROM orders");
        const [pendingProducts] = await db.promise().query(
            "SELECT COUNT(*) AS count FROM products WHERE approval_status = 'Pending'"
        );

        return res.json({
            users: users[0].count,
            products: products[0].count,
            orders: orders[0].count,
            pendingProducts: pendingProducts[0].count
        });
    } catch (error) {
        console.error("Admin overview query failed:", error.message);
        return res.status(500).json({ message: "Unable to load admin dashboard." });
    }
});

router.get("/users", async (req, res) => {
    try {
        const [users] = await db.promise().query(
            `SELECT id, name, email, phone, age, gender, role, is_active,
                    profile_picture, province, district, municipality, ward_number,
                    address, created_at
             FROM users
             WHERE UPPER(role) IN ('USER', 'CUSTOMER', 'FARMER')
             ORDER BY id DESC`
        );

        return res.json({ users });
    } catch (error) {
        console.error("Admin users query failed:", error.message);
        return res.status(500).json({ message: "Unable to load users." });
    }
});

router.get("/users/:id", async (req, res) => {
    const userId = Number(req.params.id);
    if (!Number.isSafeInteger(userId) || userId < 1) {
        return res.status(400).json({ message: "Invalid user ID." });
    }

    try {
        const [users] = await db.promise().execute(
            `SELECT id, name, email, phone, age, gender, role, is_active,
                    profile_picture, province, district, municipality, ward_number,
                    address, created_at
             FROM users
             WHERE id = ? AND UPPER(role) IN ('USER', 'CUSTOMER', 'FARMER')
             LIMIT 1`,
            [userId]
        );
        if (users.length === 0) {
            return res.status(404).json({ message: "User not found." });
        }
        return res.json({ user: users[0] });
    } catch (error) {
        console.error("Admin user lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to load user details." });
    }
});

router.put("/users/:id", parseProfilePicture, async (req, res) => {
    const userId = Number(req.params.id);
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const age = Number(body.age);
    const gender = typeof body.gender === "string" ? body.gender.trim() : "";
    const role = typeof body.role === "string" ? body.role.trim().toLowerCase() : "";
    const addressSelection = resolveNepalAddress({
        province: body.province,
        district: body.district,
        municipality: body.municipality,
        ward_number: body.ward_number
    });
    const removePicture = body.removeProfilePicture === true ||
        body.removeProfilePicture === "true";

    if (!Number.isSafeInteger(userId) || userId < 1) {
        return res.status(400).json({ message: "Invalid user ID." });
    }
    if (
        name.length < 2 || name.length > 100 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150 ||
        !/^(?:\+977)?9\d{9}$/.test(phone) ||
        !Number.isSafeInteger(age) || age < 13 || age > 120 ||
        !["Male", "Female", "Other"].includes(gender) ||
        !["user", "customer", "farmer"].includes(role) ||
        !addressSelection ||
        (body.removeProfilePicture !== undefined &&
            ![true, false, "true", "false"].includes(body.removeProfilePicture)) ||
        (req.file && removePicture)
    ) {
        return res.status(400).json({
            message: "Please provide valid user details and a complete Nepal address."
        });
    }

    let uploadedPicture = null;
    let updateResult;
    try {
        if (req.file) {
            uploadedPicture = await saveProfilePicture(req.file);
        }

        updateResult = await withTransaction(async (connection) => {
            const [users] = await connection.execute(
                `SELECT id, address_line, profile_picture, created_at, is_active
                 FROM users
                 WHERE id = ? AND UPPER(role) IN ('USER', 'CUSTOMER', 'FARMER')
                 FOR UPDATE`,
                [userId]
            );
            if (users.length === 0) {
                throw createRequestError(404, "User not found.");
            }

            const [emailOwners] = await connection.execute(
                "SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1",
                [email, userId]
            );
            if (emailOwners.length > 0) {
                throw createRequestError(409, "The email address is already in use.");
            }

            const currentUser = users[0];
            const profilePicture = uploadedPicture ||
                (removePicture ? null : currentUser.profile_picture);
            const address = formatNepalAddress(currentUser.address_line, addressSelection);
            await connection.execute(
                `UPDATE users
                 SET name = ?, email = ?, phone = ?, age = ?, gender = ?, role = ?,
                     address = ?, province = ?, district = ?, municipality = ?,
                     ward_number = ?, profile_picture = ?
                 WHERE id = ?`,
                [
                    name,
                    email,
                    phone,
                    age,
                    gender,
                    role,
                    address,
                    addressSelection.province,
                    addressSelection.district,
                    addressSelection.municipality.name,
                    addressSelection.wardNumber,
                    profilePicture,
                    userId
                ]
            );

            let deleteOldPicture = false;
            if (currentUser.profile_picture && currentUser.profile_picture !== profilePicture) {
                const [references] = await connection.execute(
                    "SELECT COUNT(*) AS count FROM profile_update_requests WHERE requested_profile_picture = ?",
                    [currentUser.profile_picture]
                );
                deleteOldPicture = Number(references[0].count) === 0;
            }

            return {
                oldPicture: currentUser.profile_picture,
                deleteOldPicture,
                user: {
                    id: userId,
                    name,
                    email,
                    phone,
                    age,
                    gender,
                    role,
                    is_active: Number(currentUser.is_active),
                    profile_picture: profilePicture,
                    province: addressSelection.province,
                    district: addressSelection.district,
                    municipality: addressSelection.municipality.name,
                    ward_number: addressSelection.wardNumber,
                    address,
                    created_at: currentUser.created_at
                }
            };
        });
    } catch (error) {
        if (uploadedPicture) {
            try {
                await removeProfilePicture(uploadedPicture);
            } catch (cleanupError) {
                console.error("Unused admin-uploaded profile picture cleanup failed:", cleanupError.message);
            }
        }
        return handleProfileRequestError(res, error, "update user");
    }

    if (updateResult.deleteOldPicture) {
        try {
            await removeProfilePicture(updateResult.oldPicture);
        } catch (cleanupError) {
            console.error("Old admin-managed profile picture cleanup failed:", cleanupError.message);
        }
    }

    return res.json({ message: "User details updated.", user: updateResult.user });
});

router.patch("/users/:id/status", async (req, res) => {
    const userId = Number(req.params.id);
    const isActive = req.body?.is_active;
    if (!Number.isSafeInteger(userId) || userId < 1) {
        return res.status(400).json({ message: "Invalid user ID." });
    }
    if (typeof isActive !== "boolean") {
        return res.status(400).json({ message: "Account status must be active or inactive." });
    }

    try {
        const user = await withTransaction(async (connection) => {
            const [users] = await connection.execute(
                `SELECT id, role
                 FROM users
                 WHERE id = ? AND UPPER(role) IN ('USER', 'CUSTOMER', 'FARMER')
                 FOR UPDATE`,
                [userId]
            );
            if (users.length === 0) {
                throw createRequestError(404, "Customer or farmer account not found.");
            }

            await connection.execute(
                "UPDATE users SET is_active = ? WHERE id = ?",
                [isActive ? 1 : 0, userId]
            );
            return { id: userId, is_active: isActive };
        });
        return res.json({
            message: `Account ${isActive ? "activated" : "deactivated"}.`,
            user
        });
    } catch (error) {
        return handleProfileRequestError(res, error, "update account status");
    }
});

router.get("/categories", async (req, res) => {
    try {
        const [categories] = await db.promise().query(
            `SELECT category,
                    COUNT(*) AS product_count,
                    SUM(CASE
                        WHEN approval_status = 'Approved'
                             AND quantity > 0
                             AND stockStatus <> 'Out of Stock' THEN 1
                        ELSE 0
                    END) AS published_count
             FROM products
             GROUP BY category
             ORDER BY category`
        );
        return res.json({ categories });
    } catch (error) {
        console.error("Admin category lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to load product categories." });
    }
});

router.get("/reports", async (req, res) => {
    try {
        const [[userCounts]] = await db.promise().query(
            `SELECT
                SUM(CASE WHEN UPPER(role) = 'CUSTOMER' THEN 1 ELSE 0 END) AS customers,
                SUM(CASE WHEN UPPER(role) = 'FARMER' THEN 1 ELSE 0 END) AS farmers
             FROM users
             WHERE UPPER(role) IN ('CUSTOMER', 'FARMER')`
        );
        const [products] = await db.promise().query(
            `SELECT approval_status AS status, COUNT(*) AS count
             FROM products
             GROUP BY approval_status
             ORDER BY approval_status`
        );
        const [orders] = await db.promise().query(
            `SELECT status, COUNT(*) AS count
             FROM orders
             GROUP BY status
             ORDER BY status`
        );
        const [payments] = await db.promise().query(
            `SELECT payment_status AS status, COUNT(*) AS count,
                    COALESCE(SUM(amount), 0) AS amount
             FROM payments
             GROUP BY payment_status
             ORDER BY payment_status`
        );

        return res.json({
            users: {
                customers: Number(userCounts.customers || 0),
                farmers: Number(userCounts.farmers || 0)
            },
            products: products.map((item) => ({
                status: item.status,
                count: Number(item.count)
            })),
            orders: orders.map((item) => ({
                status: item.status,
                count: Number(item.count)
            })),
            payments: payments.map((item) => ({
                status: item.status,
                count: Number(item.count),
                amount: Number(item.amount)
            }))
        });
    } catch (error) {
        console.error("Admin report query failed:", error.message);
        return res.status(500).json({ message: "Unable to load reports." });
    }
});

router.get("/products", async (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : "";
    if (status && !["Pending", "Approved", "Rejected"].includes(status)) {
        return res.status(400).json({ message: "Invalid product approval status." });
    }

    try {
        const [products] = status
            ? await db.promise().execute(
                `SELECT product.id, product.farmer_id, product.name, product.category,
                        product.price, product.quantity, product.unit, product.description,
                        product.brand, product.stockStatus, product.location, product.image,
                        product.approval_status, product.approval_reason, product.created_at,
                        farmer.name AS farmer_name, farmer.email AS farmer_email
                 FROM products AS product
                 INNER JOIN users AS farmer ON farmer.id = product.farmer_id
                 WHERE product.approval_status = ?
                 ORDER BY product.created_at DESC, product.id DESC`,
                [status]
            )
            : await db.promise().query(
                `SELECT product.id, product.farmer_id, product.name, product.category,
                        product.price, product.quantity, product.unit, product.description,
                        product.brand, product.stockStatus, product.location, product.image,
                        product.approval_status, product.approval_reason, product.created_at,
                        farmer.name AS farmer_name, farmer.email AS farmer_email
                 FROM products AS product
                 INNER JOIN users AS farmer ON farmer.id = product.farmer_id
                 ORDER BY product.created_at DESC, product.id DESC`
            );
        return res.json({ products });
    } catch (error) {
        console.error("Admin product lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to load products." });
    }
});

router.put("/products/:id/approval", async (req, res) => {
    const productId = Number(req.params.id);
    const status = typeof req.body?.status === "string" ? req.body.status : "";
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (!Number.isSafeInteger(productId) || productId < 1) {
        return res.status(400).json({ message: "Invalid product ID." });
    }
    if (!["Approved", "Rejected"].includes(status) || reason.length > 1000) {
        return res.status(400).json({ message: "Provide a valid product review decision and reason." });
    }

    try {
        const [products] = await db.promise().execute(
            "SELECT id, farmer_id, approval_status FROM products WHERE id = ?",
            [productId]
        );
        if (products.length === 0) {
            return res.status(404).json({ message: "Product not found." });
        }
        await db.promise().execute(
            `UPDATE products
             SET approval_status = ?, approval_reason = ?, approval_reviewed_at = CURRENT_TIMESTAMP,
                 approval_reviewed_by = ?
             WHERE id = ?`,
            [status, status === "Rejected" ? reason || null : null, req.user.id, productId]
        );
        await db.promise().execute(
            "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
            [
                products[0].farmer_id,
                status === "Approved"
                    ? `Your product #${productId} has been approved and is now eligible for publication.`
                    : `Your product #${productId} was not approved.${reason ? ` Reason: ${reason}` : ""}`
            ]
        );
        return res.json({ message: `Product ${status.toLowerCase()}.`, status });
    } catch (error) {
        console.error("Product approval update failed:", error.message);
        return res.status(500).json({ message: "Unable to update product approval." });
    }
});

router.get("/orders", async (req, res) => {
    try {
        const [rows] = await db.promise().query(
            `SELECT orders.id AS order_id, orders.customer_id, orders.total_amount,
                    orders.shipping_address, orders.status AS order_status,
                    orders.created_at AS order_created_at, customer.name AS customer_name,
                    item.id AS item_id, item.product_id, item.farmer_id, item.quantity,
                    item.unit, item.price, item.subtotal, product.name AS product_name,
                    payment.id AS payment_id, payment.payment_method,
                    payment.amount AS payment_amount, payment.payment_status,
                    delivery.delivery_status, delivery.tracking_number
             FROM orders
             INNER JOIN users AS customer ON customer.id = orders.customer_id
             LEFT JOIN order_items AS item ON item.order_id = orders.id
             LEFT JOIN products AS product ON product.id = item.product_id
             LEFT JOIN payments AS payment ON payment.order_id = orders.id
             LEFT JOIN deliveries AS delivery ON delivery.order_id = orders.id
             ORDER BY orders.created_at DESC, orders.id DESC, item.id`
        );
        const orders = new Map();
        for (const row of rows) {
            if (!orders.has(row.order_id)) {
                orders.set(row.order_id, {
                    id: row.order_id,
                    customer_id: row.customer_id,
                    customer_name: row.customer_name,
                    total_amount: row.total_amount,
                    shipping_address: row.shipping_address,
                    status: row.order_status,
                    created_at: row.order_created_at,
                    payment: row.payment_id ? {
                        id: row.payment_id,
                        method: row.payment_method,
                        amount: row.payment_amount,
                        status: row.payment_status
                    } : null,
                    delivery: {
                        status: row.delivery_status,
                        tracking_number: row.tracking_number
                    },
                    items: []
                });
            }
            if (row.item_id) {
                orders.get(row.order_id).items.push({
                    product_id: row.product_id,
                    farmer_id: row.farmer_id,
                    name: row.product_name,
                    quantity: row.quantity,
                    unit: row.unit,
                    price: row.price,
                    subtotal: row.subtotal
                });
            }
        }
        return res.json({ orders: [...orders.values()] });
    } catch (error) {
        console.error("Admin order lookup failed:", error.message);
        return res.status(500).json({ message: "Unable to load orders." });
    }
});

router.put("/orders/:id/status", async (req, res) => {
    const orderId = Number(req.params.id);
    const nextStatus = typeof req.body?.status === "string" ? req.body.status : "";
    const statusTransitions = {
        Pending: ["Confirmed", "Cancelled"],
        Confirmed: ["Processing", "Cancelled"],
        Processing: ["Shipped", "Cancelled"],
        Shipped: ["Delivered"],
        Delivered: [],
        Cancelled: []
    };
    if (!Number.isSafeInteger(orderId) || orderId < 1) {
        return res.status(400).json({ message: "Invalid order ID." });
    }
    if (!Object.hasOwn(statusTransitions, nextStatus)) {
        return res.status(400).json({ message: "Invalid order status." });
    }

    try {
        await withTransaction(async (connection) => {
            const [orders] = await connection.execute(
                "SELECT id, customer_id, status FROM orders WHERE id = ? FOR UPDATE",
                [orderId]
            );
            if (orders.length === 0) {
                throw createRequestError(404, "Order not found.");
            }
            const previousStatus = orders[0].status;
            if (!statusTransitions[previousStatus]?.includes(nextStatus)) {
                throw createRequestError(409, `Order cannot move from ${previousStatus} to ${nextStatus}.`);
            }

            if (nextStatus === "Cancelled") {
                const [payments] = await connection.execute(
                    "SELECT payment_status FROM payments WHERE order_id = ? FOR UPDATE",
                    [orderId]
                );
                if (payments.some((payment) => payment.payment_status === "Paid")) {
                    throw createRequestError(409, "Mark the paid amount as refunded before cancelling this order.");
                }

                const [items] = await connection.execute(
                    "SELECT product_id, quantity FROM order_items WHERE order_id = ?",
                    [orderId]
                );
                for (const item of items) {
                    await connection.execute(
                        `UPDATE products
                         SET quantity = quantity + ?,
                             stockStatus = CASE
                                 WHEN stockStatus = 'Out of Stock'
                                      AND approval_status = 'Approved' THEN 'Available'
                                 ELSE stockStatus
                             END
                         WHERE id = ?`,
                        [item.quantity, item.product_id]
                    );
                }
            }

            await connection.execute(
                "UPDATE orders SET status = ? WHERE id = ?",
                [nextStatus, orderId]
            );
            const deliveryStatus = {
                Confirmed: "Assigned",
                Processing: "Picked Up",
                Shipped: "In Transit",
                Delivered: "Delivered",
                Cancelled: "Failed"
            }[nextStatus];
            await connection.execute(
                `UPDATE deliveries SET delivery_status = ?,
                    delivery_date = CASE WHEN ? = 'Delivered' THEN CURRENT_TIMESTAMP ELSE delivery_date END
                 WHERE order_id = ?`,
                [deliveryStatus, deliveryStatus, orderId]
            );
            await connection.execute(
                "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
                [orders[0].customer_id, `Order #${orderId} status updated to ${nextStatus}.`]
            );
            const [farmers] = await connection.execute(
                "SELECT DISTINCT farmer_id FROM order_items WHERE order_id = ?",
                [orderId]
            );
            for (const farmer of farmers) {
                await connection.execute(
                    "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
                    [farmer.farmer_id, `Order #${orderId} status updated to ${nextStatus}.`]
                );
            }
        });
        return res.json({ message: "Order status updated.", status: nextStatus });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        console.error("Admin order status update failed:", error.message);
        return res.status(500).json({ message: "Unable to update order status." });
    }
});

router.put("/payments/:id/status", async (req, res) => {
    const paymentId = Number(req.params.id);
    const status = typeof req.body?.status === "string" ? req.body.status : "";
    if (!Number.isSafeInteger(paymentId) || paymentId < 1) {
        return res.status(400).json({ message: "Invalid payment ID." });
    }
    if (!["Pending", "Paid", "Failed", "Refunded"].includes(status)) {
        return res.status(400).json({ message: "Invalid payment status." });
    }

    try {
        await withTransaction(async (connection) => {
            const [payments] = await connection.execute(
                `SELECT payment.id, payment.payment_status, payment.order_id,
                        payment.payment_method, orders.customer_id,
                        orders.status AS order_status
                 FROM payments AS payment
                 INNER JOIN orders ON orders.id = payment.order_id
                 WHERE payment.id = ?
                 FOR UPDATE`,
                [paymentId]
            );
            if (payments.length === 0) {
                throw createRequestError(404, "Payment not found.");
            }

            const payment = payments[0];
            if (status === "Paid") {
                if (payment.payment_method === "Cash at Pickup") {
                    throw createRequestError(
                        409,
                        "Cash at Pickup can only be confirmed by the farmer after collection."
                    );
                }
                throw createRequestError(
                    409,
                    "Online payments must be marked Paid by a configured backend gateway verifier."
                );
            }
            const allowedTransitions = {
                Pending: ["Paid", "Failed"],
                Paid: ["Refunded"],
                Failed: ["Pending", "Paid"],
                Refunded: []
            };
            if (!allowedTransitions[payment.payment_status]?.includes(status)) {
                throw createRequestError(
                    409,
                    `Payment cannot move from ${payment.payment_status} to ${status}.`
                );
            }
            if (payment.order_status === "Cancelled" && status === "Paid") {
                throw createRequestError(409, "A cancelled order cannot be marked as paid.");
            }

            await connection.execute(
                "UPDATE payments SET payment_status = ?, payment_date = CURRENT_TIMESTAMP WHERE id = ?",
                [status, paymentId]
            );
            await connection.execute(
                "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
                [
                    payment.customer_id,
                    `Payment for order #${payment.order_id} is now ${status.toLowerCase()}.`
                ]
            );
            const [farmers] = await connection.execute(
                "SELECT DISTINCT farmer_id FROM order_items WHERE order_id = ?",
                [payment.order_id]
            );
            for (const farmer of farmers) {
                await connection.execute(
                    "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
                    [
                        farmer.farmer_id,
                        `Payment for order #${payment.order_id} is now ${status.toLowerCase()}.`
                    ]
                );
            }
        });
        return res.json({ message: "Payment status updated.", status });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ message: error.message });
        }
        console.error("Admin payment status update failed:", error.message);
        return res.status(500).json({ message: "Unable to update payment status." });
    }
});

export default router;
