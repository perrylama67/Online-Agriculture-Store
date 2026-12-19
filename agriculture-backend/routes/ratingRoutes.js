import express from "express";
import db from "../config/db.js";
import { withTransaction } from "../database/withTransaction.js";
import { authenticateToken, requireRoles } from "../middleware/authMiddleware.js";

const router = express.Router();
const customerRoles = ["customer", "user"];

function validId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function handleRatingError(res, error, action) {
    if (error.statusCode) {
        return res.status(error.statusCode).json({ message: error.message });
    }
    console.error(`${action} failed:`, error.message);
    return res.status(500).json({ message: `Unable to ${action}.` });
}

router.get("/products/:productId/ratings", async (req, res) => {
    const productId = validId(req.params.productId);
    if (!productId) {
        return res.status(400).json({ message: "Invalid product ID." });
    }

    try {
        const [[summary]] = await db.promise().execute(
            `SELECT COUNT(*) AS rating_count, AVG(rating) AS average_rating
             FROM reviews
             WHERE product_id = ? AND order_item_id IS NOT NULL`,
            [productId]
        );
        const [reviews] = await db.promise().execute(
            `SELECT review.rating, review.comment, review.created_at
             FROM reviews AS review
             WHERE review.product_id = ?
               AND review.order_item_id IS NOT NULL
               AND review.comment IS NOT NULL
               AND TRIM(review.comment) <> ''
             ORDER BY review.created_at DESC, review.id DESC`,
            [productId]
        );

        return res.json({
            ratingCount: Number(summary.rating_count),
            averageRating: summary.average_rating === null
                ? null
                : Number(Number(summary.average_rating).toFixed(2)),
            reviews
        });
    } catch (error) {
        return handleRatingError(res, error, "load product ratings");
    }
});

router.get(
    "/customer/rating-invitations/next",
    authenticateToken,
    requireRoles(...customerRoles),
    async (req, res) => {
        try {
            const invitation = await withTransaction(async (connection) => {
                const [orders] = await connection.execute(
                    `SELECT orders.id
                     FROM orders
                     WHERE orders.customer_id = ?
                       AND orders.status = 'Completed'
                       AND orders.rating_prompt_shown_at IS NULL
                       AND EXISTS (
                           SELECT 1 FROM payments
                           WHERE payments.order_id = orders.id
                             AND payments.payment_status = 'Paid'
                       )
                       AND EXISTS (
                           SELECT 1
                           FROM order_items AS candidate
                           LEFT JOIN reviews AS existing
                             ON existing.order_item_id = candidate.id
                            AND existing.customer_id = orders.customer_id
                           WHERE candidate.order_id = orders.id
                             AND existing.id IS NULL
                       )
                     ORDER BY orders.updated_at, orders.id
                     LIMIT 1
                     FOR UPDATE`,
                    [req.user.id]
                );
                if (orders.length === 0) return null;

                const orderId = orders[0].id;
                await connection.execute(
                    `UPDATE orders
                     SET rating_prompt_shown_at = CURRENT_TIMESTAMP
                     WHERE id = ? AND rating_prompt_shown_at IS NULL`,
                    [orderId]
                );

                const [items] = await connection.execute(
                    `SELECT item.id AS order_item_id, item.product_id,
                            item.quantity, item.unit, item.price, item.subtotal,
                            product.name AS product_name, product.image AS product_image,
                            farmer.name AS farmer_name
                     FROM order_items AS item
                     INNER JOIN orders ON orders.id = item.order_id
                     INNER JOIN products AS product ON product.id = item.product_id
                     INNER JOIN users AS farmer ON farmer.id = item.farmer_id
                     LEFT JOIN reviews AS existing
                       ON existing.order_item_id = item.id
                      AND existing.customer_id = orders.customer_id
                     WHERE item.order_id = ?
                       AND existing.id IS NULL
                     ORDER BY item.id`,
                    [orderId]
                );
                return { orderId, items };
            });

            return res.json({ invitation });
        } catch (error) {
            return handleRatingError(res, error, "load rating invitation");
        }
    }
);

router.post(
    "/ratings",
    authenticateToken,
    requireRoles(...customerRoles),
    async (req, res) => {
        const orderItemId = validId(req.body?.orderItemId);
        const rating = Number(req.body?.rating);
        const comment = typeof req.body?.comment === "string"
            ? req.body.comment.trim()
            : "";

        if (!orderItemId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({
                message: "Choose a whole-number rating from 1 to 5."
            });
        }
        if (comment.length > 2000) {
            return res.status(400).json({
                message: "Reviews must be 2,000 characters or fewer."
            });
        }

        try {
            const review = await withTransaction(async (connection) => {
                const [purchases] = await connection.execute(
                    `SELECT orders.id AS order_id, orders.status AS order_status,
                            payment.payment_status, item.id AS order_item_id,
                            item.product_id, item.farmer_id
                     FROM order_items AS item
                     INNER JOIN orders ON orders.id = item.order_id
                     INNER JOIN payments AS payment ON payment.order_id = orders.id
                     WHERE item.id = ? AND orders.customer_id = ?
                     FOR UPDATE`,
                    [orderItemId, req.user.id]
                );
                if (purchases.length === 0) {
                    const error = new Error("This purchase could not be found.");
                    error.statusCode = 404;
                    throw error;
                }

                const purchase = purchases[0];
                if (purchase.order_status !== "Completed" ||
                    purchase.payment_status !== "Paid") {
                    const error = new Error(
                        "You can rate a product only after its order is completed and paid."
                    );
                    error.statusCode = 409;
                    throw error;
                }

                await connection.execute(
                    `INSERT INTO reviews
                        (customer_id, product_id, order_id, order_item_id, farmer_id, rating, comment)
                     VALUES (?, ?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE
                        rating = VALUES(rating),
                        comment = VALUES(comment),
                        updated_at = CURRENT_TIMESTAMP`,
                    [
                        req.user.id,
                        purchase.product_id,
                        purchase.order_id,
                        purchase.order_item_id,
                        purchase.farmer_id,
                        rating,
                        comment || null
                    ]
                );
                const [savedReviews] = await connection.execute(
                    `SELECT id, rating, comment, created_at, updated_at
                     FROM reviews
                     WHERE order_item_id = ? AND customer_id = ?`,
                    [orderItemId, req.user.id]
                );
                return savedReviews[0];
            });

            return res.status(200).json({ review });
        } catch (error) {
            return handleRatingError(res, error, "submit product rating");
        }
    }
);

export default router;
