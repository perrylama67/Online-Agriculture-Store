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

export default router;
