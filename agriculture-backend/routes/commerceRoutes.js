import express from "express";
import db from "../config/db.js";
import { authenticateToken, requireRoles } from "../middleware/authMiddleware.js";
import { withTransaction } from "../database/withTransaction.js";
import {
    diversifyRecommendations,
    rankRecommendations
} from "../lib/recommendations.js";
import { canCompleteOrder, farmerOrderTransitions } from "../lib/orderWorkflow.js";
import { createSaleNotifications } from "../lib/saleNotifications.js";

const router = express.Router();
const buyerRoles = ["customer", "user", "farmer"];
const paymentMethods = new Set(["Cash at Pickup"]);

function validQuantity(value) {
    const quantity = Number(value);
    return Number.isFinite(quantity) && quantity > 0 && quantity <= 99999999.99;
}

async function getOrCreateCart(connection, userId) {
    await connection.execute(
        "INSERT INTO carts (customer_id) VALUES (?) ON DUPLICATE KEY UPDATE customer_id = VALUES(customer_id)",
        [userId]
    );
    const [carts] = await connection.execute(
        "SELECT id FROM carts WHERE customer_id = ?",
        [userId]
    );
    return carts[0].id;
}

function requestError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function handleCommerceError(res, error, action) {
    if (error.statusCode) {
        return res.status(error.statusCode).json({ message: error.message });
    }

    console.error(`${action} failed:`, error.message);
    return res.status(500).json({ message: `Unable to ${action}.` });
}

router.get(
    "/cart",
    authenticateToken,
    requireRoles(...buyerRoles),
    async (req, res) => {
        try {
            const [items] = await db.promise().execute(
                `SELECT item.product_id, item.quantity, product.name, product.price,
                        product.unit, product.image, product.quantity AS available_quantity,
                        product.approval_status, product.stockStatus, product.farmer_id,
                        product.location, farmer.name AS farmer_name
                 FROM carts AS cart
                 INNER JOIN cart_items AS item ON item.cart_id = cart.id
                 INNER JOIN products AS product ON product.id = item.product_id
                 INNER JOIN users AS farmer ON farmer.id = product.farmer_id
                 WHERE cart.customer_id = ?
                 ORDER BY item.created_at, item.id`,
                [req.user.id]
            );
            const total = items.reduce(
                (sum, item) => sum + Number(item.price) * Number(item.quantity),
                0
            );
            return res.json({
                items,
                total: Math.round(total * 100) / 100,
                itemCount: items.reduce((sum, item) => sum + Number(item.quantity), 0)
            });
        } catch (error) {
            return handleCommerceError(res, error, "load your cart");
        }
    }
);

router.post(
    "/cart/items",
    authenticateToken,
    requireRoles(...buyerRoles),
    async (req, res) => {
        const productId = Number(req.body?.productId);
        const quantity = Number(req.body?.quantity ?? 1);
        if (!Number.isSafeInteger(productId) || productId < 1 || !validQuantity(quantity)) {
            return res.status(400).json({ message: "Please provide a valid product and quantity." });
        }

        try {
            await withTransaction(async (connection) => {
                const [products] = await connection.execute(
                    `SELECT id, farmer_id, quantity, approval_status, stockStatus
                     FROM products WHERE id = ? FOR UPDATE`,
                    [productId]
                );
                if (
                    products.length === 0 ||
                    products[0].approval_status !== "Approved" ||
                    products[0].stockStatus === "Out of Stock" ||
                    Number(products[0].quantity) <= 0
                ) {
                    throw requestError(404, "This product is not currently available.");
                }
                if (
                    String(req.user.role).toLowerCase() === "farmer" &&
                    String(products[0].farmer_id) === String(req.user.id)
                ) {
                    throw requestError(403, "You cannot purchase your own product.");
                }

                const cartId = await getOrCreateCart(connection, req.user.id);
                const [items] = await connection.execute(
                    "SELECT quantity FROM cart_items WHERE cart_id = ? AND product_id = ? FOR UPDATE",
                    [cartId, productId]
                );
                const nextQuantity = Number(items[0]?.quantity || 0) + quantity;
                if (nextQuantity > Number(products[0].quantity)) {
                    throw requestError(409, "Requested quantity exceeds available stock.");
                }

                await connection.execute(
                    `INSERT INTO cart_items (cart_id, product_id, quantity)
                     VALUES (?, ?, ?)
                     ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
                    [cartId, productId, nextQuantity]
                );
            });
            return res.status(201).json({ message: "Product added to cart." });
        } catch (error) {
            return handleCommerceError(res, error, "add product to cart");
        }
    }
);

router.put(
    "/cart/items/:productId",
    authenticateToken,
    requireRoles(...buyerRoles),
    async (req, res) => {
        const productId = Number(req.params.productId);
        const quantity = Number(req.body?.quantity);
        if (!Number.isSafeInteger(productId) || productId < 1 || !validQuantity(quantity)) {
            return res.status(400).json({ message: "Please provide a valid quantity." });
        }

        try {
            await withTransaction(async (connection) => {
                const [products] = await connection.execute(
                    `SELECT farmer_id, quantity, approval_status, stockStatus
                     FROM products WHERE id = ? FOR UPDATE`,
                    [productId]
                );
                if (products.length === 0 || products[0].approval_status !== "Approved") {
                    throw requestError(404, "This product is no longer available.");
                }
                if (
                    String(req.user.role).toLowerCase() === "farmer" &&
                    String(products[0].farmer_id) === String(req.user.id)
                ) {
                    throw requestError(403, "You cannot purchase your own product.");
                }
                if (
                    products[0].stockStatus === "Out of Stock" ||
                    quantity > Number(products[0].quantity)
                ) {
                    throw requestError(409, "Requested quantity exceeds available stock.");
                }

                const [carts] = await connection.execute(
                    "SELECT id FROM carts WHERE customer_id = ?",
                    [req.user.id]
                );
                if (carts.length === 0) {
                    throw requestError(404, "Cart item not found.");
                }
                const [result] = await connection.execute(
                    "UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?",
                    [quantity, carts[0].id, productId]
                );
                if (result.affectedRows === 0) {
                    throw requestError(404, "Cart item not found.");
                }
            });
            return res.json({ message: "Cart quantity updated." });
        } catch (error) {
            return handleCommerceError(res, error, "update cart");
        }
    }
);

router.delete(
    "/cart/items/:productId",
    authenticateToken,
    requireRoles(...buyerRoles),
    async (req, res) => {
        const productId = Number(req.params.productId);
        if (!Number.isSafeInteger(productId) || productId < 1) {
            return res.status(400).json({ message: "Invalid product ID." });
        }

        try {
            await db.promise().execute(
                `DELETE item FROM cart_items AS item
                 INNER JOIN carts AS cart ON cart.id = item.cart_id
                 WHERE cart.customer_id = ? AND item.product_id = ?`,
                [req.user.id, productId]
            );
            return res.json({ message: "Product removed from cart." });
        } catch (error) {
            return handleCommerceError(res, error, "remove product from cart");
        }
    }
);

router.delete(
    "/cart",
    authenticateToken,
    requireRoles(...buyerRoles),
    async (req, res) => {
        try {
            await db.promise().execute(
                `DELETE item FROM cart_items AS item
                 INNER JOIN carts AS cart ON cart.id = item.cart_id
                 WHERE cart.customer_id = ?`,
                [req.user.id]
            );
            return res.json({ message: "Cart cleared." });
        } catch (error) {
            return handleCommerceError(res, error, "clear your cart");
        }
    }
);

router.post(
    "/orders",
    authenticateToken,
    requireRoles(...buyerRoles),
    async (req, res) => {
        const paymentMethod = typeof req.body?.payment_method === "string"
            ? req.body.payment_method
            : "";
        const buyNow = req.body?.buy_now === true;
        const buyNowProductId = Number(req.body?.product_id);
        const buyNowQuantity = Number(req.body?.quantity);
        if (!paymentMethods.has(paymentMethod)) {
            return res.status(400).json({ message: "Please select a supported payment method." });
        }
        if (
            buyNow &&
            (!Number.isSafeInteger(buyNowProductId) ||
                buyNowProductId < 1 ||
                !validQuantity(buyNowQuantity))
        ) {
            return res.status(400).json({ message: "Please provide a valid product and quantity." });
        }

        try {
            const orderIds = await withTransaction(async (connection) => {
                let cartId = null;
                let items;
                if (buyNow) {
                    const [products] = await connection.execute(
                        `SELECT product.id AS product_id,
                                product.farmer_id, product.name, product.price, product.unit,
                                product.quantity AS available_quantity,
                                product.approval_status, product.stockStatus
                         FROM products AS product
                         WHERE product.id = ?
                         FOR UPDATE`,
                        [buyNowProductId]
                    );
                    if (products.length === 0) {
                        throw requestError(404, "This product is not currently available.");
                    }
                    items = products.map((product) => ({
                        ...product,
                        quantity: buyNowQuantity
                    }));
                } else {
                    const [carts] = await connection.execute(
                        "SELECT id FROM carts WHERE customer_id = ? FOR UPDATE",
                        [req.user.id]
                    );
                    if (carts.length === 0) {
                        throw requestError(400, "Your cart is empty.");
                    }
                    cartId = carts[0].id;

                    const [cartItems] = await connection.execute(
                        `SELECT cart_item.product_id, cart_item.quantity,
                                product.farmer_id, product.name, product.price, product.unit,
                                product.quantity AS available_quantity,
                                product.approval_status, product.stockStatus
                         FROM cart_items AS cart_item
                         INNER JOIN products AS product ON product.id = cart_item.product_id
                         WHERE cart_item.cart_id = ?
                         ORDER BY product.id
                         FOR UPDATE`,
                        [cartId]
                    );
                    if (cartItems.length === 0) {
                        throw requestError(400, "Your cart is empty.");
                    }
                    items = cartItems;
                }

                let totalAmountCents = 0;
                const orderItems = [];
                for (const item of items) {
                    if (
                        String(req.user.role).toLowerCase() === "farmer" &&
                        String(item.farmer_id) === String(req.user.id)
                    ) {
                        throw requestError(403, "You cannot purchase your own product.");
                    }
                    if (
                        item.approval_status !== "Approved" ||
                        item.stockStatus === "Out of Stock" ||
                        Number(item.quantity) > Number(item.available_quantity)
                    ) {
                        throw requestError(409, `${item.name} is no longer available in the requested quantity.`);
                    }
                    const subtotal = (
                        Number(item.price) * Number(item.quantity)
                    ).toFixed(2);
                    totalAmountCents += Math.round(Number(subtotal) * 100);
                    orderItems.push({ ...item, subtotal });
                }
                const itemsByFarmer = new Map();
                for (const item of orderItems) {
                    if (!itemsByFarmer.has(String(item.farmer_id))) {
                        itemsByFarmer.set(String(item.farmer_id), []);
                    }
                    itemsByFarmer.get(String(item.farmer_id)).push(item);
                }

                const orderIds = [];
                for (const farmerItems of itemsByFarmer.values()) {
                    const farmerTotalCents = farmerItems.reduce(
                        (sum, item) => sum + Math.round(Number(item.subtotal) * 100),
                        0
                    );
                    const farmerTotal = (farmerTotalCents / 100).toFixed(2);
                    const [orderResult] = await connection.execute(
                        `INSERT INTO orders (customer_id, total_amount, shipping_address)
                         VALUES (?, ?, '')`,
                        [req.user.id, farmerTotal]
                    );
                    const newOrderId = orderResult.insertId;
                    orderIds.push(newOrderId);

                    for (const item of farmerItems) {
                        const [stockResult] = await connection.execute(
                            `UPDATE products
                             SET quantity = quantity - ?,
                                 stockStatus = CASE
                                     WHEN quantity - ? <= 0 THEN 'Out of Stock'
                                     ELSE stockStatus
                                 END
                             WHERE id = ? AND quantity >= ? AND approval_status = 'Approved'`,
                            [item.quantity, item.quantity, item.product_id, item.quantity]
                        );
                        if (stockResult.affectedRows !== 1) {
                            throw requestError(409, `${item.name} no longer has enough stock.`);
                        }

                        await connection.execute(
                            `INSERT INTO order_items
                                (order_id, product_id, farmer_id, quantity, unit, price, subtotal)
                             VALUES (?, ?, ?, ?, ?, ?, ?)`,
                            [
                                newOrderId,
                                item.product_id,
                                item.farmer_id,
                                item.quantity,
                                item.unit,
                                item.price,
                                item.subtotal
                            ]
                        );
                        await connection.execute(
                            "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
                            [item.farmer_id, `New order #${newOrderId} includes ${item.name}.`]
                        );
                    }

                    await connection.execute(
                        `INSERT INTO payments (order_id, payment_method, amount, payment_status)
                         VALUES (?, ?, ?, 'Pending')`,
                        [newOrderId, paymentMethod, farmerTotal]
                    );
                    await connection.execute(
                        "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
                        [req.user.id, `Your order #${newOrderId} has been placed.`]
                    );
                }

                if (!buyNow) {
                    await connection.execute(
                        "DELETE FROM cart_items WHERE cart_id = ?",
                        [cartId]
                    );
                }
                return orderIds;
            });

            return res.status(201).json({
                message: "Order placed. Payment will remain pending until it is confirmed.",
                orderId: orderIds[0],
                orderIds,
                paymentStatus: "Pending"
            });
        } catch (error) {
            return handleCommerceError(res, error, "place your order");
        }
    }
);

async function loadOrders(res, where, parameters, itemFarmerId = null, includeCustomerReviews = false) {
    try {
        const itemJoin = itemFarmerId === null
            ? "item.order_id = orders.id"
            : "item.order_id = orders.id AND item.farmer_id = ?";
        const reviewFields = includeCustomerReviews
            ? "review.id AS review_id, review.rating AS review_rating, review.comment AS review_comment"
            : "NULL AS review_id, NULL AS review_rating, NULL AS review_comment";
        const reviewJoin = includeCustomerReviews
            ? "LEFT JOIN reviews AS review ON review.order_item_id = item.id AND review.customer_id = orders.customer_id"
            : "";
        const queryParameters = itemFarmerId === null
            ? parameters
            : [itemFarmerId, ...parameters];
        const [rows] = await db.promise().execute(
            `SELECT orders.id AS order_id, orders.customer_id, orders.total_amount,
                    orders.shipping_address, orders.status AS order_status,
                    orders.created_at AS order_created_at,
                    customer.name AS customer_name,
                    item.id AS item_id, item.product_id, item.farmer_id, item.quantity,
                    item.unit, item.price, item.subtotal,
                    product.name AS product_name, product.image AS product_image,
                    farmer.name AS farmer_name,
                    ${reviewFields},
                    payment.id AS payment_id, payment.payment_method, payment.amount AS payment_amount,
                    payment.payment_status,
                    delivery.delivery_status, delivery.tracking_number
             FROM orders
             INNER JOIN users AS customer ON customer.id = orders.customer_id
             LEFT JOIN order_items AS item ON ${itemJoin}
             LEFT JOIN products AS product ON product.id = item.product_id
             LEFT JOIN users AS farmer ON farmer.id = item.farmer_id
             ${reviewJoin}
             LEFT JOIN payments AS payment ON payment.order_id = orders.id
             LEFT JOIN deliveries AS delivery ON delivery.order_id = orders.id
             WHERE ${where}
             ORDER BY orders.created_at DESC, orders.id DESC, item.id`,
            queryParameters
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
                    id: row.item_id,
                    product_id: row.product_id,
                    farmer_id: row.farmer_id,
                    name: row.product_name,
                    image: row.product_image,
                    farmer_name: row.farmer_name,
                    quantity: row.quantity,
                    unit: row.unit,
                    price: row.price,
                    subtotal: row.subtotal,
                    review: row.review_id ? {
                        id: row.review_id,
                        rating: Number(row.review_rating),
                        comment: row.review_comment
                    } : null
                });
            }
        }
        const result = [...orders.values()];
        if (itemFarmerId !== null) {
            for (const order of result) {
                const subtotalCents = order.items.reduce(
                    (sum, item) => sum + Math.round(Number(item.subtotal) * 100),
                    0
                );
                order.total_amount = (subtotalCents / 100).toFixed(2);
                if (order.payment) {
                    order.payment.amount = order.total_amount;
                }
                delete order.customer_id;
                delete order.shipping_address;
            }
        }
        return res.json({ orders: result });
    } catch (error) {
        return handleCommerceError(res, error, "load orders");
    }
}

router.get(
    "/customer/orders",
    authenticateToken,
    requireRoles("customer", "user"),
    (req, res) => loadOrders(res, "orders.customer_id = ?", [req.user.id], null, true)
);

router.get(
    "/farmer/orders",
    authenticateToken,
    requireRoles("farmer"),
    (req, res) => loadOrders(
        res,
        "EXISTS (SELECT 1 FROM order_items AS own_item WHERE own_item.order_id = orders.id AND own_item.farmer_id = ?)",
        [req.user.id],
        req.user.id
    )
);

router.get(
    "/customer/payments",
    authenticateToken,
    requireRoles("customer", "user"),
    async (req, res) => {
        try {
            const [payments] = await db.promise().execute(
                `SELECT payment.id, payment.order_id, payment.payment_method,
                        payment.amount, payment.payment_status, payment.payment_date,
                        orders.status AS order_status
                 FROM payments AS payment
                 INNER JOIN orders ON orders.id = payment.order_id
                 WHERE orders.customer_id = ?
                 ORDER BY payment.payment_date DESC, payment.id DESC`,
                [req.user.id]
            );
            return res.json({ payments });
        } catch (error) {
            return handleCommerceError(res, error, "load payments");
        }
    }
);

router.get(
    "/customer/overview",
    authenticateToken,
    requireRoles("customer", "user"),
    async (req, res) => {
        try {
            const [[summary]] = await db.promise().execute(
                `SELECT COUNT(DISTINCT orders.id) AS total_orders,
                        COALESCE(SUM(CASE WHEN payment.payment_status = 'Paid'
                            THEN payment.amount ELSE 0 END), 0) AS total_spent,
                        (SELECT farmer.name
                         FROM orders AS customer_order
                         INNER JOIN order_items AS item ON item.order_id = customer_order.id
                         INNER JOIN users AS farmer ON farmer.id = item.farmer_id
                         WHERE customer_order.customer_id = ?
                           AND customer_order.status <> 'Cancelled'
                         GROUP BY farmer.id, farmer.name
                         ORDER BY COUNT(*) DESC, farmer.name
                         LIMIT 1) AS favorite_farmer
                 FROM orders
                 LEFT JOIN payments AS payment ON payment.order_id = orders.id
                 WHERE orders.customer_id = ?`,
                [req.user.id, req.user.id]
            );
            return res.json({
                totalOrders: Number(summary.total_orders),
                totalSpent: Number(summary.total_spent),
                favoriteFarmer: summary.favorite_farmer
            });
        } catch (error) {
            return handleCommerceError(res, error, "load customer dashboard");
        }
    }
);

router.get(
    "/customer/recommendations",
    authenticateToken,
    requireRoles("customer", "user"),
    async (req, res) => {
        try {
            const [
                [products],
                [purchaseInteractions],
                [ratingInteractions],
                [searchInteractions],
                [categorySearchInteractions],
                [viewInteractions],
                [cartInteractions]
            ] = await Promise.all([
                db.promise().execute(
                    `SELECT product.id, product.farmer_id, product.name, product.category,
                            product.price, product.quantity, product.unit, product.description,
                            product.brand, product.stockStatus, product.location, product.image,
                            product.created_at, product.approval_status,
                            farmer.name AS farmer_name
                     FROM products AS product
                     INNER JOIN users AS farmer ON farmer.id = product.farmer_id
                     ORDER BY product.created_at DESC, product.id DESC`
                ),
                db.promise().execute(
                    `SELECT orders.customer_id, item.product_id,
                            COUNT(DISTINCT orders.id) AS purchase_count,
                            SUM(CASE WHEN item.unit = product.unit
                                THEN item.quantity ELSE 0 END) AS quantity_total,
                            COUNT(DISTINCT CASE
                                WHEN orders.updated_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 90 DAY)
                                THEN orders.id END) AS recent_order_count
                     FROM order_items AS item
                     INNER JOIN orders ON orders.id = item.order_id
                     INNER JOIN products AS product ON product.id = item.product_id
                     WHERE orders.status = 'Completed'
                       AND EXISTS (
                           SELECT 1
                           FROM payments
                           WHERE payments.order_id = orders.id
                             AND payments.payment_status = 'Paid'
                       )
                     GROUP BY orders.customer_id, item.product_id`
                ),
                db.promise().execute(
                    `SELECT review.customer_id, review.product_id,
                            COUNT(*) AS rating_count, AVG(review.rating) AS average_rating
                     FROM reviews AS review
                     WHERE review.order_item_id IS NOT NULL
                     GROUP BY review.customer_id, review.product_id`
                ),
                db.promise().execute(
                    `SELECT customer_id, product_id, COUNT(*) AS search_count
                     FROM search_events
                     WHERE product_id IS NOT NULL
                       AND searched_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 90 DAY)
                     GROUP BY customer_id, product_id`
                ),
                db.promise().execute(
                    `SELECT customer_id, category, COUNT(*) AS search_count
                     FROM search_events
                     WHERE category IS NOT NULL
                       AND product_id IS NULL
                       AND searched_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 90 DAY)
                     GROUP BY customer_id, category`
                ),
                db.promise().execute(
                    `SELECT customer_id, product_id, COUNT(*) AS view_count
                     FROM product_view_events
                     WHERE viewed_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 90 DAY)
                     GROUP BY customer_id, product_id`
                ),
                db.promise().execute(
                    `SELECT carts.customer_id, cart_items.product_id,
                            COUNT(*) AS cart_count
                     FROM carts
                     INNER JOIN cart_items ON cart_items.cart_id = carts.id
                     INNER JOIN users AS customer ON customer.id = carts.customer_id
                     WHERE customer.is_active = 1
                       AND LOWER(customer.role) IN ('customer', 'user')
                     GROUP BY carts.customer_id, cart_items.product_id`
                )
            ]);

            const recommendations = diversifyRecommendations(
                rankRecommendations(products, {
                    customerId: req.user.id,
                    purchaseInteractions,
                    ratingInteractions: ratingInteractions.map((row) => ({
                        ...row,
                        rating_count: Number(row.rating_count),
                        average_rating: Number(row.average_rating)
                    })),
                    searchInteractions,
                    viewInteractions,
                    cartInteractions,
                    categorySearchInteractions
                }),
                8,
                2
            );

            return res.json({ recommendations });
        } catch (error) {
            return handleCommerceError(res, error, "load recommendations");
        }
    }
);

router.put(
    "/orders/:id/cancel",
    authenticateToken,
    requireRoles(...buyerRoles),
    async (req, res) => {
        const orderId = Number(req.params.id);
        if (!Number.isSafeInteger(orderId) || orderId < 1) {
            return res.status(400).json({ message: "Invalid order ID." });
        }

        try {
            await withTransaction(async (connection) => {
                const [orders] = await connection.execute(
                    `SELECT id, status
                     FROM orders
                     WHERE id = ? AND customer_id = ?
                     FOR UPDATE`,
                    [orderId, req.user.id]
                );
                if (orders.length === 0) {
                    throw requestError(404, "Order not found.");
                }
                if (orders[0].status !== "Pending") {
                    throw requestError(409, "Only pending orders can be cancelled.");
                }

                const [payments] = await connection.execute(
                    "SELECT payment_status FROM payments WHERE order_id = ? FOR UPDATE",
                    [orderId]
                );
                if (payments.some((payment) => payment.payment_status === "Paid")) {
                    throw requestError(409, "Contact an administrator to cancel a paid order.");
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
                await connection.execute(
                    "UPDATE orders SET status = 'Cancelled' WHERE id = ?",
                    [orderId]
                );
                await connection.execute(
                    "UPDATE deliveries SET delivery_status = 'Failed' WHERE order_id = ?",
                    [orderId]
                );
                await connection.execute(
                    "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
                    [req.user.id, `Your order #${orderId} has been cancelled.`]
                );
                const [farmers] = await connection.execute(
                    "SELECT DISTINCT farmer_id FROM order_items WHERE order_id = ?",
                    [orderId]
                );
                for (const farmer of farmers) {
                    await connection.execute(
                        "INSERT INTO notifications (user_id, message) VALUES (?, ?)",
                        [farmer.farmer_id, `Order #${orderId} has been cancelled.`]
                    );
                }
            });
            return res.json({ message: "Order cancelled and stock restored." });
        } catch (error) {
            return handleCommerceError(res, error, "cancel order");
        }
    }
);

router.put(
    "/farmer/orders/:id/status",
    authenticateToken,
    requireRoles("farmer"),
    async (req, res) => {
        const orderId = Number(req.params.id);
        const nextStatus = typeof req.body?.status === "string" ? req.body.status : "";
        const confirmCashReceived = req.body?.confirmCashReceived === true;
        if (!Number.isSafeInteger(orderId) || orderId < 1) {
            return res.status(400).json({ message: "Invalid order ID." });
        }
        if (!Object.hasOwn(farmerOrderTransitions, nextStatus)) {
            return res.status(400).json({ message: "Invalid order status." });
        }

        try {
            await withTransaction(async (connection) => {
                const [orders] = await connection.execute(
                    `SELECT orders.id, orders.status, orders.customer_id
                     FROM orders
                     WHERE orders.id = ?
                       AND EXISTS (
                           SELECT 1 FROM order_items AS item
                           WHERE item.order_id = orders.id AND item.farmer_id = ?
                       )
                     FOR UPDATE`,
                    [orderId, req.user.id]
                );
                if (orders.length === 0) {
                    throw requestError(404, "Order not found.");
                }

                const currentStatus = orders[0].status;
                if (!farmerOrderTransitions[currentStatus]?.includes(nextStatus)) {
                    throw requestError(409, `Order cannot move from ${currentStatus} to ${nextStatus}.`);
                }

                if (["Rejected", "Cancelled"].includes(nextStatus)) {
                    const [payments] = await connection.execute(
                        "SELECT payment_status FROM payments WHERE order_id = ? FOR UPDATE",
                        [orderId]
                    );
                    if (payments.some((payment) => payment.payment_status === "Paid")) {
                        throw requestError(409, "A paid order must be refunded before it can be rejected or cancelled.");
                    }
                }

                let payment = null;
                if (nextStatus === "Completed") {
                    const [payments] = await connection.execute(
                        `SELECT id, payment_method, payment_status
                         FROM payments WHERE order_id = ? FOR UPDATE`,
                        [orderId]
                    );
                    if (payments.length !== 1) {
                        throw requestError(409, "This order must have exactly one payment record.");
                    }
                    payment = payments[0];
                    const paymentError = canCompleteOrder(payment, confirmCashReceived);
                    if (paymentError) {
                        throw requestError(409, paymentError);
                    }

                    if (payment.payment_method === "Cash at Pickup" &&
                        payment.payment_status === "Pending") {
                        const [paymentResult] = await connection.execute(
                            `UPDATE payments SET payment_status = 'Paid', payment_date = CURRENT_TIMESTAMP
                             WHERE id = ? AND payment_status = 'Pending'`,
                            [payment.id]
                        );
                        if (paymentResult.affectedRows !== 1) {
                            throw requestError(409, "Cash payment was already updated.");
                        }
                        await connection.execute(
                            "INSERT INTO notifications (user_id, message) VALUES (?, ?), (?, ?)",
                            [
                                orders[0].customer_id,
                                `Payment for order #${orderId} has been confirmed.`,
                                req.user.id,
                                `Cash payment for order #${orderId} has been confirmed.`
                            ]
                        );
                    }
                }

                if (["Rejected", "Cancelled"].includes(nextStatus)) {
                    const [items] = await connection.execute(
                        "SELECT product_id, quantity FROM order_items WHERE order_id = ? AND farmer_id = ?",
                        [orderId, req.user.id]
                    );
                    for (const item of items) {
                        await connection.execute(
                            `UPDATE products
                             SET quantity = quantity + ?,
                                 stockStatus = CASE WHEN approval_status = 'Approved'
                                                    AND quantity + ? > 0 THEN 'Available'
                                                    ELSE stockStatus END
                             WHERE id = ?`,
                            [item.quantity, item.quantity, item.product_id]
                        );
                    }
                }

                const [statusResult] = await connection.execute(
                    "UPDATE orders SET status = ? WHERE id = ? AND status = ?",
                    [nextStatus, orderId, currentStatus]
                );
                if (statusResult.affectedRows !== 1) {
                    throw requestError(409, "Order status changed before the update completed.");
                }
                if (nextStatus === "Completed") {
                    const [items] = await connection.execute(
                        `SELECT item.product_id, item.farmer_id, item.quantity,
                                item.unit, item.subtotal, product.name AS product_name
                         FROM order_items AS item
                         INNER JOIN products AS product ON product.id = item.product_id
                         WHERE item.order_id = ?
                         ORDER BY item.id`,
                        [orderId]
                    );
                    const saleNotifications = items.flatMap((item) =>
                        createSaleNotifications(orderId, orders[0].customer_id, item)
                    );
                    if (saleNotifications.length > 0) {
                        const values = saleNotifications.map(() => "(?, ?, ?, ?, ?)").join(", ");
                        const parameters = saleNotifications.flatMap((notification) => [
                            notification.userId,
                            notification.title,
                            notification.message,
                            notification.orderId,
                            notification.productId
                        ]);
                        await connection.execute(
                            `INSERT INTO notifications
                                (user_id, title, message, order_id, product_id)
                             VALUES ${values}`,
                            parameters
                        );
                    }
                }
                const statusMessage = {
                    Accepted: `Order #${orderId} was accepted by the farmer.`,
                    Rejected: `Order #${orderId} was rejected by the farmer.`,
                    Preparing: `The farmer started preparing order #${orderId}.`,
                    "Ready for Pickup": `Goods for order #${orderId} are ready for pickup.`,
                    Cancelled: `Order #${orderId} was cancelled by the farmer.`
                }[nextStatus];
                if (statusMessage) {
                    await connection.execute(
                        "INSERT INTO notifications (user_id, message) VALUES (?, ?), (?, ?)",
                        [
                            orders[0].customer_id,
                            statusMessage,
                            req.user.id,
                            statusMessage
                        ]
                    );
                }
            });
            return res.json({ message: "Order status updated.", status: nextStatus });
        } catch (error) {
            return handleCommerceError(res, error, "update order status");
        }
    }
);

router.put(
    "/farmer/orders/:id/payment",
    authenticateToken,
    requireRoles("farmer"),
    async (req, res) => {
        const orderId = Number(req.params.id);
        if (!Number.isSafeInteger(orderId) || orderId < 1) {
            return res.status(400).json({ message: "Invalid order ID." });
        }
        try {
            await withTransaction(async (connection) => {
                const [orders] = await connection.execute(
                    `SELECT orders.id, orders.customer_id, orders.status
                     FROM orders
                     WHERE orders.id = ?
                       AND EXISTS (
                           SELECT 1 FROM order_items AS item
                           WHERE item.order_id = orders.id AND item.farmer_id = ?
                       )
                     FOR UPDATE`,
                    [orderId, req.user.id]
                );
                if (orders.length === 0) {
                    throw requestError(404, "Order not found.");
                }
                if (orders[0].status !== "Ready for Pickup") {
                    throw requestError(409, "Cash can only be confirmed when the order is ready for pickup.");
                }
                const [payments] = await connection.execute(
                    `SELECT payment.id, payment.payment_method, payment.payment_status
                     FROM payments AS payment
                     WHERE payment.order_id = ?
                     FOR UPDATE`,
                    [orderId]
                );
                if (payments.length !== 1) {
                    throw requestError(409, "This order must have exactly one payment record.");
                }
                if (payments[0].payment_method !== "Cash at Pickup") {
                    throw requestError(409, "Only Cash at Pickup payments can be confirmed by the farmer.");
                }
                if (payments[0].payment_status !== "Pending") {
                    throw requestError(409, "Cash payment has already been updated.");
                }
                const [paymentResult] = await connection.execute(
                    `UPDATE payments SET payment_status = 'Paid', payment_date = CURRENT_TIMESTAMP
                     WHERE id = ? AND payment_status = 'Pending'`,
                    [payments[0].id]
                );
                if (paymentResult.affectedRows !== 1) {
                    throw requestError(409, "Cash payment was already updated.");
                }
                await connection.execute(
                    "INSERT INTO notifications (user_id, message) VALUES (?, ?), (?, ?)",
                    [
                        orders[0].customer_id,
                        `Payment for order #${orderId} has been confirmed.`,
                        req.user.id,
                        `Cash payment for order #${orderId} has been confirmed.`
                    ]
                );
            });
            return res.json({ message: "Cash payment confirmed.", status: "Paid" });
        } catch (error) {
            return handleCommerceError(res, error, "confirm payment");
        }
    }
);

export default router;
