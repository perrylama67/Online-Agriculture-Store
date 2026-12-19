import bcrypt from "bcryptjs";
import db, { connectDatabase } from "../config/db.js";
import createUsersTable from "../Tables/UserTable.js";
import createProductsTable from "../Tables/products.js";
import createCartsTable from "../Tables/carts.js";
import createCartItemsTable from "../Tables/cartItems.js";
import createOrdersTable from "../Tables/orders.js";
import createOrderItemsTable from "../Tables/orderItems.js";
import createPaymentsTable from "../Tables/payments.js";
import createReviewsTable from "../Tables/reviews.js";
import createSearchEventsTable from "../Tables/searchEvents.js";
import createProductViewEventsTable from "../Tables/productViewEvents.js";
import createNotificationsTable from "../Tables/notifications.js";
import createDeliveriesTable from "../Tables/deliveries.js";
import createProfileUpdateRequestsTable from "../Tables/ProfileUpdateRequestTable.js";
import createContactMessagesTable from "../Tables/contactMessages.js";

const tables = [
    createUsersTable,
    createProductsTable,
    createCartsTable,
    createCartItemsTable,
    createOrdersTable,
    createOrderItemsTable,
    createPaymentsTable,
    createReviewsTable,
    createSearchEventsTable,
    createProductViewEventsTable,
    createNotificationsTable,
    createDeliveriesTable,
    createProfileUpdateRequestsTable,
    createContactMessagesTable
];

function createTable(createTableFn) {
    return new Promise((resolve, reject) => {
        createTableFn((error) => {
            if (error) {
                reject(error);
                return;
            }

            resolve();
        });
    });
}

async function ensureRoleColumn() {
    const [columns] = await db.promise().query("SHOW COLUMNS FROM users LIKE 'role'");

    if (columns.length === 0) {
        await db.promise().query(
            "ALTER TABLE users ADD COLUMN role VARCHAR(20) NULL DEFAULT 'user'"
        );
    } else {
        await db.promise().query(
            "ALTER TABLE users MODIFY COLUMN role VARCHAR(20) NULL"
        );
    }

    await db.promise().query(
        "UPDATE users SET role = 'user' WHERE role IS NULL OR role = ''"
    );
    await db.promise().query(
        "ALTER TABLE users MODIFY COLUMN role VARCHAR(20) NOT NULL DEFAULT 'user'"
    );
}

async function ensureProfilePictureColumn() {
    const [columns] = await db.promise().query(
        "SHOW COLUMNS FROM users LIKE 'profile_picture'"
    );

    if (columns.length === 0) {
        await db.promise().query(
            "ALTER TABLE users ADD COLUMN profile_picture VARCHAR(255) NULL"
        );
    }
}

async function ensureUserActiveColumn() {
    const [columns] = await db.promise().query(
        "SHOW COLUMNS FROM users LIKE 'is_active'"
    );

    if (columns.length === 0) {
        await db.promise().query(
            "ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1"
        );
    }
}

async function ensureNepalAddressSchema() {
    const columns = [
        ["users", "address_line", "TEXT NULL"],
        ["users", "province", "VARCHAR(100) NULL"],
        ["users", "district", "VARCHAR(100) NULL"],
        ["users", "municipality", "VARCHAR(200) NULL"],
        ["users", "ward_number", "INT NULL"],
        ["profile_update_requests", "requested_address_line", "TEXT NULL"],
        ["profile_update_requests", "requested_province", "VARCHAR(100) NULL"],
        ["profile_update_requests", "requested_district", "VARCHAR(100) NULL"],
        ["profile_update_requests", "requested_municipality", "VARCHAR(200) NULL"],
        ["profile_update_requests", "requested_ward_number", "INT NULL"]
    ];

    for (const [table, name, definition] of columns) {
        const [existing] = await db.promise().execute(
            `SELECT COLUMN_NAME
             FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = ?
               AND COLUMN_NAME = ?`,
            [table, name]
        );
        if (existing.length === 0) {
            await db.promise().query(
                `ALTER TABLE \`${table}\` ADD COLUMN \`${name}\` ${definition}`
            );
        }
    }
}

async function ensureProductApprovalSchema() {
    const columns = [
        ["approval_status", "ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending'"],
        ["approval_reason", "TEXT NULL"],
        ["approval_reviewed_at", "TIMESTAMP NULL"],
        ["approval_reviewed_by", "INT NULL"]
    ];

    for (const [name, definition] of columns) {
        const [existing] = await db.promise().execute(
            `SELECT COLUMN_NAME
             FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'products'
               AND COLUMN_NAME = ?`,
            [name]
        );
        if (existing.length === 0) {
            await db.promise().query(`ALTER TABLE products ADD COLUMN ${name} ${definition}`);
        }
    }

    const [indexes] = await db.promise().query(
        "SHOW INDEX FROM products WHERE Key_name = 'idx_products_approval_stock'"
    );
    if (indexes.length === 0) {
        await db.promise().query(
            "ALTER TABLE products ADD INDEX idx_products_approval_stock (approval_status, stockStatus)"
        );
    }

    const [reviewerForeignKey] = await db.promise().execute(
        `SELECT CONSTRAINT_NAME
         FROM information_schema.KEY_COLUMN_USAGE
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'products'
           AND CONSTRAINT_NAME = 'fk_products_approval_reviewer'
           AND REFERENCED_TABLE_NAME = 'users'`
    );
    if (reviewerForeignKey.length === 0) {
        await db.promise().query(
            `ALTER TABLE products
             ADD CONSTRAINT fk_products_approval_reviewer
             FOREIGN KEY (approval_reviewed_by) REFERENCES users(id)
             ON DELETE SET NULL`
        );
    }
}

async function ensureNotificationMetadataSchema() {
    const columns = [
        ["title", "VARCHAR(150) NULL"],
        ["order_id", "INT NULL"],
        ["product_id", "INT NULL"]
    ];
    for (const [name, definition] of columns) {
        const [existing] = await db.promise().execute(
            `SELECT COLUMN_NAME
             FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'notifications'
               AND COLUMN_NAME = ?`,
            [name]
        );
        if (existing.length === 0) {
            await db.promise().query(
                `ALTER TABLE notifications ADD COLUMN \`${name}\` ${definition}`
            );
        }
    }

    const indexes = [
        ["idx_notifications_order_id", "order_id"],
        ["idx_notifications_product_id", "product_id"]
    ];
    for (const [name, column] of indexes) {
        const [existing] = await db.promise().execute(
            `SELECT INDEX_NAME
             FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'notifications'
               AND INDEX_NAME = ?`,
            [name]
        );
        if (existing.length === 0) {
            await db.promise().query(
                `ALTER TABLE notifications ADD INDEX \`${name}\` (\`${column}\`)`
            );
        }
    }

    const foreignKeys = [
        ["fk_notifications_order", "order_id", "orders"],
        ["fk_notifications_product", "product_id", "products"]
    ];
    for (const [name, column, referencedTable] of foreignKeys) {
        const [existing] = await db.promise().execute(
            `SELECT CONSTRAINT_NAME
             FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'notifications'
               AND CONSTRAINT_NAME = ?
               AND REFERENCED_TABLE_NAME = ?`,
            [name, referencedTable]
        );
        if (existing.length === 0) {
            await db.promise().query(
                `ALTER TABLE notifications
                 ADD CONSTRAINT \`${name}\`
                 FOREIGN KEY (\`${column}\`) REFERENCES \`${referencedTable}\`(id)
                 ON DELETE SET NULL`
            );
        }
    }
}

async function ensureProductRatingSchema() {
    const reviewColumns = [
        ["order_id", "INT NULL"],
        ["order_item_id", "INT NULL"],
        ["farmer_id", "INT NULL"],
        ["updated_at", "TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"]
    ];

    for (const [name, definition] of reviewColumns) {
        const [existing] = await db.promise().execute(
            `SELECT COLUMN_NAME
             FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'reviews'
               AND COLUMN_NAME = ?`,
            [name]
        );
        if (existing.length === 0) {
            await db.promise().query(
                `ALTER TABLE reviews ADD COLUMN \`${name}\` ${definition}`
            );
        }
    }

    const [legacyUniqueIndexes] = await db.promise().query(
        `SELECT INDEX_NAME
         FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'reviews'
           AND NON_UNIQUE = 0
         GROUP BY INDEX_NAME
         HAVING GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) = 'customer_id,product_id'`
    );
    if (legacyUniqueIndexes.length > 0) {
        const [customerIndexes] = await db.promise().execute(
            `SELECT INDEX_NAME
             FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'reviews'
               AND COLUMN_NAME = 'customer_id'
               AND SEQ_IN_INDEX = 1
               AND NON_UNIQUE = 1
             LIMIT 1`
        );
        if (customerIndexes.length === 0) {
            await db.promise().query(
                "ALTER TABLE reviews ADD INDEX idx_reviews_customer_id (customer_id)"
            );
        }
    }

    for (const { INDEX_NAME: indexName } of legacyUniqueIndexes) {
        await db.promise().query(
            `ALTER TABLE reviews DROP INDEX \`${indexName.replace(/`/g, "``")}\``
        );
    }

    const [orderItemIndex] = await db.promise().query(
        "SHOW INDEX FROM reviews WHERE Key_name = 'uq_reviews_order_item'"
    );
    if (orderItemIndex.length === 0) {
        await db.promise().query(
            "ALTER TABLE reviews ADD UNIQUE INDEX uq_reviews_order_item (order_item_id)"
        );
    }

    const foreignKeys = [
        ["fk_reviews_order", "order_id", "orders"],
        ["fk_reviews_order_item", "order_item_id", "order_items"],
        ["fk_reviews_farmer", "farmer_id", "users"]
    ];
    for (const [name, column, referencedTable] of foreignKeys) {
        const [existing] = await db.promise().execute(
            `SELECT CONSTRAINT_NAME
             FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'reviews'
               AND CONSTRAINT_NAME = ?
               AND REFERENCED_TABLE_NAME = ?`,
            [name, referencedTable]
        );
        if (existing.length === 0) {
            await db.promise().query(
                `ALTER TABLE reviews
                 ADD CONSTRAINT \`${name}\`
                 FOREIGN KEY (\`${column}\`) REFERENCES \`${referencedTable}\`(id)
                 ON DELETE SET NULL`
            );
        }
    }

    const [orderColumns] = await db.promise().query(
        "SHOW COLUMNS FROM orders LIKE 'rating_prompt_shown_at'"
    );
    if (orderColumns.length === 0) {
        await db.promise().query(
            "ALTER TABLE orders ADD COLUMN rating_prompt_shown_at TIMESTAMP NULL"
        );
    }
}

async function ensureRecommendationIndexes() {
    const indexes = [
        ["orders", "idx_orders_status_updated_at", "status, updated_at"],
        ["reviews", "idx_reviews_customer_product", "customer_id, product_id"],
        ["search_events", "idx_search_events_category_time", "category, searched_at"]
    ];

    for (const [table, name, columns] of indexes) {
        const [existing] = await db.promise().execute(
            `SELECT INDEX_NAME
             FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = ?
               AND INDEX_NAME = ?`,
            [table, name]
        );
        if (existing.length === 0) {
            await db.promise().query(
                `ALTER TABLE \`${table}\` ADD INDEX \`${name}\` (${columns})`
            );
        }
    }
}

async function ensurePickupCommerceSchema() {
    await db.promise().query(
        `ALTER TABLE orders MODIFY COLUMN status ENUM(
            'Pending','Accepted','Preparing','Ready for Pickup','Completed',
            'Rejected','Cancelled','Confirmed','Processing','Shipped','Delivered'
        ) NOT NULL DEFAULT 'Pending'`
    );
    await db.promise().query(
        `ALTER TABLE payments MODIFY COLUMN payment_method ENUM(
            'Cash at Pickup','Cash on Delivery','eSewa','Khalti','Bank Transfer'
        ) NOT NULL`
    );
}

async function ensureAdminAccount() {
    const adminEmail = (process.env.ADMIN_EMAIL || "admin@gmail.com").trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || "Admin@123";

    if (process.env.NODE_ENV === "production" &&
        (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD)) {
        throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be configured in production.");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail) || adminPassword.length < 8) {
        throw new Error("The configured admin email or password is invalid.");
    }

    const [existingAdmins] = await db.promise().query(
        "SELECT id FROM users WHERE UPPER(role) = 'ADMIN' LIMIT 1"
    );
    if (existingAdmins.length > 0) {
        return;
    }

    const [existingAccount] = await db.promise().execute(
        "SELECT id FROM users WHERE email = ?",
        [adminEmail]
    );

    if (existingAccount.length > 0) {
        throw new Error(
            `Cannot seed admin: ${adminEmail} already belongs to a non-admin account.`
        );
    }

    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await db.promise().execute(
        `INSERT INTO users
            (name, email, phone, address, age, password, gender, role)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'admin')`,
        ["Administrator", adminEmail, "0000000000", "Local administrator", 18, passwordHash, "Other"]
    );

    console.log(`Administrator account ensured for ${adminEmail}.`);
}

export async function initializeDatabase() {
    await connectDatabase();

    for (const createTableFn of tables) {
        await createTable(createTableFn);
    }

    await ensureRoleColumn();
    await ensureProfilePictureColumn();
    await ensureUserActiveColumn();
    await ensureNepalAddressSchema();
    await ensureProductApprovalSchema();
    await ensureNotificationMetadataSchema();
    await ensureProductRatingSchema();
    await ensureRecommendationIndexes();
    await ensurePickupCommerceSchema();
    await ensureAdminAccount();
    console.log("Database initialization complete.");
}
