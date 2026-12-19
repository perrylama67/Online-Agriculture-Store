import db from "../config/db.js";

const createProfileUpdateRequestsTable = (callback) => {
    const sql = `
        CREATE TABLE IF NOT EXISTS profile_update_requests (
            id INT AUTO_INCREMENT PRIMARY KEY,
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
            KEY idx_profile_update_requests_user_status (user_id, status),
            KEY idx_profile_update_requests_status_created (status, created_at),
            CONSTRAINT fk_profile_update_requests_user
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
            CONSTRAINT fk_profile_update_requests_reviewer
                FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL
        )
    `;

    db.query(sql, (error) => {
        if (error) {
            console.error("Profile update requests table creation failed:", error);
            callback(error);
            return;
        }

        callback(null);
    });
};

export default createProfileUpdateRequestsTable;
