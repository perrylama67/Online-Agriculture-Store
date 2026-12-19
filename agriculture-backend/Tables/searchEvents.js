import db from "../config/db.js";

const createSearchEventsTable = (callback) => {
    const sql = `
        CREATE TABLE IF NOT EXISTS search_events (
            id BIGINT AUTO_INCREMENT PRIMARY KEY,
            customer_id INT NOT NULL,
            product_id INT NULL,
            category VARCHAR(100) NULL,
            normalized_query VARCHAR(255) NOT NULL,
            query_hash CHAR(64) NOT NULL,
            search_bucket BIGINT NOT NULL,
            searched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

            UNIQUE KEY uq_search_events_customer_query_bucket
                (customer_id, query_hash, search_bucket),
            KEY idx_search_events_product_time (product_id, searched_at),
            KEY idx_search_events_customer_time (customer_id, searched_at),
            KEY idx_search_events_category_time (category, searched_at),

            FOREIGN KEY (customer_id)
                REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (product_id)
                REFERENCES products(id) ON DELETE SET NULL
        )
    `;

    db.query(sql, (err, result) => {
        if (err) {
            console.log("Search events table creation failed:", err);
            if (callback) callback(err);
            return;
        }

        console.log("Search events table created successfully!");
        if (callback) callback(null, result);
    });
};

export default createSearchEventsTable;
