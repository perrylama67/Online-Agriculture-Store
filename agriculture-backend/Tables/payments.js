
import db from "../config/db.js";

const createPaymentsTable = (callback) => {
    const sql = `
        CREATE TABLE IF NOT EXISTS payments (
            id INT AUTO_INCREMENT PRIMARY KEY,

            order_id INT NOT NULL,

            payment_method ENUM(
                'Cash at Pickup',
                'Cash on Delivery',
                'eSewa',
                'Khalti',
                'Bank Transfer'
            ) NOT NULL,

            transaction_id VARCHAR(150),

            amount DECIMAL(12,2) NOT NULL,

            payment_status ENUM(
                'Pending',
                'Paid',
                'Failed',
                'Refunded'
            ) DEFAULT 'Pending',

            payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

            FOREIGN KEY (order_id)
            REFERENCES orders(id)
        )
    `;

    db.query(sql, (err, result) => {
        if (err) {
            console.log("Payments table creation failed:", err);
            if (callback) callback(err);
            return;
        }

        console.log("Payments table created successfully!");
        if (callback) callback(null, result);
    });
};

export default createPaymentsTable;
