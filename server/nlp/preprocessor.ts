import type { PreprocessingReport } from '../../src/types/nlp.ts';

const HTTP_URL_REGEX = /https?:\/\/[^\s]+|www\.[^\s]+/gi;
const ZERO_WIDTH_REGEX = /[\u200C\u200D\uFEFF]/g;
const GUJARATI_CHAR_REGEX = /[\u0A80-\u0AFF]/g;

/**
 * Algorithm 1: Gujarati Text Preprocessing and Normalization
 * Removes hyperlinks, strips zero-width Unicode noise (ZWNJ U+200C, ZWJ U+200D, BOM U+FEFF),
 * collapses consecutive whitespace, and computes script statistics.
 */
export function normalizeGujaratiText(rawText: string): PreprocessingReport {
  if (typeof rawText !== 'string') {
    return {
      originalText: '',
      normalizedText: '',
      urlsRemoved: 0,
      zeroWidthCharsRemoved: 0,
      tokenCount: 0,
      gujaratiCharRatio: 0,
    };
  }

  const urlMatches = rawText.match(HTTP_URL_REGEX);
  const urlsRemoved = urlMatches ? urlMatches.length : 0;
  let text = rawText.replace(HTTP_URL_REGEX, ' ');

  const zwMatches = text.match(ZERO_WIDTH_REGEX);
  const zeroWidthCharsRemoved = zwMatches ? zwMatches.length : 0;
  text = text.replace(ZERO_WIDTH_REGEX, '');

  const normalizedText = text.replace(/\s+/g, ' ').trim();
  const tokens = normalizedText ? normalizedText.split(' ') : [];

  const nonSpaceChars = normalizedText.replace(/\s/g, '');
  const gujaratiChars = nonSpaceChars.match(GUJARATI_CHAR_REGEX);
  const gujaratiCharRatio =
    nonSpaceChars.length > 0
      ? Number(((gujaratiChars ? gujaratiChars.length : 0) / nonSpaceChars.length).toFixed(2))
      : 0;

  return {
    originalText: rawText,
    normalizedText,
    urlsRemoved,
    zeroWidthCharsRemoved,
    tokenCount: tokens.length,
    gujaratiCharRatio,
  };
}

export function preprocessBatch(textList: string[]): PreprocessingReport[] {
  return textList.map((item) => normalizeGujaratiText(item));
}
