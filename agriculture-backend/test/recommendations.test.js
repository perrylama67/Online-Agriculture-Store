import assert from "node:assert/strict";
import test from "node:test";
import {
    diversifyRecommendations,
    rankRecommendations
} from "../lib/recommendations.js";

function product(id, name, category, overrides = {}) {
    return {
        id,
        name,
        category,
        description: "",
        brand: "",
        unit: "Kg",
        quantity: 5,
        stockStatus: "Available",
        approval_status: "Approved",
        ...overrides
    };
}

function baseSignals(overrides = {}) {
    return {
        customerId: 1,
        purchaseInteractions: [],
        ratingInteractions: [],
        searchInteractions: [],
        viewInteractions: [],
        cartInteractions: [],
        categorySearchInteractions: [],
        purchasePopularity: [],
        searchPopularity: [],
        ratingPopularity: [],
        globalRatingCount: 0,
        globalAverageRating: null,
        ...overrides
    };
}

test("content filtering matches a customer's purchased product features", () => {
    const recommendations = rankRecommendations(
        [
            product(1, "Tomatoes", "Vegetables", { description: "Fresh red tomatoes" }),
            product(2, "Green Peppers", "Vegetables", { description: "Fresh green produce" }),
            product(3, "Tractor", "Farm Equipment", { description: "Small farm machinery" })
        ],
        baseSignals({
            purchaseInteractions: [
                { customer_id: 1, product_id: 1, purchase_count: 1 }
            ]
        })
    );

    const similarProduct = recommendations.find((item) => item.id === 2);
    const unrelatedProduct = recommendations.find((item) => item.id === 3);
    assert.ok(similarProduct.contentBasedScore > (unrelatedProduct?.contentBasedScore || 0));
    assert.ok(similarProduct.contentBasedScore > 0);
});

test("exact product and category searches contribute to content preferences", () => {
    const recommendations = rankRecommendations(
        [
            product(1, "Tomatoes", "Vegetables"),
            product(2, "Green Peppers", "Vegetables"),
            product(3, "Tractor", "Farm Equipment")
        ],
        baseSignals({
            searchInteractions: [
                { customer_id: 1, product_id: 1, search_count: 2 }
            ],
            categorySearchInteractions: [
                { customer_id: 1, category: "Vegetables", search_count: 3 }
            ]
        })
    );

    assert.ok(recommendations.find((item) => item.id === 2).contentBasedScore > 0);
    assert.equal(
        recommendations.find((item) => item.id === 3)?.contentBasedScore || 0,
        0
    );
});

test("deduplicated product views and active cart items inform user preferences", () => {
    const recommendations = rankRecommendations(
        [
            product(10, "Tomatoes", "Vegetables"),
            product(20, "Onions", "Vegetables")
        ],
        baseSignals({
            viewInteractions: [
                { customer_id: 1, product_id: 10, view_count: 2 },
                { customer_id: 2, product_id: 10, view_count: 2 }
            ],
            cartInteractions: [
                { customer_id: 2, product_id: 20, cart_count: 1 }
            ]
        })
    );

    assert.ok(recommendations.find((item) => item.id === 10).contentBasedScore > 0);
    assert.ok(recommendations.find((item) => item.id === 20).collaborativeScore > 0);
});

test("collaborative filtering recommends products bought by users with overlapping purchases", () => {
    const recommendations = rankRecommendations(
        [
            product(10, "Tomatoes", "Vegetables"),
            product(20, "Onions", "Vegetables"),
            product(30, "Wrench", "Tools")
        ],
        baseSignals({
            purchaseInteractions: [
                { customer_id: 1, product_id: 10, purchase_count: 1 },
                { customer_id: 2, product_id: 10, purchase_count: 1 },
                { customer_id: 2, product_id: 20, purchase_count: 1 },
                { customer_id: 3, product_id: 99, purchase_count: 1 },
                { customer_id: 3, product_id: 30, purchase_count: 1 }
            ]
        })
    );

    assert.ok(recommendations.find((item) => item.id === 20).collaborativeScore > 0);
    assert.equal(recommendations.find((item) => item.id === 30)?.collaborativeScore || 0, 0);
});

test("collaborative filtering respects explicit positive and negative ratings", () => {
    const recommendations = rankRecommendations(
        [
            product(10, "Tomatoes", "Vegetables"),
            product(20, "Onions", "Vegetables"),
            product(30, "Wrench", "Tools")
        ],
        baseSignals({
            purchaseInteractions: [
                { customer_id: 1, product_id: 10, purchase_count: 1 },
                { customer_id: 2, product_id: 10, purchase_count: 1 },
                { customer_id: 2, product_id: 20, purchase_count: 1 },
                { customer_id: 3, product_id: 10, purchase_count: 1 },
                { customer_id: 3, product_id: 30, purchase_count: 1 }
            ],
            ratingInteractions: [
                { customer_id: 1, product_id: 10, rating_count: 1, average_rating: 5 },
                { customer_id: 2, product_id: 10, rating_count: 1, average_rating: 5 },
                { customer_id: 2, product_id: 20, rating_count: 1, average_rating: 5 },
                { customer_id: 3, product_id: 10, rating_count: 1, average_rating: 1 },
                { customer_id: 3, product_id: 30, rating_count: 1, average_rating: 1 }
            ]
        })
    );

    assert.ok(recommendations.find((item) => item.id === 20).collaborativeScore > 0);
    assert.equal(recommendations.find((item) => item.id === 30)?.collaborativeScore || 0, 0);
});

test("negative ratings reduce content similarity while positive ratings build preference", () => {
    const recommendations = rankRecommendations(
        [
            product(10, "Red Tomatoes", "Vegetables"),
            product(11, "Rose Seeds", "Seeds"),
            product(20, "Vine Tomatoes", "Vegetables"),
            product(21, "Rose Seeds", "Seeds")
        ],
        baseSignals({
            ratingInteractions: [
                { customer_id: 1, product_id: 10, rating_count: 1, average_rating: 5 },
                { customer_id: 1, product_id: 11, rating_count: 1, average_rating: 1 }
            ]
        })
    );

    assert.ok(recommendations.find((item) => item.id === 20).contentBasedScore > 0);
    assert.equal(recommendations.find((item) => item.id === 21)?.contentBasedScore || 0, 0);
});

test("purchase, search, and Bayesian rating confidence contribute distinct popularity scores", () => {
    const recommendations = rankRecommendations(
        [
            product(1, "Product A", "Produce"),
            product(2, "Product B", "Produce")
        ],
        baseSignals({
            purchasePopularity: [
                {
                    product_id: 1,
                    order_count: 5,
                    customer_count: 4,
                    quantity_total: 50,
                    recent_order_count: 4
                },
                {
                    product_id: 2,
                    order_count: 1,
                    customer_count: 1,
                    quantity_total: 10,
                    recent_order_count: 1
                }
            ],
            searchPopularity: [
                { product_id: 1, event_count: 1, customer_count: 1 },
                { product_id: 2, event_count: 5, customer_count: 4 }
            ],
            ratingPopularity: [
                { product_id: 1, rating_count: 1, average_rating: 5 },
                { product_id: 2, rating_count: 75, average_rating: 4.8 }
            ],
            globalRatingCount: 76,
            globalAverageRating: 4
        })
    );

    const productA = recommendations.find((item) => item.id === 1);
    const productB = recommendations.find((item) => item.id === 2);
    assert.ok(productA.purchasePopularityScore > productB.purchasePopularityScore);
    assert.ok(productB.searchPopularityScore > productA.searchPopularityScore);
    assert.ok(productB.ratingQualityScore > productA.ratingQualityScore);
    assert.equal(productA.rating_count, 1);
    assert.equal(productB.rating_count, 75);
});

test("purchase quantities are normalized within their own measurement units", () => {
    const recommendations = rankRecommendations(
        [
            product(1, "Tomatoes", "Vegetables", { unit: "Kg" }),
            product(2, "Seed Trays", "Supplies", { unit: "Piece" })
        ],
        baseSignals({
            purchasePopularity: [
                {
                    product_id: 1,
                    order_count: 1,
                    customer_count: 1,
                    quantity_total: 10,
                    recent_order_count: 1
                },
                {
                    product_id: 2,
                    order_count: 1,
                    customer_count: 1,
                    quantity_total: 1000,
                    recent_order_count: 1
                }
            ]
        })
    );

    assert.equal(
        recommendations.find((item) => item.id === 1).purchasePopularityScore,
        recommendations.find((item) => item.id === 2).purchasePopularityScore
    );
});

test("the final score combines each available hybrid component", () => {
    const recommendations = rankRecommendations(
        [
            product(10, "Tomatoes", "Vegetables"),
            product(20, "Onions", "Vegetables")
        ],
        baseSignals({
            purchaseInteractions: [
                { customer_id: 1, product_id: 10, purchase_count: 1 },
                { customer_id: 2, product_id: 10, purchase_count: 1 },
                { customer_id: 2, product_id: 20, purchase_count: 1 }
            ],
            purchasePopularity: [
                {
                    product_id: 20,
                    order_count: 2,
                    customer_count: 2,
                    quantity_total: 10,
                    recent_order_count: 1
                }
            ],
            searchPopularity: [
                { product_id: 20, event_count: 3, customer_count: 2 }
            ],
            ratingPopularity: [
                { product_id: 20, rating_count: 2, average_rating: 4.5 }
            ],
            globalRatingCount: 2,
            globalAverageRating: 4
        })
    );
    const onions = recommendations.find((item) => item.id === 20);
    const expected = Math.round((
        0.35 * onions.contentBasedScore +
        0.35 * onions.collaborativeScore +
        0.30 * onions.popularityScore
    ) * 100) / 100;

    assert.ok(onions.contentBasedScore > 0);
    assert.ok(onions.collaborativeScore > 0);
    assert.ok(onions.popularityScore > 0);
    assert.equal(onions.recommendationScore, expected);
});

test("new customers fall back to verified global popularity", () => {
    const recommendations = rankRecommendations(
        [
            product(1, "Popular Tomato", "Vegetables"),
            product(2, "Less Popular Potato", "Vegetables")
        ],
        baseSignals({
            customerId: 77,
            purchasePopularity: [
                {
                    product_id: 1,
                    order_count: 5,
                    customer_count: 4,
                    quantity_total: 50,
                    recent_order_count: 4
                },
                {
                    product_id: 2,
                    order_count: 1,
                    customer_count: 1,
                    quantity_total: 10,
                    recent_order_count: 1
                }
            ]
        })
    );

    assert.deepEqual(recommendations.map((item) => item.id), [1, 2]);
    assert.equal(
        recommendations[0].recommendationScore,
        recommendations[0].popularityScore
    );
});

test("products without an actual rating have no displayed rating", () => {
    const [recommendation] = rankRecommendations(
        [product(1, "Popular Tomato", "Vegetables")],
        baseSignals({
            purchasePopularity: [
                {
                    product_id: 1,
                    order_count: 1,
                    customer_count: 1,
                    quantity_total: 2,
                    recent_order_count: 1
                }
            ]
        })
    );

    assert.equal(recommendation.average_rating, null);
    assert.equal(recommendation.rating_count, 0);
    assert.equal(recommendation.ratingQualityScore, null);
});

test("recommendations exclude unavailable products and diversify categories", () => {
    const ranked = rankRecommendations(
        [
            product(1, "Tomato A", "Vegetables"),
            product(2, "Tomato B", "Vegetables"),
            product(3, "Tomato C", "Vegetables"),
            product(4, "Wrench", "Tools"),
            product(5, "Out of Stock", "Tools", { quantity: 0 })
        ],
        baseSignals({
            purchasePopularity: [
                { product_id: 1, order_count: 10, customer_count: 5, quantity_total: 20 },
                { product_id: 2, order_count: 9, customer_count: 5, quantity_total: 18 },
                { product_id: 3, order_count: 8, customer_count: 5, quantity_total: 16 },
                { product_id: 4, order_count: 7, customer_count: 4, quantity_total: 10 },
                { product_id: 5, order_count: 20, customer_count: 10, quantity_total: 50 }
            ]
        })
    );
    const diversified = diversifyRecommendations(ranked, 4, 2);

    assert.equal(ranked.some((item) => item.id === 5), false);
    assert.equal(diversified.filter((item) => item.category === "Vegetables").length, 2);
    assert.equal(diversified.length, 3);
    assert.equal(new Set(diversified.map((item) => item.id)).size, diversified.length);
});
