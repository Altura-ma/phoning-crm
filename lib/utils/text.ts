/**
 * Removes accents and converts to lowercase for robust string comparison.
 */
export function normalizeText(text: string): string {
    return text
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
}

/**
 * Tries to extract a company name from a person's name or a combined string.
 * Common patterns: "Jean Dupont (Manus AI)" or "Manus AI - Jean Dupont"
 */
export function extractCompany(name: string): string | null {
    if (!name) return null;

    // Pattern: "Name (Company)"
    const parenMatch = name.match(/\(([^)]+)\)/);
    if (parenMatch) return parenMatch[1].trim();

    // Pattern: "Company - Name" or "Name - Company"
    // Usually company comes first in these lists or contains indicators like SARL, SA, etc.
    if (name.includes(" - ")) {
        const parts = name.split(" - ");
        const companyIndicators = ["SARL", "SA", "EURL", "SAS", "GROUPE", "AGENCE", "SOLUTIONS", "TECH"];

        for (const part of parts) {
            const up = part.toUpperCase();
            if (companyIndicators.some(ind => up.includes(ind))) {
                return part.trim();
            }
        }
        // Fallback: take the first part if it's not a clear person name (heuristics)
        return parts[0].trim();
    }

    return null;
}
