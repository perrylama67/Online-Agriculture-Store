import db from "../config/db.js";

const createContactMessagesTable = (callback) => {
    const sql = `
        CREATE TABLE IF NOT EXISTS contact_messages (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            email VARCHAR(150) NOT NULL,
            phone VARCHAR(20) NOT NULL,
            subject VARCHAR(200) NOT NULL,
            message TEXT NOT NULL,
            status ENUM('New', 'Read', 'Resolved') NOT NULL DEFAULT 'New',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            KEY idx_contact_messages_status_created (status, created_at)
        )
    `;

    db.query(sql, (error) => {
        if (error) {
            console.error("Contact messages table creation failed:", error);
            callback(error);
            return;
        }

        callback(null);
    });
};

export default createContactMessagesTable;
