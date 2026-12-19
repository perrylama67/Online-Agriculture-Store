export const farmerOrderTransitions = {
    Pending: ["Accepted", "Rejected", "Cancelled"],
    Accepted: ["Preparing", "Rejected", "Cancelled"],
    Preparing: ["Ready for Pickup", "Rejected", "Cancelled"],
    "Ready for Pickup": ["Completed", "Cancelled"],
    Completed: [],
    Rejected: [],
    Cancelled: []
};

export function canCompleteOrder(payment, confirmCashReceived) {
    if (!payment) {
        return "No payment record was found for this order.";
    }

    if (payment.payment_method === "Cash at Pickup") {
        if (payment.payment_status === "Paid") {
            return confirmCashReceived
                ? "Cash has already been confirmed for this order."
                : "";
        }
        if (payment.payment_status === "Pending" && confirmCashReceived) {
            return "";
        }
        return "Confirm that cash was received before completing this order.";
    }

    if (confirmCashReceived) {
        return "Cash confirmation is only available for Cash at Pickup orders.";
    }
    if (payment.payment_status !== "Paid") {
        return "Online payment has not been confirmed by the backend.";
    }
    return "";
}
