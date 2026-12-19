
import db from "../config/db.js";

const createNotificationsTable = (callback) => {
    const sql = `
        CREATE TABLE IF NOT EXISTS notifications (
            id INT AUTO_INCREMENT PRIMARY KEY,

            user_id INT NOT NULL,

            title VARCHAR(150) NULL,

            message TEXT NOT NULL,

            order_id INT NULL,

            product_id INT NULL,

            is_read BOOLEAN DEFAULT FALSE,

            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

            KEY idx_notifications_order_id (order_id),
            KEY idx_notifications_product_id (product_id),

            FOREIGN KEY (user_id)
            REFERENCES users(id)
            ON DELETE CASCADE,

            CONSTRAINT fk_notifications_order FOREIGN KEY (order_id)
            REFERENCES orders(id) ON DELETE SET NULL,

            CONSTRAINT fk_notifications_product FOREIGN KEY (product_id)
            REFERENCES products(id) ON DELETE SET NULL
        )
    `;

    db.query(sql, (err, result) => {
        if (err) {
            console.log("Notifications table creation failed:", err);
            if (callback) callback(err);
            return;
        }

        console.log("Notifications table created successfully!");
        if (callback) callback(null, result);
    });
};

export default createNotificationsTable;