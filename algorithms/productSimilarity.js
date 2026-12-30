function productWords(...values) {
    return new Set(
        values
            .flatMap((value) => String(value || "").toLowerCase().match(/[a-z0-9]+/g) || [])
            .filter((word) => word.length > 2)
    );
}

function wordSimilarity(first, second) {
    if (!first.size || !second.size) return 0;
    let sharedWords = 0;
    first.forEach((word) => {
        if (second.has(word)) sharedWords += 1;
    });
    // Sørensen–Dice similarity normalizes shared words by both sets' sizes.
    return (2 * sharedWords) / (first.size + second.size);
}

function similarityScore(candidate, current) {
    // Preserve the existing weights across category, brand, unit, and text features.
    let score = 0;
    if (String(candidate.category || "").toLowerCase() === String(current.category || "").toLowerCase()) {
        score += 5;
    }
    if (
        candidate.brand &&
        current.brand &&
        String(candidate.brand).toLowerCase() === String(current.brand).toLowerCase()
    ) {
        score += 2;
    }
    if (
        candidate.unit &&
        current.unit &&
        String(candidate.unit).toLowerCase() === String(current.unit).toLowerCase()
    ) {
        score += 0.5;
    }
    score += 3 * wordSimilarity(
        productWords(candidate.name),
        productWords(current.name)
    );
    score += wordSimilarity(
        productWords(candidate.description),
        productWords(current.description)
    );
    return score;
}

export function rankSimilarProducts(products, currentProduct, limit = 4) {
    return products
        .filter((candidate) => String(candidate.id) !== String(currentProduct.id))
        .map((candidate) => ({
            ...candidate,
            similarity: similarityScore(candidate, currentProduct)
        }))
        .filter((candidate) => candidate.similarity > 0)
        .sort((first, second) =>
            second.similarity - first.similarity ||
            Number(second.id) - Number(first.id)
        )
        .slice(0, limit);
}
