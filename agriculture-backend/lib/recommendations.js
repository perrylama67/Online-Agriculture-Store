function signalValue(signals, key) {
    const value = signals instanceof Map
        ? signals.get(key) ?? signals.get(String(key))
        : signals?.[key];
    const number = Number(value ?? 0);
    return Number.isFinite(number) ? Math.max(number, 0) : 0;
}

function maxSignalValue(signals) {
    const values = signals instanceof Map ? [...signals.values()] : Object.values(signals || {});
    return values.reduce((maximum, value) => {
        const number = Number(value);
        return Number.isFinite(number) ? Math.max(maximum, number, 0) : maximum;
    }, 0);
}

function normalizeScore(value, maximum) {
    return maximum > 0 ? Math.min(100, (value / maximum) * 100) : 0;
}

function isAvailableProduct(product) {
    return product.approval_status === "Approved" &&
        Number(product.quantity) > 0 &&
        product.stockStatus !== null &&
        product.stockStatus !== undefined &&
        product.stockStatus !== "Out of Stock";
}

function roundScore(value) {
    return Math.round(value * 100) / 100;
}

export function rankRecommendations(products, signals) {
    const availableProducts = products.filter(isAvailableProduct);
    const maxCategoryOrders = maxSignalValue(signals.categoryOrderCounts);
    const maxProductOrders = maxSignalValue(signals.productPurchaseCounts);
    const maxPopularity = availableProducts.reduce(
        (maximum, product) => Math.max(
            maximum,
            signalValue(signals.productPopularityCounts, product.id)
        ),
        0
    );

    return availableProducts
        .map((product) => {
            const categoryOrderCount = signalValue(
                signals.categoryOrderCounts,
                product.category
            );
            const categoryOrderScore = normalizeScore(categoryOrderCount, maxCategoryOrders);
            const averageRating = signalValue(signals.categoryAverageRatings, product.category);
            const hasCategoryOrders = categoryOrderCount > 0;
            const hasCategoryRating = averageRating >= 1 && averageRating <= 5;
            const categoryRatingScore = hasCategoryRating
                ? ((averageRating - 1) / 4) * 100
                : 0;
            const customerPreferenceScore = hasCategoryOrders && hasCategoryRating
                ? (categoryOrderScore + categoryRatingScore) / 2
                : hasCategoryOrders
                    ? categoryOrderScore
                    : categoryRatingScore;
            const productPurchaseCount = signalValue(
                signals.productPurchaseCounts,
                product.id
            );
            const purchaseHistoryScore = normalizeScore(productPurchaseCount, maxProductOrders);
            const popularityScore = normalizeScore(
                signalValue(signals.productPopularityCounts, product.id),
                maxPopularity
            );
            const recommendationScore =
                0.4 * customerPreferenceScore +
                0.4 * purchaseHistoryScore +
                0.2 * popularityScore;

            return {
                ...product,
                customerPreferenceScore: roundScore(customerPreferenceScore),
                purchaseHistoryScore: roundScore(purchaseHistoryScore),
                popularityScore: roundScore(popularityScore),
                recommendationScore: roundScore(recommendationScore)
            };
        })
        .filter((product) => product.recommendationScore > 0)
        .sort((left, right) =>
            right.recommendationScore - left.recommendationScore ||
            right.popularityScore - left.popularityScore ||
            right.purchaseHistoryScore - left.purchaseHistoryScore ||
            Number(right.id) - Number(left.id)
        );
}
