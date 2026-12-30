// Final recommendation weights: content similarity, collaborative preference, and popularity.
const hybridWeights = {
    content: 0.35,
    collaborative: 0.35,
    popularity: 0.30
};
// Popularity combines purchase, search, and rating quality signals.
const popularityWeights = {
    purchases: 0.45,
    searches: 0.25,
    ratings: 0.30
};
const stopWords = new Set(["and", "for", "from", "the", "with"]);

function idKey(value) {
    return value === null || value === undefined ? "" : String(value);
}

function numericValue(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
}

function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
}

function normalizeLogCount(value, maximum) {
    if (maximum <= 0 || value <= 0) return 0;
    // Log scaling reduces the effect of extreme counts while keeping the score relative to its maximum.
    return (Math.log1p(value) / Math.log1p(maximum)) * 100;
}

function isAvailableProduct(product) {
    return product.approval_status === "Approved" &&
        Number(product.quantity) > 0 &&
        product.stockStatus !== null &&
        product.stockStatus !== undefined &&
        product.stockStatus !== "Out of Stock";
}

function tokenize(value) {
    return String(value || "")
        .normalize("NFKC")
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu)
        ?.filter((token) => token.length > 1 && !stopWords.has(token)) || [];
}

function productTerms(product) {
    const terms = new Map();
    const addTerms = (value, weight) => {
        for (const token of tokenize(value)) {
            terms.set(token, (terms.get(token) || 0) + weight);
        }
    };

    addTerms(product.category, 3);
    addTerms(product.name, 2);
    addTerms(product.brand, 1);
    addTerms(product.description, 0.35);
    return terms;
}

function normalizeVector(vector) {
    // L2 normalization makes vector similarity independent of the amount of product text.
    const magnitude = Math.sqrt(
        [...vector.values()].reduce((total, value) => total + value * value, 0)
    );
    if (!magnitude) return new Map();
    return new Map([...vector].map(([term, value]) => [term, value / magnitude]));
}

function buildProductVectors(products) {
    const termsByProduct = new Map();
    const documentFrequency = new Map();

    for (const product of products) {
        const key = idKey(product.id);
        if (!key || termsByProduct.has(key)) continue;
        const terms = productTerms(product);
        termsByProduct.set(key, terms);
        for (const term of terms.keys()) {
            documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
        }
    }

    const documentCount = Math.max(termsByProduct.size, 1);
    const vectors = new Map();
    for (const [productId, terms] of termsByProduct) {
        const vector = new Map();
        for (const [term, frequency] of terms) {
            // IDF gives rarer product terms more weight than terms shared across the catalog.
            const inverseDocumentFrequency = Math.log(
                1 + (documentCount + 1) / (documentFrequency.get(term) + 1)
            ) + 1;
            vector.set(term, frequency * inverseDocumentFrequency);
        }
        vectors.set(productId, normalizeVector(vector));
    }
    return vectors;
}

function cosineSimilarity(first, second) {
    if (first.size === 0 || second.size === 0) return 0;
    // The dot product of normalized vectors measures their cosine similarity.
    let dotProduct = 0;
    for (const [term, value] of first) {
        dotProduct += value * (second.get(term) || 0);
    }
    return clamp(dotProduct, 0, 1);
}

function addScaledVector(target, source, scale) {
    for (const [term, value] of source) {
        target.set(term, (target.get(term) || 0) + value * scale);
    }
}

function interactionStrength(interaction) {
    if (interaction.ratingCount > 0) {
        // Center explicit ratings at neutral (3 stars), mapping the 1-5 scale to -1..1.
        return clamp((interaction.averageRating - 3) / 2, -1, 1);
    }
    // Log-scaled search and view signals are capped so repeated events cannot dominate.
    let strength = interaction.purchaseCount > 0 ? 0.25 : 0;
    if (interaction.searchCount > 0) {
        strength += Math.min(0.15, Math.log1p(interaction.searchCount) * 0.05);
    }
    if (interaction.viewCount > 0) {
        strength += Math.min(0.10, Math.log1p(interaction.viewCount) * 0.04);
    }
    if (interaction.cartCount > 0) strength += 0.15;
    return Math.min(0.55, strength);
}

function buildUserInteractions(signals) {
    const users = new Map();
    const getInteraction = (userId, productId) => {
        const userKey = idKey(userId);
        const productKey = idKey(productId);
        if (!userKey || !productKey) return null;
        if (!users.has(userKey)) users.set(userKey, new Map());
        const interactions = users.get(userKey);
        if (!interactions.has(productKey)) {
            interactions.set(productKey, {
                purchaseCount: 0,
                searchCount: 0,
                viewCount: 0,
                cartCount: 0,
                ratingCount: 0,
                averageRating: null
            });
        }
        return interactions.get(productKey);
    };

    for (const row of signals.purchaseInteractions || []) {
        const interaction = getInteraction(row.customer_id, row.product_id);
        if (interaction) interaction.purchaseCount += numericValue(row.purchase_count);
    }
    for (const row of signals.searchInteractions || []) {
        const interaction = getInteraction(row.customer_id, row.product_id);
        if (interaction) interaction.searchCount += numericValue(row.search_count);
    }
    for (const row of signals.viewInteractions || []) {
        const interaction = getInteraction(row.customer_id, row.product_id);
        if (interaction) interaction.viewCount += numericValue(row.view_count);
    }
    for (const row of signals.cartInteractions || []) {
        const interaction = getInteraction(row.customer_id, row.product_id);
        if (interaction) interaction.cartCount += numericValue(row.cart_count);
    }
    for (const row of signals.ratingInteractions || []) {
        const interaction = getInteraction(row.customer_id, row.product_id);
        if (interaction) {
            interaction.ratingCount = numericValue(row.rating_count);
            interaction.averageRating = numericValue(row.average_rating);
        }
    }
    return users;
}

function calculateContentScores(
    products,
    vectors,
    customerInteractions,
    categorySearchInteractions,
    customerId
) {
    const positiveProfile = new Map();
    const negativeProfile = new Map();

    for (const [productId, interaction] of customerInteractions || []) {
        const vector = vectors.get(productId);
        const strength = interactionStrength(interaction);
        if (!vector || strength === 0) continue;
        if (strength > 0) {
            addScaledVector(positiveProfile, vector, strength);
        } else {
            addScaledVector(negativeProfile, vector, Math.abs(strength));
        }
    }
    for (const search of categorySearchInteractions || []) {
        if (idKey(search.customer_id) !== idKey(customerId)) continue;
        const categoryTerms = new Map(
            [...new Set(tokenize(search.category))].map((term) => [term, 3])
        );
        // Log scaling caps the preference boost from repeated category searches.
        const strength = Math.min(
            0.5,
            Math.log1p(numericValue(search.search_count)) * 0.15
        );
        addScaledVector(positiveProfile, normalizeVector(categoryTerms), strength);
    }

    const normalizedPositive = normalizeVector(positiveProfile);
    const normalizedNegative = normalizeVector(negativeProfile);
    const scores = new Map();
    for (const product of products) {
        const vector = vectors.get(idKey(product.id)) || new Map();
        const positiveSimilarity = cosineSimilarity(vector, normalizedPositive);
        const negativeSimilarity = cosineSimilarity(vector, normalizedNegative);
        // Positive preferences increase similarity; negative feedback subtracts 75% of its similarity.
        scores.set(
            idKey(product.id),
            clamp(positiveSimilarity - 0.75 * negativeSimilarity, 0, 1) * 100
        );
    }
    return scores;
}

function vectorMagnitude(interactions) {
    // Euclidean norm normalizes the customer's interaction-strength vector.
    let total = 0;
    for (const interaction of interactions.values()) {
        const strength = interactionStrength(interaction);
        total += strength * strength;
    }
    return Math.sqrt(total);
}

function calculateCollaborativeScores(products, userInteractions, customerId) {
    const customerKey = idKey(customerId);
    const customerInteractions = userInteractions.get(customerKey);
    const scores = new Map();
    if (!customerInteractions) return scores;

    const customerMagnitude = vectorMagnitude(customerInteractions);
    if (!customerMagnitude) return scores;

    const candidateTotals = new Map();
    for (const [otherCustomerId, otherInteractions] of userInteractions) {
        if (otherCustomerId === customerKey) continue;
        let dotProduct = 0;
        let commonCount = 0;
        for (const [productId, interaction] of customerInteractions) {
            const otherInteraction = otherInteractions.get(productId);
            if (!otherInteraction) continue;
            dotProduct += interactionStrength(interaction) *
                interactionStrength(otherInteraction);
            commonCount += 1;
        }
        if (!commonCount) continue;

        const otherMagnitude = vectorMagnitude(otherInteractions);
        if (!otherMagnitude) continue;
        // Cosine similarity is reduced for customers with little overlapping history.
        const similarity = clamp(
            dotProduct / (customerMagnitude * otherMagnitude),
            0,
            1
        ) * (commonCount / (commonCount + 2));
        if (similarity <= 0) continue;

        for (const [productId, interaction] of otherInteractions) {
            if (customerInteractions.has(productId)) continue;
            const strength = interactionStrength(interaction);
            if (strength === 0) continue;
            const total = candidateTotals.get(productId) || { weighted: 0, weight: 0 };
            total.weighted += similarity * strength;
            total.weight += similarity;
            candidateTotals.set(productId, total);
        }
    }

    const availableIds = new Set(products.map((product) => idKey(product.id)));
    for (const [productId, total] of candidateTotals) {
        if (!availableIds.has(productId) || total.weight <= 0) continue;
        // Average each candidate's interaction strength, weighted by similar customers.
        const meanPreference = total.weighted / total.weight;
        scores.set(productId, clamp(meanPreference, 0, 1) * 100);
    }
    return scores;
}

function normalizeMapByMaximum(rows, key, value) {
    const values = new Map(rows.map((row) => [idKey(row[key]), numericValue(row[value])]));
    const maximum = [...values.values()].reduce(
        (currentMaximum, number) => Math.max(currentMaximum, number),
        0
    );
    const normalized = new Map();
    for (const [id, number] of values) {
        normalized.set(id, normalizeLogCount(number, maximum));
    }
    return normalized;
}

function aggregatePurchases(interactions) {
    const products = new Map();
    for (const row of interactions || []) {
        const productId = idKey(row.product_id);
        if (!productId) continue;
        const aggregate = products.get(productId) || {
            product_id: row.product_id,
            order_count: 0,
            customer_count: 0,
            quantity_total: 0,
            recent_order_count: 0
        };
        aggregate.order_count += numericValue(row.purchase_count);
        aggregate.customer_count += numericValue(row.purchase_count) > 0 ? 1 : 0;
        aggregate.quantity_total += numericValue(row.quantity_total);
        aggregate.recent_order_count += numericValue(row.recent_order_count);
        products.set(productId, aggregate);
    }
    return [...products.values()];
}

function aggregateSearches(interactions) {
    const products = new Map();
    for (const row of interactions || []) {
        const productId = idKey(row.product_id);
        if (!productId) continue;
        const aggregate = products.get(productId) || {
            product_id: row.product_id,
            event_count: 0,
            customer_count: 0
        };
        aggregate.event_count += numericValue(row.search_count);
        aggregate.customer_count += 1;
        products.set(productId, aggregate);
    }
    return [...products.values()];
}

function aggregateRatings(interactions) {
    const products = new Map();
    let totalCount = 0;
    let totalRating = 0;
    for (const row of interactions || []) {
        const productId = idKey(row.product_id);
        const count = numericValue(row.rating_count);
        const average = numericValue(row.average_rating);
        if (!productId || count <= 0) continue;
        const aggregate = products.get(productId) || {
            product_id: row.product_id,
            rating_count: 0,
            weighted_rating: 0
        };
        aggregate.rating_count += count;
        aggregate.weighted_rating += count * average;
        totalCount += count;
        totalRating += count * average;
        products.set(productId, aggregate);
    }

    return {
        products: [...products.values()].map((row) => ({
            product_id: row.product_id,
            rating_count: row.rating_count,
            // Weight each customer's average rating by their number of ratings.
            average_rating: row.weighted_rating / row.rating_count
        })),
        ratingCount: totalCount,
        averageRating: totalCount > 0 ? totalRating / totalCount : null
    };
}

function calculatePopularityScores(products, signals) {
    const purchaseRows = signals.purchasePopularity ||
        aggregatePurchases(signals.purchaseInteractions);
    const searchRows = signals.searchPopularity ||
        aggregateSearches(signals.searchInteractions);
    const aggregatedRatings = aggregateRatings(signals.ratingInteractions);
    const ratingRows = signals.ratingPopularity || aggregatedRatings.products;

    const orderScores = normalizeMapByMaximum(
        purchaseRows,
        "product_id",
        "order_count"
    );
    const buyerScores = normalizeMapByMaximum(
        purchaseRows,
        "product_id",
        "customer_count"
    );
    const recentOrderScores = normalizeMapByMaximum(
        purchaseRows,
        "product_id",
        "recent_order_count"
    );
    const searchEventScores = normalizeMapByMaximum(
        searchRows,
        "product_id",
        "event_count"
    );
    const searchCustomerScores = normalizeMapByMaximum(
        searchRows,
        "product_id",
        "customer_count"
    );

    const maxQuantityByUnit = new Map();
    const purchaseByProduct = new Map(
        purchaseRows.map((row) => [idKey(row.product_id), row])
    );
    for (const product of products) {
        const quantity = numericValue(purchaseByProduct.get(idKey(product.id))?.quantity_total);
        const unit = String(product.unit || "").trim().toLowerCase();
        if (unit) {
            maxQuantityByUnit.set(
                unit,
                Math.max(maxQuantityByUnit.get(unit) || 0, quantity)
            );
        }
    }

    const quantityScores = new Map();
    for (const product of products) {
        const row = purchaseByProduct.get(idKey(product.id));
        const unit = String(product.unit || "").trim().toLowerCase();
        quantityScores.set(
            idKey(product.id),
            normalizeLogCount(
                numericValue(row?.quantity_total),
                maxQuantityByUnit.get(unit) || 0
            )
        );
    }

    const ratingByProduct = new Map(
        ratingRows.map((row) => [idKey(row.product_id), row])
    );
    const globalRatingCount = signals.globalRatingCount === undefined
        ? aggregatedRatings.ratingCount
        : numericValue(signals.globalRatingCount);
    const globalAverageRating = clamp(
        numericValue(signals.globalAverageRating ?? aggregatedRatings.averageRating) || 3,
        1,
        5
    );
    const ratingScores = new Map();
    if (globalRatingCount > 0) {
        const priorWeight = 5;
        for (const product of products) {
            const rating = ratingByProduct.get(idKey(product.id));
            const count = numericValue(rating?.rating_count);
            const average = count > 0
                ? numericValue(rating.average_rating)
                : globalAverageRating;
            // Blend product and global means so sparse ratings do not dominate.
            const bayesianAverage = (
                count * average + priorWeight * globalAverageRating
            ) / (count + priorWeight);
            ratingScores.set(
                idKey(product.id),
                // Convert the 1-5 Bayesian rating to the shared 0-100 score scale.
                ((bayesianAverage - 1) / 4) * 100
            );
        }
    }

    const hasPurchaseData = purchaseRows.some((row) =>
        numericValue(row.order_count) > 0
    );
    const hasSearchData = searchRows.some((row) =>
        numericValue(row.event_count) > 0
    );
    const activePopularityWeights = [
        hasPurchaseData ? popularityWeights.purchases : 0,
        hasSearchData ? popularityWeights.searches : 0,
        globalRatingCount > 0 ? popularityWeights.ratings : 0
    ].reduce((sum, weight) => sum + weight, 0);

    const scores = new Map();
    const breakdown = new Map();
    for (const product of products) {
        const productId = idKey(product.id);
        const orderScore = orderScores.get(productId) || 0;
        const buyerScore = buyerScores.get(productId) || 0;
        const recentOrderScore = recentOrderScores.get(productId) || 0;
        const quantityScore = quantityScores.get(productId) || 0;
        // Purchases combine volume, reach, recency, and same-unit quantity.
        const purchaseScore = (
            0.40 * orderScore +
            0.25 * buyerScore +
            0.20 * recentOrderScore +
            0.15 * quantityScore
        );
        // Searches are weighted by event volume and the number of distinct customers.
        const searchScore = (
            0.70 * (searchEventScores.get(productId) || 0) +
            0.30 * (searchCustomerScores.get(productId) || 0)
        );
        const ratingScore = ratingScores.get(productId) || 0;
        // Normalize the weighted popularity score when one or more signal types are absent.
        const popularityScore = activePopularityWeights > 0
            ? (
                popularityWeights.purchases * purchaseScore +
                popularityWeights.searches * searchScore +
                popularityWeights.ratings * ratingScore
            ) / activePopularityWeights
            : 0;

        scores.set(productId, popularityScore);
        breakdown.set(productId, {
            purchasePopularityScore: purchaseScore,
            searchPopularityScore: searchScore,
            ratingQualityScore: ratingScores.has(productId) ? ratingScore : null,
            averageRating: numericValue(ratingByProduct.get(productId)?.average_rating) || null,
            ratingCount: numericValue(ratingByProduct.get(productId)?.rating_count)
        });
    }
    return { scores, breakdown };
}

function maxScore(scores) {
    let maximum = 0;
    for (const score of scores.values()) {
        maximum = Math.max(maximum, score);
    }
    return maximum;
}

function roundScore(value) {
    return Math.round(value * 100) / 100;
}

export function rankRecommendations(products, signals = {}) {
    const uniqueProducts = new Map();
    for (const product of products) {
        if (!uniqueProducts.has(idKey(product.id))) {
            uniqueProducts.set(idKey(product.id), product);
        }
    }
    const productList = [...uniqueProducts.values()];
    const candidates = productList.filter(isAvailableProduct);
    if (candidates.length === 0) return [];

    const vectors = buildProductVectors(productList);
    const userInteractions = buildUserInteractions(signals);
    const customerInteractions = userInteractions.get(idKey(signals.customerId)) || new Map();
    const contentScores = calculateContentScores(
        candidates,
        vectors,
        customerInteractions,
        signals.categorySearchInteractions,
        signals.customerId
    );
    const collaborativeScores = calculateCollaborativeScores(
        candidates,
        userInteractions,
        signals.customerId
    );
    const { scores: popularityScores, breakdown } = calculatePopularityScores(
        candidates,
        signals
    );

    const activeWeights = {
        content: maxScore(contentScores) > 0 ? hybridWeights.content : 0,
        collaborative: maxScore(collaborativeScores) > 0
            ? hybridWeights.collaborative
            : 0,
        popularity: maxScore(popularityScores) > 0 ? hybridWeights.popularity : 0
    };
    const activeWeightTotal = Object.values(activeWeights)
        .reduce((sum, weight) => sum + weight, 0);

    return candidates
        .map((product) => {
            const productId = idKey(product.id);
            const contentBasedScore = contentScores.get(productId) || 0;
            const collaborativeScore = collaborativeScores.get(productId) || 0;
            const popularityScore = popularityScores.get(productId) || 0;
            // Renormalize the hybrid weights to include only signals with available scores.
            const recommendationScore = activeWeightTotal > 0
                ? (
                    activeWeights.content * contentBasedScore +
                    activeWeights.collaborative * collaborativeScore +
                    activeWeights.popularity * popularityScore
                ) / activeWeightTotal
                : 0;
            const popularityBreakdown = breakdown.get(productId);

            return {
                ...product,
                contentBasedScore: roundScore(contentBasedScore),
                collaborativeScore: roundScore(collaborativeScore),
                popularityScore: roundScore(popularityScore),
                purchasePopularityScore: roundScore(
                    popularityBreakdown.purchasePopularityScore
                ),
                searchPopularityScore: roundScore(
                    popularityBreakdown.searchPopularityScore
                ),
                ratingQualityScore: popularityBreakdown.ratingQualityScore === null
                    ? null
                    : roundScore(popularityBreakdown.ratingQualityScore),
                average_rating: popularityBreakdown.averageRating,
                rating_count: popularityBreakdown.ratingCount,
                customerPreferenceScore: roundScore(
                    (contentBasedScore + collaborativeScore) / 2
                ),
                purchaseHistoryScore: roundScore(
                    popularityBreakdown.purchasePopularityScore
                ),
                recommendationScore: roundScore(recommendationScore)
            };
        })
        .filter((product) => product.recommendationScore > 0)
        .sort((left, right) =>
            right.recommendationScore - left.recommendationScore ||
            right.popularityScore - left.popularityScore ||
            Number(right.id) - Number(left.id)
        );
}

export function diversifyRecommendations(recommendations, limit = 8, maxPerCategory = 2) {
    const selected = [];
    const selectedIds = new Set();
    const categoryCounts = new Map();
    const addProduct = (product, enforceCategoryLimit) => {
        const productId = idKey(product.id);
        if (selectedIds.has(productId)) return;
        const category = String(product.category || "").trim().toLowerCase();
        const categoryCount = categoryCounts.get(category) || 0;
        if (enforceCategoryLimit && category && categoryCount >= maxPerCategory) return;
        selected.push(product);
        selectedIds.add(productId);
        if (category) categoryCounts.set(category, categoryCount + 1);
    };

    for (const product of recommendations) {
        if (selected.length >= limit) break;
        addProduct(product, true);
    }
    return selected;
}
