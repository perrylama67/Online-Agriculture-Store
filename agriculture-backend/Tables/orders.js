
import db from "../config/db.js";

const createOrdersTable = (callback) => {
    const sql = `
        CREATE TABLE IF NOT EXISTS orders (
            id INT AUTO_INCREMENT PRIMARY KEY,

            customer_id INT NOT NULL,

            total_amount DECIMAL(12,2) NOT NULL,

            shipping_address TEXT NOT NULL,
            rating_prompt_shown_at TIMESTAMP NULL,
            status ENUM(
                'Pending',
                'Accepted',
                'Preparing',
                'Ready for Pickup',
                'Completed',
                'Rejected',
                'Confirmed',
                'Processing',
                'Shipped',
                'Delivered',
                'Cancelled'
            ) DEFAULT 'Pending',

            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            ON UPDATE CURRENT_TIMESTAMP,

            FOREIGN KEY (customer_id)
            REFERENCES users(id)
        )
    `;

    db.query(sql, (err, result) => {
        if (err) {
            console.log("Orders table creation failed:", err);
            if (callback) callback(err);
            return;
        }

        console.log("Orders table created successfully!");
        if (callback) callback(null, result);
    });
};

export default createOrdersTable;
