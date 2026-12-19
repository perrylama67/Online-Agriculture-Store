import assert from "node:assert/strict";
import test from "node:test";
import { rankRecommendations } from "../lib/recommendations.js";

function product(id, category = "Produce", overrides = {}) {
    return {
        id,
        name: `Product ${id}`,
        category,
        quantity: 5,
        stockStatus: "Available",
        approval_status: "Approved",
        ...overrides
    };
}

test("new customers receive products ranked by real popularity signals", () => {
    const recommendations = rankRecommendations(
        [product(1), product(2), product(3)],
        {
            categoryOrderCounts: {},
            categoryAverageRatings: {},
            productPurchaseCounts: {},
            productPopularityCounts: { 1: 5, 2: 2 }
        }
    );

    assert.deepEqual(recommendations.map((item) => item.id), [1, 2]);
    assert.equal(recommendations[0].popularityScore, 100);
    assert.equal(recommendations[0].recommendationScore, 20);
    assert.equal(recommendations[1].recommendationScore, 8);
});

test("category purchases and ratings personalize customer preference scores", () => {
    const recommendations = rankRecommendations(
        [product(1, "Seeds"), product(2, "Tools"), product(3, "Fertilizer")],
        {
            categoryOrderCounts: { Seeds: 4, Tools: 1 },
            categoryAverageRatings: { Fertilizer: 4 },
            productPurchaseCounts: {},
            productPopularityCounts: { 1: 1, 2: 1, 3: 1 }
        }
    );

    assert.equal(recommendations[0].id, 1);
    assert.equal(recommendations.find((item) => item.id === 1).customerPreferenceScore, 100);
    assert.equal(recommendations.find((item) => item.id === 2).customerPreferenceScore, 25);
    assert.equal(recommendations.find((item) => item.id === 3).customerPreferenceScore, 75);
});

test("repeat purchases contribute to the purchase-history score", () => {
    const recommendations = rankRecommendations(
        [product(1), product(2)],
        {
            categoryOrderCounts: {},
            categoryAverageRatings: {},
            productPurchaseCounts: { 1: 3, 2: 1 },
            productPopularityCounts: { 1: 1, 2: 1 }
        }
    );

    assert.equal(recommendations[0].id, 1);
    assert.equal(recommendations[0].purchaseHistoryScore, 100);
    assert.equal(recommendations[1].purchaseHistoryScore, 33.33);
});

test("unapproved, out-of-stock, and zero-quantity products are excluded", () => {
    const recommendations = rankRecommendations(
        [
            product(1),
            product(2, "Produce", { approval_status: "Pending" }),
            product(3, "Produce", { stockStatus: "Out of Stock" }),
            product(4, "Produce", { quantity: 0 }),
            product(5, "Produce", { stockStatus: null })
        ],
        {
            categoryOrderCounts: { Produce: 1 },
            categoryAverageRatings: {},
            productPurchaseCounts: {},
            productPopularityCounts: { 1: 1, 2: 10, 3: 10, 4: 10, 5: 10 }
        }
    );

    assert.deepEqual(recommendations.map((item) => item.id), [1]);
});
