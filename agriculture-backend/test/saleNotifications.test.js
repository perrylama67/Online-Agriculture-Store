import assert from "node:assert/strict";
import test from "node:test";
import { createSaleNotifications } from "../lib/saleNotifications.js";

test("sale notifications use distinct customer and farmer messages from order item data", () => {
    const notifications = createSaleNotifications(17, 8, {
        product_id: 12,
        farmer_id: 34,
        product_name: "Tomato",
        quantity: "5.00",
        unit: "Kg",
        subtotal: "400.00"
    });

    assert.deepEqual(notifications, [
        {
            userId: 8,
            title: "Purchase Successful!",
            message: "Your product purchase was successful! You purchased Tomato (Product ID: #12), Quantity: 5 Kg, for Rs. 400. Your order number is #17.",
            orderId: 17,
            productId: 12
        },
        {
            userId: 34,
            title: "Product Sold Successfully!",
            message: "Congratulations! Your product Tomato (Product ID: #12), Quantity: 5 Kg, has been sold successfully for Rs. 400. Order number: #17.",
            orderId: 17,
            productId: 12
        }
    ]);
});

test("sale notification amounts retain decimal precision when needed", () => {
    const [customerNotification, farmerNotification] = createSaleNotifications(21, 9, {
        product_id: 18,
        farmer_id: 35,
        product_name: "Seed Pack",
        quantity: "1.5",
        unit: "Kg",
        subtotal: "1250.75"
    });

    assert.match(customerNotification.message, /Quantity: 1\.5 Kg, for Rs\. 1,250\.75/);
    assert.match(farmerNotification.message, /sold successfully for Rs\. 1,250\.75/);
});

test("each item in a multi-farmer order targets its customer and owning farmer", () => {
    const orderId = 29;
    const customerId = 10;
    const items = [
        { product_id: 4, farmer_id: 20, product_name: "Beans", quantity: 2, unit: "Kg", subtotal: 100 },
        { product_id: 7, farmer_id: 21, product_name: "Hoe", quantity: 1, unit: "piece", subtotal: 350 }
    ];

    const notifications = items.flatMap((item) =>
        createSaleNotifications(orderId, customerId, item)
    );

    assert.deepEqual(notifications.map(({ userId, title, orderId: linkedOrder, productId }) => ({
        userId,
        title,
        orderId: linkedOrder,
        productId
    })), [
        { userId: customerId, title: "Purchase Successful!", orderId, productId: 4 },
        { userId: 20, title: "Product Sold Successfully!", orderId, productId: 4 },
        { userId: customerId, title: "Purchase Successful!", orderId, productId: 7 },
        { userId: 21, title: "Product Sold Successfully!", orderId, productId: 7 }
    ]);
});
