import { createDatabaseConnection } from "../config/db.js";

export async function withTransaction(callback) {
    const connection = createDatabaseConnection();
    let connected = false;
    let promiseConnection;

    try {
        await new Promise((resolve, reject) => {
            connection.connect((error) => {
                if (error) {
                    reject(error);
                    return;
                }
                connected = true;
                resolve();
            });
        });

        promiseConnection = connection.promise();
        await promiseConnection.beginTransaction();
        const result = await callback(promiseConnection);
        await promiseConnection.commit();
        return result;
    } catch (error) {
        if (connected) {
            try {
                await promiseConnection.rollback();
            } catch (rollbackError) {
                console.error("Database transaction rollback failed:", rollbackError.message);
            }
        }
        throw error;
    } finally {
        if (connected) {
            try {
                await promiseConnection.end();
            } catch (closeError) {
                console.error("Database transaction connection close failed:", closeError.message);
            }
        } else {
            connection.destroy();
        }
    }
}
