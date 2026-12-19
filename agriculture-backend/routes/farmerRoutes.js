import express from "express";
import db from "../config/db.js";
import { authenticateToken, requireRoles } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(authenticateToken, requireRoles("farmer"));

router.get("/overview", async (req, res) => {
    try {
        const farmerId = req.user.id;
        const [[summary]] = await db.promise().execute(
            `SELECT
                COALESCE(SUM(CASE
                    WHEN orders.created_at >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
                         AND orders.status = 'Completed'
                    THEN item.subtotal ELSE 0 END), 0) AS monthly_sales,
                COALESCE(SUM(CASE
                    WHEN payment.payment_status = 'Paid'
                         AND orders.status NOT IN ('Cancelled', 'Rejected')
                    THEN item.subtotal ELSE 0 END), 0) AS income_received,
                COALESCE(SUM(CASE
                    WHEN payment.payment_status = 'Pending'
                         AND orders.status NOT IN ('Cancelled', 'Rejected')
                    THEN item.subtotal ELSE 0 END), 0) AS payments_pending
             FROM order_items AS item
             INNER JOIN orders ON orders.id = item.order_id
             LEFT JOIN payments AS payment ON payment.order_id = orders.id
             WHERE item.farmer_id = ?`,
            [farmerId]
        );
        const [[stock]] = await db.promise().execute(
            `SELECT COUNT(*) AS low_stock_count
             FROM products
             WHERE farmer_id = ? AND quantity > 0 AND quantity <= 5`,
            [farmerId]
        );
        const [products] = await db.promise().execute(
            `SELECT id, name, category, price, quantity, unit, stockStatus,
                    image, approval_status, approval_reason, location, updated_at
             FROM products
             WHERE farmer_id = ?
             ORDER BY created_at DESC, id DESC`,
            [farmerId]
        );
        const [weeklyRows] = await db.promise().execute(
            `SELECT DATE(orders.created_at) AS sale_date,
                    SUM(CASE WHEN orders.status = 'Completed'
                        THEN item.subtotal ELSE 0 END) AS sold,
                    SUM(CASE WHEN payment.payment_status = 'Paid'
                        THEN item.subtotal ELSE 0 END) AS received
             FROM order_items AS item
             INNER JOIN orders ON orders.id = item.order_id
             LEFT JOIN payments AS payment ON payment.order_id = orders.id
             WHERE item.farmer_id = ?
               AND orders.status NOT IN ('Cancelled', 'Rejected')
               AND orders.created_at >= CURRENT_DATE - INTERVAL 6 DAY
             GROUP BY DATE(orders.created_at)
             ORDER BY sale_date`,
            [farmerId]
        );
        const weeklyByDate = new Map(
            weeklyRows.map((row) => [
                new Date(row.sale_date).toISOString().slice(0, 10),
                { sold: Number(row.sold), received: Number(row.received) }
            ])
        );
        const weeklySales = Array.from({ length: 7 }, (_, index) => {
            const date = new Date();
            date.setHours(0, 0, 0, 0);
            date.setDate(date.getDate() - (6 - index));
            const dateKey = date.toISOString().slice(0, 10);
            return {
                day: date.toLocaleDateString("en", { weekday: "short" }),
                ...weeklyByDate.get(dateKey) || { sold: 0, received: 0 }
            };
        });

        const [recentPayments] = await db.promise().execute(
            `SELECT orders.id AS order_id, customer.name AS customer_name,
                    payment.amount AS order_amount, payment.payment_method,
                    payment.payment_status,
                    COALESCE(SUM(item.subtotal), 0) AS farmer_amount,
                    payment.payment_date
             FROM payments AS payment
             INNER JOIN orders ON orders.id = payment.order_id
             INNER JOIN users AS customer ON customer.id = orders.customer_id
             INNER JOIN order_items AS item ON item.order_id = orders.id
             WHERE item.farmer_id = ?
               AND orders.status NOT IN ('Cancelled', 'Rejected')
             GROUP BY payment.id, orders.id, customer.name, payment.amount,
                      payment.payment_method, payment.payment_status, payment.payment_date
             ORDER BY payment.payment_date DESC, payment.id DESC
             LIMIT 8`,
            [farmerId]
        );
        const [customers] = await db.promise().execute(
            `SELECT customer.id, customer.name,
                    COUNT(DISTINCT orders.id) AS orders,
                    SUM(item.subtotal) AS total
             FROM order_items AS item
             INNER JOIN orders ON orders.id = item.order_id
             INNER JOIN users AS customer ON customer.id = orders.customer_id
             WHERE item.farmer_id = ?
               AND orders.status NOT IN ('Cancelled', 'Rejected')
             GROUP BY customer.id, customer.name
             ORDER BY total DESC, customer.name
             LIMIT 5`,
            [farmerId]
        );

        return res.json({
            monthlySales: Number(summary.monthly_sales),
            incomeReceived: Number(summary.income_received),
            paymentsPending: Number(summary.payments_pending),
            lowStockItems: Number(stock.low_stock_count),
            weeklySales,
            recentPayments: recentPayments.map((payment) => ({
                orderId: payment.order_id,
                customer: payment.customer_name,
                amount: Number(payment.farmer_amount),
                method: payment.payment_method,
                status: payment.payment_status,
                date: payment.payment_date
            })),
            topCustomers: customers.map((customer) => ({
                id: customer.id,
                name: customer.name,
                orders: Number(customer.orders),
                total: Number(customer.total)
            })),
            products
        });
    } catch (error) {
        console.error("Farmer dashboard query failed:", error.message);
        return res.status(500).json({ message: "Unable to load farmer dashboard." });
    }
});

router.get("/transactions", async (req, res) => {
    try {
        const farmerId = req.user.id;
        const dateRange = typeof req.query.dateRange === "string" ? req.query.dateRange : "all";
        const customFrom = typeof req.query.from === "string" ? req.query.from : "";
        const customTo = typeof req.query.to === "string" ? req.query.to : "";
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const paymentMethod = typeof req.query.paymentMethod === "string"
            ? req.query.paymentMethod.trim()
            : "";
        const paymentStatus = typeof req.query.paymentStatus === "string"
            ? req.query.paymentStatus.trim()
            : "";
        const sort = req.query.sort === "oldest" ? "oldest" : "newest";

        const conditions = [
            "item.farmer_id = ?",
            "orders.status = 'Completed'"
        ];
        const parameters = [farmerId];

        if (dateRange === "today") {
            conditions.push("DATE(orders.updated_at) = CURDATE()");
        } else if (dateRange === "7days") {
            conditions.push("orders.updated_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)");
        } else if (dateRange === "month") {
            conditions.push("YEAR(orders.updated_at) = YEAR(CURDATE())",
                "MONTH(orders.updated_at) = MONTH(CURDATE())");
        } else if (dateRange === "custom" && /^\d{4}-\d{2}-\d{2}$/.test(customFrom) &&
            /^\d{4}-\d{2}-\d{2}$/.test(customTo)) {
            conditions.push("DATE(orders.updated_at) >= ?",
                "DATE(orders.updated_at) <= ?");
            parameters.push(customFrom, customTo);
        }

        if (search) {
            conditions.push(`(
                LOWER(product.name) LIKE LOWER(?)
                OR CAST(orders.id AS CHAR) LIKE ?
                OR CAST(item.id AS CHAR) LIKE ?
                OR LOWER(CONCAT('tx-', LPAD(item.id, 6, '0'))) LIKE LOWER(?)
            )`);
            parameters.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
        }

        if (["eSewa", "Khalti", "Cash at Pickup"].includes(paymentMethod)) {
            conditions.push("payment.payment_method = ?");
            parameters.push(paymentMethod);
        }
        if (["Paid", "Pending", "Failed", "Refunded"].includes(paymentStatus)) {
            conditions.push("payment.payment_status = ?");
            parameters.push(paymentStatus);
        }

        const whereClause = conditions.join(" AND ");
        const [rows] = await db.promise().execute(
            `SELECT
                item.id AS transaction_item_id,
                orders.id AS order_id,
                customer.id AS customer_id,
                customer.name AS customer_name,
                product.id AS product_id,
                product.name AS product_name,
                item.quantity,
                item.unit,
                item.price,
                item.subtotal,
                payment.id AS payment_id,
                payment.payment_method,
                payment.payment_status,
                payment.payment_date,
                payment.transaction_id,
                orders.created_at AS order_created_at,
                orders.updated_at AS order_completed_at
             FROM order_items AS item
             INNER JOIN orders ON orders.id = item.order_id
             INNER JOIN users AS customer ON customer.id = orders.customer_id
             INNER JOIN products AS product ON product.id = item.product_id
             LEFT JOIN payments AS payment ON payment.order_id = orders.id
             WHERE ${whereClause}
             ORDER BY orders.updated_at ${sort === "oldest" ? "ASC" : "DESC"},
                      item.id ${sort === "oldest" ? "ASC" : "DESC"}`,
            parameters
        );

        const [soldTodayRows] = await db.promise().execute(
            `SELECT item.product_id, item.quantity, item.unit,
                    COUNT(DISTINCT orders.id) AS completed_orders
             FROM order_items AS item
             INNER JOIN orders ON orders.id = item.order_id
             WHERE item.farmer_id = ?
               AND orders.status = 'Completed'
               AND DATE(orders.updated_at) = CURDATE()
             GROUP BY item.product_id, item.quantity, item.unit`,
            [farmerId]
        );

        const [todayOrderRows] = await db.promise().execute(
            `SELECT COUNT(DISTINCT orders.id) AS completed_orders
             FROM order_items AS item
             INNER JOIN orders ON orders.id = item.order_id
             WHERE item.farmer_id = ?
               AND orders.status = 'Completed'
               AND DATE(orders.updated_at) = CURDATE()`,
            [farmerId]
        );

        const [[income]] = await db.promise().execute(
            `SELECT
                COALESCE(SUM(CASE
                    WHEN payment.payment_status = 'Paid'
                         AND DATE(orders.updated_at) = CURDATE()
                    THEN item.subtotal
                    WHEN payment.payment_status = 'Refunded'
                         AND DATE(orders.updated_at) = CURDATE()
                    THEN -item.subtotal
                    ELSE 0 END), 0) AS today_income,
                COALESCE(SUM(CASE
                    WHEN payment.payment_status = 'Paid'
                         AND YEAR(orders.updated_at) = YEAR(CURDATE())
                         AND MONTH(orders.updated_at) = MONTH(CURDATE())
                    THEN item.subtotal
                    WHEN payment.payment_status = 'Refunded'
                         AND YEAR(orders.updated_at) = YEAR(CURDATE())
                         AND MONTH(orders.updated_at) = MONTH(CURDATE())
                    THEN -item.subtotal
                    ELSE 0 END), 0) AS month_income,
                COALESCE(SUM(CASE
                    WHEN payment.payment_status = 'Paid' THEN item.subtotal
                    WHEN payment.payment_status = 'Refunded' THEN -item.subtotal
                    ELSE 0 END), 0) AS lifetime_income,
                COALESCE(SUM(CASE
                    WHEN payment.payment_status = 'Paid' THEN item.subtotal
                    WHEN payment.payment_status = 'Refunded' THEN -item.subtotal
                    ELSE 0 END), 0) AS total_income
             FROM order_items AS item
             INNER JOIN orders ON orders.id = item.order_id
             LEFT JOIN payments AS payment ON payment.order_id = orders.id
             WHERE item.farmer_id = ?
               AND orders.status = 'Completed'`,
            [farmerId]
        );

        const quantityByUnit = {};
        for (const row of soldTodayRows) {
            const unit = String(row.unit || "unit").trim() || "unit";
            quantityByUnit[unit] = (quantityByUnit[unit] || 0) + Number(row.quantity);
        }

        const [productCountRows] = await db.promise().execute(
            `SELECT COUNT(DISTINCT item.product_id) AS product_count
             FROM order_items AS item
             INNER JOIN orders ON orders.id = item.order_id
             WHERE item.farmer_id = ?
               AND orders.status = 'Completed'
               AND DATE(orders.updated_at) = CURDATE()`,
            [farmerId]
        );

        return res.json({
            summary: {
                soldToday: {
                    productsSold: Number(productCountRows[0]?.product_count || 0),
                    quantitiesByUnit: Object.entries(quantityByUnit).map(([unit, quantity]) => ({
                        unit,
                        quantity
                    })),
                    completedOrders: Number(todayOrderRows[0]?.completed_orders || 0)
                },
                income: {
                    totalIncome: Number(income.total_income),
                    today: Number(income.today_income),
                    thisMonth: Number(income.month_income),
                    lifetime: Number(income.lifetime_income)
                }
            },
            transactions: rows.map((row) => ({
                transactionId: `TX-${String(row.transaction_item_id).padStart(6, "0")}`,
                transactionItemId: row.transaction_item_id,
                orderId: row.order_id,
                customerName: row.customer_name,
                productId: row.product_id,
                productName: row.product_name,
                quantity: Number(row.quantity),
                unit: row.unit || "unit",
                pricePerUnit: Number(row.price),
                totalAmount: Number(row.subtotal),
                paymentMethod: row.payment_method || "Cash at Pickup",
                paymentStatus: row.payment_status || "Pending",
                transactionReference: row.transaction_id || null,
                paymentDate: row.payment_date,
                orderCreatedAt: row.order_created_at,
                completedAt: row.order_completed_at
            }))
        });
    } catch (error) {
        console.error("Farmer transaction history query failed:", error.message);
        return res.status(500).json({ message: "Unable to load transaction history." });
    }
});

router.get("/transactions/:itemId", async (req, res) => {
    const itemId = Number(req.params.itemId);
    if (!Number.isSafeInteger(itemId) || itemId < 1) {
        return res.status(400).json({ message: "Invalid transaction ID." });
    }

    try {
        const [rows] = await db.promise().execute(
            `SELECT
                item.id AS transaction_item_id,
                orders.id AS order_id,
                customer.name AS customer_name,
                product.id AS product_id,
                product.name AS product_name,
                item.quantity,
                item.unit,
                item.price,
                item.subtotal,
                payment.payment_method,
                payment.payment_status,
                payment.transaction_id,
                payment.payment_date,
                orders.created_at AS order_created_at,
                orders.updated_at AS order_completed_at
             FROM order_items AS item
             INNER JOIN orders ON orders.id = item.order_id
             INNER JOIN users AS customer ON customer.id = orders.customer_id
             INNER JOIN products AS product ON product.id = item.product_id
             LEFT JOIN payments AS payment ON payment.order_id = orders.id
             WHERE item.id = ?
               AND item.farmer_id = ?
               AND orders.status = 'Completed'
             LIMIT 1`,
            [itemId, req.user.id]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: "Transaction not found." });
        }
        const row = rows[0];
        return res.json({
            transaction: {
                transactionId: `TX-${String(row.transaction_item_id).padStart(6, "0")}`,
                transactionItemId: row.transaction_item_id,
                orderId: row.order_id,
                customerName: row.customer_name,
                productName: row.product_name,
                quantity: Number(row.quantity),
                unit: row.unit || "unit",
                pricePerUnit: Number(row.price),
                totalAmount: Number(row.subtotal),
                paymentMethod: row.payment_method || "Cash at Pickup",
                paymentStatus: row.payment_status || "Pending",
                transactionReference: row.transaction_id || null,
                paymentDate: row.payment_date,
                orderCreatedAt: row.order_created_at,
                completedAt: row.order_completed_at
            }
        });
    } catch (error) {
        console.error("Farmer transaction detail query failed:", error.message);
        return res.status(500).json({ message: "Unable to load transaction details." });
    }
});

export default router;
