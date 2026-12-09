
import mysql from "mysql2";
import dotenv from "dotenv";

dotenv.config();

const databaseConfig = {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "online_agriculture_store"
};

const db = mysql.createConnection(databaseConfig);

export const createDatabaseConnection = () => mysql.createConnection(databaseConfig);

let connectionPromise;

export const connectDatabase = () => {
    if (!connectionPromise) {
        connectionPromise = new Promise((resolve, reject) => {
            db.connect((err) => {
                if (err) {
                    connectionPromise = null;
                    reject(err);
                    return;
                }

                console.log("MySQL Connected Successfully!");
                resolve(db);
            });
        });
    }

    return connectionPromise;
};

export default db;
