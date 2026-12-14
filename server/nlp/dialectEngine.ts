import type {
  DialectProbability,
  GujaratiDialect,
  LexicalMappingItem,
} from '../../src/types/nlp.ts';
import {
  GUJARATI_DIALECT_LEXICONS,
  GUJARATI_DIALECT_PHRASES,
  PARALLEL_DIALECT_LEXICON,
} from '../data/gujaratiLexicon.ts';

const ALL_DIALECTS: GujaratiDialect[] = [
  'Kathiyawadi',
  'Surti',
  'Central',
  'North Gujarati',
];

const PUNCTUATION_EDGE_REGEX = /^[.,!?;:"'()\[\]{}।\-–—]+|[.,!?;:"'()\[\]{}।\-–—]+$/g;

/**
 * Extracts character n-grams with word boundaries (equivalent to sklearn's
 * TfidfVectorizer(ngram_range=(3, 6), analyzer='char_wb')).
 */
function extractCharWbNgrams(text: string, minN = 3, maxN = 6): string[] {
  const tokens = text
    .split(/\s+/)
    .map((t) => t.replace(PUNCTUATION_EDGE_REGEX, ''))
    .filter(Boolean);

  const ngrams: string[] = [];
  for (const token of tokens) {
    const padded = ` ${token} `;
    for (let n = minN; n <= maxN; n++) {
      if (padded.length < n) continue;
      for (let i = 0; i <= padded.length - n; i++) {
        ngrams.push(padded.slice(i, i + n));
      }
    }
  }
  return ngrams;
}

interface TrainedTfIdfClassifier {
  idf: Map<string, number>;
  classCentroids: Record<GujaratiDialect, Map<string, number>>;
  centroidNorms: Record<GujaratiDialect, number>;
}

/**
 * Builds the TF-IDF character n-gram (3-6) model once at startup from the curated
 * Gujarati regional dialect vocabulary sets (Algorithm 2 Training Phase).
 */
function trainDialectTfIdfModel(): TrainedTfIdfClassifier {
  const docs: Array<{ dialect: GujaratiDialect; ngrams: string[] }> = [];

  for (const dialect of ALL_DIALECTS) {
    const words = GUJARATI_DIALECT_LEXICONS[dialect];
    const phrases = GUJARATI_DIALECT_PHRASES[dialect];
    for (const entry of [...words, ...phrases]) {
      const ngrams = extractCharWbNgrams(entry, 3, 6);
      if (ngrams.length > 0) {
        docs.push({ dialect, ngrams });
      }
    }
  }

  const totalDocs = docs.length;
  const df = new Map<string, number>();

  for (const doc of docs) {
    const unique = new Set(doc.ngrams);
    for (const gram of unique) {
      df.set(gram, (df.get(gram) ?? 0) + 1);
    }
  }

  const idf = new Map<string, number>();
  for (const [gram, count] of df.entries()) {
    idf.set(gram, Math.log((1 + totalDocs) / (1 + count)) + 1);
  }

  // Class-balanced TF-IDF centroids
  const classSums: Record<GujaratiDialect, Map<string, number>> = {
    Kathiyawadi: new Map(),
    Surti: new Map(),
    Central: new Map(),
    'North Gujarati': new Map(),
  };
  const classDocCounts: Record<GujaratiDialect, number> = {
    Kathiyawadi: 0,
    Surti: 0,
    Central: 0,
    'North Gujarati': 0,
  };

  for (const doc of docs) {
    classDocCounts[doc.dialect] += 1;
    const tf = new Map<string, number>();
    for (const gram of doc.ngrams) {
      tf.set(gram, (tf.get(gram) ?? 0) + 1);
    }
    const sumMap = classSums[doc.dialect];
    for (const [gram, freq] of tf.entries()) {
      const weight = (freq / doc.ngrams.length) * (idf.get(gram) ?? 1);
      sumMap.set(gram, (sumMap.get(gram) ?? 0) + weight);
    }
  }

  const classCentroids: Record<GujaratiDialect, Map<string, number>> = {
    Kathiyawadi: new Map(),
    Surti: new Map(),
    Central: new Map(),
    'North Gujarati': new Map(),
  };
  const centroidNorms: Record<GujaratiDialect, number> = {
    Kathiyawadi: 1,
    Surti: 1,
    Central: 1,
    'North Gujarati': 1,
  };

  for (const dialect of ALL_DIALECTS) {
    const count = Math.max(1, classDocCounts[dialect]);
    let normSq = 0;
    for (const [gram, totalWeight] of classSums[dialect].entries()) {
      const avgWeight = totalWeight / count;
      classCentroids[dialect].set(gram, avgWeight);
      normSq += avgWeight * avgWeight;
    }
    centroidNorms[dialect] = Math.sqrt(normSq) || 1;
  }

  return { idf, classCentroids, centroidNorms };
}

const trainedModel = trainDialectTfIdfModel();

export interface LocalDialectPrediction {
  dialect: GujaratiDialect;
  confidence: number;
  passUsed: 'lexicon' | 'tfidf';
  matchedMarkers: string[];
  lexiconScores: Record<GujaratiDialect, number>;
  probabilities: DialectProbability[];
}

/**
 * Algorithm 2: Hybrid Two-Pass Dialect Classification
 * Pass 1: Exact regional lexicon & phrase lookup (+2 per exact word, +3 per phrase).
 * Pass 2: TF-IDF character n-gram (3-6) statistical fallback for unseen vocabulary.
 */
export function predictDialectLocal(normalizedText: string): LocalDialectPrediction {
  const lexiconScores: Record<GujaratiDialect, number> = {
    Kathiyawadi: 0,
    Surti: 0,
    Central: 0,
    'North Gujarati': 0,
  };
  const matchedByDialect: Record<GujaratiDialect, Set<string>> = {
    Kathiyawadi: new Set(),
    Surti: new Set(),
    Central: new Set(),
    'North Gujarati': new Set(),
  };

  // Pass 1A: Multi-word regional phrase matching
  for (const dialect of ALL_DIALECTS) {
    for (const phrase of GUJARATI_DIALECT_PHRASES[dialect]) {
      if (normalizedText.includes(phrase)) {
        lexiconScores[dialect] += 3;
        matchedByDialect[dialect].add(phrase);
      }
    }
  }

  // Pass 1B: Token-level exact lexicon lookup
  const tokens = normalizedText
    .split(/\s+/)
    .map((t) => t.replace(PUNCTUATION_EDGE_REGEX, ''))
    .filter(Boolean);

  const lexiconSets: Record<GujaratiDialect, Set<string>> = {
    Kathiyawadi: new Set(GUJARATI_DIALECT_LEXICONS.Kathiyawadi),
    Surti: new Set(GUJARATI_DIALECT_LEXICONS.Surti),
    Central: new Set(GUJARATI_DIALECT_LEXICONS.Central),
    'North Gujarati': new Set(GUJARATI_DIALECT_LEXICONS['North Gujarati']),
  };

  for (const token of tokens) {
    for (const dialect of ALL_DIALECTS) {
      if (lexiconSets[dialect].has(token)) {
        lexiconScores[dialect] += 2;
        matchedByDialect[dialect].add(token);
      }
    }
  }

  // Pass 2: TF-IDF character n-gram cosine similarity scores
  const inputNgrams = extractCharWbNgrams(normalizedText, 3, 6);
  const inputVec = new Map<string, number>();
  for (const gram of inputNgrams) {
    inputVec.set(gram, (inputVec.get(gram) ?? 0) + 1);
  }
  let inputNormSq = 0;
  for (const [gram, freq] of inputVec.entries()) {
    const idfVal = trainedModel.idf.get(gram) ?? 0;
    const w = (freq / Math.max(1, inputNgrams.length)) * idfVal;
    inputVec.set(gram, w);
    inputNormSq += w * w;
  }
  const inputNorm = Math.sqrt(inputNormSq) || 1;

  const rawTfIdfScores: Record<GujaratiDialect, number> = {
    Kathiyawadi: 0,
    Surti: 0,
    Central: 0,
    'North Gujarati': 0,
  };

  for (const dialect of ALL_DIALECTS) {
    let dot = 0;
    const centroid = trainedModel.classCentroids[dialect];
    for (const [gram, w] of inputVec.entries()) {
      const cw = centroid.get(gram);
      if (cw) dot += w * cw;
    }
    rawTfIdfScores[dialect] = dot / (inputNorm * trainedModel.centroidNorms[dialect]);
  }

  // Combine scores into calibrated softmax probabilities
  const maxLexScore = Math.max(...Object.values(lexiconScores));
  const combinedLogits: Record<GujaratiDialect, number> = {
    Kathiyawadi: 0,
    Surti: 0,
    Central: 0,
    'North Gujarati': 0,
  };

  for (const dialect of ALL_DIALECTS) {
    // Lexicon hits receive strong weight; TF-IDF breaks ties and handles unseen words
    combinedLogits[dialect] = lexiconScores[dialect] * 0.65 + rawTfIdfScores[dialect] * 8.5;
  }

  const maxLogit = Math.max(...Object.values(combinedLogits));
  const expScores = ALL_DIALECTS.map((d) => ({
    dialect: d,
    exp: Math.exp(combinedLogits[d] - maxLogit),
  }));
  const expSum = expScores.reduce((acc, s) => acc + s.exp, 0) || 1;

  const probabilities: DialectProbability[] = expScores
    .map((s) => ({
      dialect: s.dialect,
      probability: Number((s.exp / expSum).toFixed(4)),
    }))
    .sort((a, b) => b.probability - a.probability);

  const top = probabilities[0];
  const passUsed: 'lexicon' | 'tfidf' = maxLexScore > 0 ? 'lexicon' : 'tfidf';

  return {
    dialect: top.dialect,
    confidence: top.probability,
    passUsed,
    matchedMarkers: Array.from(matchedByDialect[top.dialect]),
    lexiconScores,
    probabilities,
  };
}

/**
 * Deterministic lexicon-based word/phrase substitution pass for Inter-Dialect Translation.
 * Returns exact lexical hits found in PARALLEL_DIALECT_LEXICON for transparency alongside
 * full natural Gujarati dialect rendering.
 */
export function findLexicalSubstitutions(
  normalizedText: string,
  sourceDialect: GujaratiDialect,
  targetDialect: GujaratiDialect
): { draftText: string; mappings: LexicalMappingItem[] } {
  if (sourceDialect === targetDialect) {
    return { draftText: normalizedText, mappings: [] };
  }

  let draftText = normalizedText;
  const mappings: LexicalMappingItem[] = [];
  const seen = new Set<string>();

  // Sort longer entries first so multi-word phrases replace cleanly before single words
  const sortedEntries = [...PARALLEL_DIALECT_LEXICON].sort(
    (a, b) => b[sourceDialect].length - a[sourceDialect].length
  );

  for (const entry of sortedEntries) {
    const src = entry[sourceDialect];
    const tgt = entry[targetDialect];
    if (!src || !tgt || src === tgt) continue;

    // Match standalone token or phrase boundaries in Gujarati Unicode text
    const escaped = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|\\s|[.,!?;:"'()।])${escaped}(?=$|\\s|[.,!?;:"'()।])`, 'g');
    if (pattern.test(draftText)) {
      draftText = draftText.replace(pattern, `$1${tgt}`);
      if (!seen.has(src)) {
        seen.add(src);
        mappings.push({
          sourceWord: src,
          targetWord: tgt,
          englishGloss: entry.concept,
          sourceType: 'Lexicon Rule',
        });
      }
    }
  }

  return { draftText, mappings };
}
