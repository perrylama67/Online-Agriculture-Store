
import db from "../config/db.js";

const createReviewsTable = (callback) => {
    const sql = `
        CREATE TABLE IF NOT EXISTS reviews (
            id INT AUTO_INCREMENT PRIMARY KEY,

            customer_id INT NOT NULL,
            product_id INT NOT NULL,
            order_id INT NULL,
            order_item_id INT NULL,
            farmer_id INT NULL,

            rating INT NOT NULL,

            comment TEXT,

            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

            UNIQUE KEY uq_reviews_order_item (order_item_id),
            KEY idx_reviews_product_id (product_id),

            FOREIGN KEY (customer_id)
            REFERENCES users(id),

            FOREIGN KEY (product_id)
            REFERENCES products(id),

            FOREIGN KEY (order_id)
            REFERENCES orders(id) ON DELETE SET NULL,

            FOREIGN KEY (order_item_id)
            REFERENCES order_items(id) ON DELETE SET NULL,

            FOREIGN KEY (farmer_id)
            REFERENCES users(id) ON DELETE SET NULL,

            CHECK (rating BETWEEN 1 AND 5)
        )
    `;

    db.query(sql, (err, result) => {
        if (err) {
            console.log("Reviews table creation failed:", err);
            if (callback) callback(err);
            return;
        }

        console.log("Reviews table created successfully!");
        if (callback) callback(null, result);
    });
};

export default createReviewsTable;
