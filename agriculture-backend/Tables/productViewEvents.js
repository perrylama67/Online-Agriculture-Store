import db from "../config/db.js";

const createProductViewEventsTable = (callback) => {
    const sql = `
        CREATE TABLE IF NOT EXISTS product_view_events (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            customer_id INT NOT NULL,
            product_id INT NOT NULL,
            view_bucket BIGINT NOT NULL,
            viewed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

            UNIQUE KEY uq_product_view_customer_product_bucket
                (customer_id, product_id, view_bucket),
            KEY idx_product_views_product_time (product_id, viewed_at),
            KEY idx_product_views_customer_time (customer_id, viewed_at),

            FOREIGN KEY (customer_id)
                REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (product_id)
                REFERENCES products(id) ON DELETE CASCADE
        )
    `;

    db.query(sql, (err, result) => {
        if (err) {
            console.log("Product view events table creation failed:", err);
            if (callback) callback(err);
            return;
        }

        console.log("Product view events table created successfully!");
        if (callback) callback(null, result);
    });
};

export default createProductViewEventsTable;
