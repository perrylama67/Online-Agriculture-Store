
import db from "../config/db.js";

const createUsersTable = (callback) => {
    const sql = `
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            email VARCHAR(150) NOT NULL UNIQUE,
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
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `;
            
    db.query(sql, (err) => {
        if (err) {
            console.error("Users table creation failed:", err);
            callback(err);
            return;
        }

        console.log("Users table created successfully!");
        callback(null);
    });
};

export default createUsersTable;
