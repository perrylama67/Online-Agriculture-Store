function formatAmount(value) {
    return Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function formatQuantity(value) {
    return Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export function createSaleNotifications(orderId, customerId, item) {
    const productName = item.product_name;
    const productId = Number(item.product_id);
    const quantity = formatQuantity(item.quantity);
    const unit = item.unit || "unit";
    const amount = formatAmount(item.subtotal);

    return [
        {
            userId: Number(customerId),
            title: "Purchase Successful!",
            message: `Your product purchase was successful! You purchased ${productName} (Product ID: #${productId}), Quantity: ${quantity} ${unit}, for Rs. ${amount}. Your order number is #${orderId}.`
        },
        {
            userId: Number(item.farmer_id),
            title: "Product Sold Successfully!",
            message: `Congratulations! Your product ${productName} (Product ID: #${productId}), Quantity: ${quantity} ${unit}, has been sold successfully for Rs. ${amount}. Order number: #${orderId}.`
        }
    ].map((notification) => ({
        ...notification,
        orderId: Number(orderId),
        productId
    }));
}
