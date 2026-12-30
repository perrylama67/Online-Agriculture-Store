import assert from "node:assert/strict";
import test from "node:test";
import { rankSimilarProducts } from "../../algorithms/index.js";

test("related product score combines the existing category, brand, unit, and text weights", () => {
    const [recommendation] = rankSimilarProducts(
        [{
            id: 2,
            name: "Fresh red tomato",
            category: "Produce",
            brand: "Farm Co",
            unit: "Kg",
            description: "Organic produce"
        }],
        {
            id: 1,
            name: "Fresh red apple",
            category: "Produce",
            brand: "Farm Co",
            unit: "Kg",
            description: "Organic produce"
        }
    );

    assert.equal(recommendation.similarity, 10.5);
});

test("related product ranking excludes the current item and unrelated items", () => {
    const recommendations = rankSimilarProducts(
        [
            { id: 1, name: "Tomato", category: "Produce" },
            { id: 2, name: "Potato", category: "Produce" },
            { id: 3, name: "Onion", category: "Produce" },
            { id: 4, name: "Wrench", category: "Tools" }
        ],
        { id: 1, name: "Tomato", category: "Produce" },
        1
    );

    assert.deepEqual(recommendations.map((product) => product.id), [3]);
});
