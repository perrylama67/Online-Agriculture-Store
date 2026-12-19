CREATE DATABASE IF NOT EXISTS online_agriculture_store
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE online_agriculture_store;

CREATE TABLE IF NOT EXISTS users (
    id INT NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    address TEXT NOT NULL,
    address_line TEXT NULL,
    province VARCHAR(100) NULL,
    district VARCHAR(100) NULL,
    municipality VARCHAR(200) NULL,
    ward_number INT NULL,
    age INT NOT NULL,
    password VARCHAR(255) NOT NULL,
    gender VARCHAR(30) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    profile_picture VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @profile_picture_column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'profile_picture'
);
SET @profile_picture_migration = IF(
    @profile_picture_column_exists = 0,
    'ALTER TABLE users ADD COLUMN profile_picture VARCHAR(255) NULL',
    'SELECT 1'
);
PREPARE profile_picture_migration_statement FROM @profile_picture_migration;
EXECUTE profile_picture_migration_statement;
DEALLOCATE PREPARE profile_picture_migration_statement;

SET @is_active_column_exists = (
    SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'is_active'
);
SET @is_active_migration = IF(
    @is_active_column_exists = 0,
    'ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1',
    'SELECT 1'
);
PREPARE is_active_migration_statement FROM @is_active_migration;
EXECUTE is_active_migration_statement;
DEALLOCATE PREPARE is_active_migration_statement;

CREATE TABLE IF NOT EXISTS profile_update_requests (
    id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    requested_name VARCHAR(100) NOT NULL,
    requested_email VARCHAR(150) NOT NULL,
    requested_phone VARCHAR(20) NOT NULL,
    requested_address TEXT NOT NULL,
    requested_address_line TEXT NULL,
    requested_province VARCHAR(100) NULL,
    requested_district VARCHAR(100) NULL,
    requested_municipality VARCHAR(200) NULL,
    requested_ward_number INT NULL,
    requested_profile_picture VARCHAR(255) NULL,
    remove_profile_picture BOOLEAN NOT NULL DEFAULT FALSE,
    status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
    rejection_reason TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL,
    reviewed_by INT NULL,
    PRIMARY KEY (id),
    KEY idx_profile_update_requests_user_status (user_id, status),
    KEY idx_profile_update_requests_status_created (status, created_at),
    CONSTRAINT fk_profile_update_requests_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_profile_update_requests_reviewer
        FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
    id INT NOT NULL AUTO_INCREMENT,
    farmer_id INT NOT NULL,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(100) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    unit VARCHAR(30) DEFAULT 'Kg',
    description TEXT,
    brand VARCHAR(100),
    stockStatus VARCHAR(30) DEFAULT 'Available',
    location VARCHAR(200) NOT NULL,
    image VARCHAR(255),
    approval_status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
    approval_reason TEXT NULL,
    approval_reviewed_at TIMESTAMP NULL,
    approval_reviewed_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_products_farmer_id (farmer_id),
    KEY idx_products_approval_stock (approval_status, stockStatus),
    CONSTRAINT fk_products_farmer
        FOREIGN KEY (farmer_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_products_approval_reviewer
        FOREIGN KEY (approval_reviewed_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @product_approval_status_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'approval_status'
);
SET @product_approval_status_migration = IF(
    @product_approval_status_exists = 0,
    'ALTER TABLE products ADD COLUMN approval_status ENUM(''Pending'', ''Approved'', ''Rejected'') NOT NULL DEFAULT ''Pending''',
    'SELECT 1'
);
PREPARE product_approval_status_statement FROM @product_approval_status_migration;
EXECUTE product_approval_status_statement;
DEALLOCATE PREPARE product_approval_status_statement;

SET @product_approval_reason_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'approval_reason'
);
SET @product_approval_reason_migration = IF(
    @product_approval_reason_exists = 0,
    'ALTER TABLE products ADD COLUMN approval_reason TEXT NULL',
    'SELECT 1'
);
PREPARE product_approval_reason_statement FROM @product_approval_reason_migration;
EXECUTE product_approval_reason_statement;
DEALLOCATE PREPARE product_approval_reason_statement;

SET @product_approval_reviewed_at_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'approval_reviewed_at'
);
SET @product_approval_reviewed_at_migration = IF(
    @product_approval_reviewed_at_exists = 0,
    'ALTER TABLE products ADD COLUMN approval_reviewed_at TIMESTAMP NULL',
    'SELECT 1'
);
PREPARE product_approval_reviewed_at_statement FROM @product_approval_reviewed_at_migration;
EXECUTE product_approval_reviewed_at_statement;
DEALLOCATE PREPARE product_approval_reviewed_at_statement;

SET @product_approval_reviewer_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'approval_reviewed_by'
);
SET @product_approval_reviewer_migration = IF(
    @product_approval_reviewer_exists = 0,
    'ALTER TABLE products ADD COLUMN approval_reviewed_by INT NULL',
    'SELECT 1'
);
PREPARE product_approval_reviewer_statement FROM @product_approval_reviewer_migration;
EXECUTE product_approval_reviewer_statement;
DEALLOCATE PREPARE product_approval_reviewer_statement;

SET @product_approval_index_exists = (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND INDEX_NAME = 'idx_products_approval_stock'
);
SET @product_approval_index_migration = IF(
    @product_approval_index_exists = 0,
    'ALTER TABLE products ADD INDEX idx_products_approval_stock (approval_status, stockStatus)',
    'SELECT 1'
);
PREPARE product_approval_index_statement FROM @product_approval_index_migration;
EXECUTE product_approval_index_statement;
DEALLOCATE PREPARE product_approval_index_statement;

SET @product_approval_fk_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products'
      AND CONSTRAINT_NAME = 'fk_products_approval_reviewer' AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);
SET @product_approval_fk_migration = IF(
    @product_approval_fk_exists = 0,
    'ALTER TABLE products ADD CONSTRAINT fk_products_approval_reviewer FOREIGN KEY (approval_reviewed_by) REFERENCES users (id) ON DELETE SET NULL',
    'SELECT 1'
);
PREPARE product_approval_fk_statement FROM @product_approval_fk_migration;
EXECUTE product_approval_fk_statement;
DEALLOCATE PREPARE product_approval_fk_statement;

CREATE TABLE IF NOT EXISTS carts (
    id INT NOT NULL AUTO_INCREMENT,
    customer_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_carts_customer_id (customer_id),
    CONSTRAINT fk_carts_customer
        FOREIGN KEY (customer_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cart_items (
    id INT NOT NULL AUTO_INCREMENT,
    cart_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_cart_items_cart_product (cart_id, product_id),
    KEY idx_cart_items_product_id (product_id),
    CONSTRAINT fk_cart_items_cart
        FOREIGN KEY (cart_id) REFERENCES carts (id) ON DELETE CASCADE,
    CONSTRAINT fk_cart_items_product
        FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
    id INT NOT NULL AUTO_INCREMENT,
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
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_orders_customer_id (customer_id),
    KEY idx_orders_status_updated_at (status, updated_at),
    CONSTRAINT fk_orders_customer
        FOREIGN KEY (customer_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
    id INT NOT NULL AUTO_INCREMENT,
    order_id INT NOT NULL,
    product_id INT NOT NULL,
    farmer_id INT NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    unit VARCHAR(30),
    price DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(12,2) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_order_items_order_id (order_id),
    KEY idx_order_items_product_id (product_id),
    KEY idx_order_items_farmer_id (farmer_id),
    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product
        FOREIGN KEY (product_id) REFERENCES products (id),
    CONSTRAINT fk_order_items_farmer
        FOREIGN KEY (farmer_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
    id INT NOT NULL AUTO_INCREMENT,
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
    PRIMARY KEY (id),
    KEY idx_payments_order_id (order_id),
    CONSTRAINT fk_payments_order
        FOREIGN KEY (order_id) REFERENCES orders (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reviews (
    id INT NOT NULL AUTO_INCREMENT,
    customer_id INT NOT NULL,
    product_id INT NOT NULL,
    order_id INT NULL,
    order_item_id INT NULL,
    farmer_id INT NULL,
    rating INT NOT NULL,
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_reviews_order_item (order_item_id),
    KEY idx_reviews_product_id (product_id),
    KEY idx_reviews_customer_product (customer_id, product_id),
    CONSTRAINT fk_reviews_customer
        FOREIGN KEY (customer_id) REFERENCES users (id),
    CONSTRAINT fk_reviews_product
        FOREIGN KEY (product_id) REFERENCES products (id),
    CONSTRAINT fk_reviews_order
        FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE SET NULL,
    CONSTRAINT fk_reviews_order_item
        FOREIGN KEY (order_item_id) REFERENCES order_items (id) ON DELETE SET NULL,
    CONSTRAINT fk_reviews_farmer
        FOREIGN KEY (farmer_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS search_events (
    id BIGINT NOT NULL AUTO_INCREMENT,
    customer_id INT NOT NULL,
    product_id INT NULL,
    category VARCHAR(100) NULL,
    normalized_query VARCHAR(255) NOT NULL,
    query_hash CHAR(64) NOT NULL,
    search_bucket BIGINT NOT NULL,
    searched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_search_events_customer_query_bucket
        (customer_id, query_hash, search_bucket),
    KEY idx_search_events_product_time (product_id, searched_at),
    KEY idx_search_events_customer_time (customer_id, searched_at),
    KEY idx_search_events_category_time (category, searched_at),
    CONSTRAINT fk_search_events_customer
        FOREIGN KEY (customer_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_search_events_product
        FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_view_events (
    id BIGINT NOT NULL AUTO_INCREMENT,
    customer_id INT NOT NULL,
    product_id INT NOT NULL,
    view_bucket BIGINT NOT NULL,
    viewed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_product_view_customer_product_bucket
        (customer_id, product_id, view_bucket),
    KEY idx_product_views_product_time (product_id, viewed_at),
    KEY idx_product_views_customer_time (customer_id, viewed_at),
    CONSTRAINT fk_product_views_customer
        FOREIGN KEY (customer_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_product_views_product
        FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
    id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    title VARCHAR(150) NULL,
    message TEXT NOT NULL,
    order_id INT NULL,
    product_id INT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_notifications_user_id (user_id),
    KEY idx_notifications_order_id (order_id),
    KEY idx_notifications_product_id (product_id),
    CONSTRAINT fk_notifications_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_notifications_order
        FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE SET NULL,
    CONSTRAINT fk_notifications_product
        FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @notification_title_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'notifications'
      AND COLUMN_NAME = 'title'
);
SET @notification_title_migration = IF(
    @notification_title_exists = 0,
    'ALTER TABLE notifications ADD COLUMN title VARCHAR(150) NULL',
    'SELECT 1'
);
PREPARE notification_title_statement FROM @notification_title_migration;
EXECUTE notification_title_statement;
DEALLOCATE PREPARE notification_title_statement;

SET @notification_order_id_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'notifications'
      AND COLUMN_NAME = 'order_id'
);
SET @notification_order_id_migration = IF(
    @notification_order_id_exists = 0,
    'ALTER TABLE notifications ADD COLUMN order_id INT NULL',
    'SELECT 1'
);
PREPARE notification_order_id_statement FROM @notification_order_id_migration;
EXECUTE notification_order_id_statement;
DEALLOCATE PREPARE notification_order_id_statement;

SET @notification_product_id_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'notifications'
      AND COLUMN_NAME = 'product_id'
);
SET @notification_product_id_migration = IF(
    @notification_product_id_exists = 0,
    'ALTER TABLE notifications ADD COLUMN product_id INT NULL',
    'SELECT 1'
);
PREPARE notification_product_id_statement FROM @notification_product_id_migration;
EXECUTE notification_product_id_statement;
DEALLOCATE PREPARE notification_product_id_statement;

SET @notification_order_index_exists = (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'notifications'
      AND INDEX_NAME = 'idx_notifications_order_id'
);
SET @notification_order_index_migration = IF(
    @notification_order_index_exists = 0,
    'ALTER TABLE notifications ADD INDEX idx_notifications_order_id (order_id)',
    'SELECT 1'
);
PREPARE notification_order_index_statement FROM @notification_order_index_migration;
EXECUTE notification_order_index_statement;
DEALLOCATE PREPARE notification_order_index_statement;

SET @notification_product_index_exists = (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'notifications'
      AND INDEX_NAME = 'idx_notifications_product_id'
);
SET @notification_product_index_migration = IF(
    @notification_product_index_exists = 0,
    'ALTER TABLE notifications ADD INDEX idx_notifications_product_id (product_id)',
    'SELECT 1'
);
PREPARE notification_product_index_statement FROM @notification_product_index_migration;
EXECUTE notification_product_index_statement;
DEALLOCATE PREPARE notification_product_index_statement;

SET @notification_order_fk_exists = (
    SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'notifications'
      AND CONSTRAINT_NAME = 'fk_notifications_order'
      AND REFERENCED_TABLE_NAME = 'orders'
);
SET @notification_order_fk_migration = IF(
    @notification_order_fk_exists = 0,
    'ALTER TABLE notifications ADD CONSTRAINT fk_notifications_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE SET NULL',
    'SELECT 1'
);
PREPARE notification_order_fk_statement FROM @notification_order_fk_migration;
EXECUTE notification_order_fk_statement;
DEALLOCATE PREPARE notification_order_fk_statement;

SET @notification_product_fk_exists = (
    SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'notifications'
      AND CONSTRAINT_NAME = 'fk_notifications_product'
      AND REFERENCED_TABLE_NAME = 'products'
);
SET @notification_product_fk_migration = IF(
    @notification_product_fk_exists = 0,
    'ALTER TABLE notifications ADD CONSTRAINT fk_notifications_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL',
    'SELECT 1'
);
PREPARE notification_product_fk_statement FROM @notification_product_fk_migration;
EXECUTE notification_product_fk_statement;
DEALLOCATE PREPARE notification_product_fk_statement;

CREATE TABLE IF NOT EXISTS deliveries (
    id INT NOT NULL AUTO_INCREMENT,
    order_id INT NOT NULL,
    tracking_number VARCHAR(100),
    delivery_status ENUM(
        'Pending',
        'Assigned',
        'Picked Up',
        'In Transit',
        'Delivered',
        'Failed'
    ) DEFAULT 'Pending',
    delivery_address TEXT NOT NULL,
    delivery_date DATETIME,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_deliveries_order_id (order_id),
    CONSTRAINT fk_deliveries_order
        FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contact_messages (
    id INT NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    subject VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    status ENUM('New', 'Read', 'Resolved') NOT NULL DEFAULT 'New',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_contact_messages_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO users
    (name, email, phone, address, age, password, gender, role)
VALUES
    (
        'Administrator',
        'admin@gmail.com',
        '0000000000',
        'Local administrator',
        18,
        '$2b$10$2c/JwpABIgbgeI9tMAOncOkJGJ5iTl43rZXdHu9TpbGI62XmgIQ4i',
        'Other',
        'admin'
    )
ON DUPLICATE KEY UPDATE
    email = VALUES(email);
