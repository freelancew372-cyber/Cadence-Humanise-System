import { FactCheckItem, FactCheckResult } from '../types';

function normalizeForMatch(str: string): string {
  return str
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/,/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether key facts from the source manuscript (numbers, percentages,
 * currencies, years, academic citations, and user-specified frozen terms)
 * survived intact inside the rewritten output.
 */
export function runFactCheck(
  sourceText: string,
  outputText: string,
  freezeTerms = ''
): FactCheckResult {
  if (!sourceText.trim() || !outputText.trim()) {
    return { total: 0, preservedCount: 0, missing: [], allItems: [] };
  }

  const outNorm = normalizeForMatch(outputText);
  const seen = new Set<string>();
  const allItems: FactCheckItem[] = [];

  const addItem = (raw: string, kind: FactCheckItem['kind']) => {
    const val = raw.trim();
    const key = `${kind}:${normalizeForMatch(val)}`;
    if (!val || seen.has(key)) return;
    seen.add(key);

    const needle = normalizeForMatch(val);
    const preserved = outNorm.includes(needle);
    allItems.push({ value: val, kind, preserved });
  };

  // User frozen terms
  freezeTerms
    .split(/[,\n]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .forEach((term) => {
      if (normalizeForMatch(sourceText).includes(normalizeForMatch(term))) {
        addItem(term, 'frozen');
      }
    });

  // Parenthetical author-year citations: (Smith, 2024) or (Smith et al., 2023)
  const parenCitations =
    sourceText.match(/\([A-Z][A-Za-z.\s&'-]{1,40},?\s+(?:19|20)\d{2}[a-z]?(?:,\s*p+\.\s*\d+)?\)/g) || [];
  parenCitations.forEach((c) => addItem(c, 'citation'));

  // Numeric bracket citations: [12] or [1, 4]
  const bracketCitations = sourceText.match(/\[\d+(?:\s*[-,]\s*\d+)*\]/g) || [];
  bracketCitations.forEach((c) => addItem(c, 'citation'));

  // Percentages, currency, decimals & multi-digit numbers
  const numberMatches =
    sourceText.match(/(?:[$€£]\s*\d[\d,]*(?:\.\d+)?(?:\s?(?:million|billion|trillion|k|m|b))?|\b\d[\d,]*(?:\.\d+)?%|\b\d+\.\d+\b)/gi) ||
    [];
  numberMatches.forEach((n) => addItem(n, 'number'));

  // Years (1900–2099) not already captured inside citations
  const yearMatches = sourceText.match(/\b(?:19|20)\d{2}\b/g) || [];
  yearMatches.forEach((y) => {
    const alreadyInCitation = allItems.some(
      (i) => i.kind === 'citation' && i.value.includes(y)
    );
    if (!alreadyInCitation) addItem(y, 'year');
  });

  const missing = allItems.filter((i) => !i.preserved);
  return {
    total: allItems.length,
    preservedCount: allItems.length - missing.length,
    missing,
    allItems,
  };
}
