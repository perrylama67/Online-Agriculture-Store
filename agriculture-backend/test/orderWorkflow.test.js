import assert from "node:assert/strict";
import test from "node:test";
import { canCompleteOrder, farmerOrderTransitions } from "../lib/orderWorkflow.js";

test("farmer order statuses only allow the expected progression", () => {
    assert.deepEqual(farmerOrderTransitions.Pending, ["Accepted", "Rejected", "Cancelled"]);
    assert.deepEqual(farmerOrderTransitions.Accepted, ["Preparing", "Rejected", "Cancelled"]);
    assert.deepEqual(farmerOrderTransitions.Preparing, ["Ready for Pickup", "Rejected", "Cancelled"]);
    assert.deepEqual(farmerOrderTransitions["Ready for Pickup"], ["Completed", "Cancelled"]);
    assert.deepEqual(farmerOrderTransitions.Completed, []);
});

test("cash orders require an explicit receipt confirmation before completion", () => {
    const pendingCash = { payment_method: "Cash at Pickup", payment_status: "Pending" };
    assert.match(canCompleteOrder(pendingCash, false), /cash was received/i);
    assert.equal(canCompleteOrder(pendingCash, true), "");
    assert.equal(
        canCompleteOrder({ payment_method: "Cash at Pickup", payment_status: "Paid" }, false),
        ""
    );
    assert.match(
        canCompleteOrder({ payment_method: "Cash at Pickup", payment_status: "Paid" }, true),
        /already been confirmed/i
    );
});

test("non-cash orders can only complete after payment confirmation", () => {
    assert.match(
        canCompleteOrder({ payment_method: "Bank Transfer", payment_status: "Pending" }, false),
        /not been confirmed/i
    );
    assert.equal(canCompleteOrder({ payment_method: "Bank Transfer", payment_status: "Paid" }, false), "");
    assert.match(
        canCompleteOrder({ payment_method: "Bank Transfer", payment_status: "Pending" }, true),
        /only available for cash/i
    );
});

test("orders without a payment record cannot complete", () => {
    assert.match(canCompleteOrder(null, false), /no payment record/i);
});
