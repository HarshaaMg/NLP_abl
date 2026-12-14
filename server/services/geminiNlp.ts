import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  EntityType,
  GujaratiDialect,
  LexicalMappingItem,
  NamedEntity,
  TopicLabel,
  TopicScore,
} from '../../src/types/nlp.ts';
import type { LocalDialectPrediction } from '../nlp/dialectEngine.ts';

const VALID_DIALECTS: GujaratiDialect[] = [
  'Kathiyawadi',
  'Surti',
  'Central',
  'North Gujarati',
];

const VALID_TOPICS: TopicLabel[] = [
  'Politics',
  'Sports',
  'Cinema',
  'Education',
  'Health',
  'Technology',
  'Agriculture',
  'Business',
];

const VALID_ENTITIES: EntityType[] = ['PERSON', 'LOCATION', 'ORGANIZATION'];

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      'Gemini API key is not configured. Please verify your API key in Settings > Secrets.',
      500
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedClient: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!cachedClient) {
    cachedClient = createGeminiClient();
  }
  return cachedClient;
}

export class GeminiServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
  }
}

function mapApiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return new GeminiServiceError(
      'Invalid or unauthorized Gemini API key. Please check your key in Settings > Secrets.',
      403
    );
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return new GeminiServiceError(
      'API rate limit reached. Please wait a moment and try again.',
      429
    );
  }
  return new GeminiServiceError(`NLP inference error: ${msg}`, 502);
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED');
      if (!isRetryable || attempt === maxRetries) {
        throw mapApiError(err);
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  throw mapApiError(lastError);
}

export interface MultiTaskGeminiOutput {
  dialect: GujaratiDialect;
  dialectConfidence: number;
  dialectNote: string;
  detectedMarkers: string[];
  topicLabel: TopicLabel;
  topicConfidence: number;
  topicScores: TopicScore[];
  offensiveProbability: number;
  toxicityReason: string;
  entities: NamedEntity[];
  englishSummary: string;
}

export async function runMultiTaskGujaratiAnalysis(
  normalizedText: string,
  localDialect: LocalDialectPrediction
): Promise<MultiTaskGeminiOutput> {
  const ai = getClient();

  const prompt = `Analyze the following Gujarati text across four computational linguistics tasks:
1. Gujarati Dialect Classification among exactly four regional varieties:
   - "Kathiyawadi" (Saurashtra: Rajkot, Bhavnagar, Junagadh; markers like હાલો, અટાણે, હાવ, હંધુંય, ઓલ્યો, ભાળ્યું, પોગી ગયા, હાચું, ભારી, મોજ, ડાયરો, બાપુ)
   - "Surti" (South Gujarat: Surat, Navsari, Valsad; markers like હું instead of શું, બઉ, નઈ, ભઈલા, લ્યા, જબરું, ટેસડો, પોંક, લોચો, ઘારી, આવજે હોં, મસ્ત)
   - "Central" (Standard Gujarati & Charotari: Ahmedabad, Vadodara, Anand, Nadiad; markers like ચાલો, અત્યારે, ખૂબ જ, શું, સાચું, નથી, ક્યાં, હેંડો, હારું, ચોં)
   - "North Gujarati" (Mehsani / Patani: Mehsana, Patan, Palanpur; markers like ચ્યમ/ચેમ, ચ્યોં, ત્યોં, આયા, જ્યા તા, નથ, સે instead of છે, રોમ રોમ, ભઈબંધ, કઉં)

   Local Hybrid Lexicon + TF-IDF Hint:
   - Pass used: ${localDialect.passUsed}
   - Local top dialect: ${localDialect.dialect} (${(localDialect.confidence * 100).toFixed(1)}%)
   - Matched lexicon markers: ${localDialect.matchedMarkers.length > 0 ? localDialect.matchedMarkers.join(', ') : 'None (relying on morphology & context)'}
   Respect strong exact regional markers if present, and refine with full morphological/contextual understanding.

2. Zero-Shot Topic Classification into the exact 8 categories:
   Politics, Sports, Cinema, Education, Health, Technology, Agriculture, Business.
   Return the top topic and top 3 topic probability scores (summing <= 1.0).

3. Offensive Content / Toxicity Detection:
   Compute offensiveProbability in [0.0, 1.0]. Standard neutral, friendly, critical-review, or affectionate colloquial speech (including warm regional banter like ગાંડા or લ્યા when friendly) should score well below 0.65. Abuse, slurs, hate speech, harassment, or explicit insults should score > 0.65. Provide a concise 1-sentence reason.

4. Named Entity Recognition (NER):
   Extract named entities strictly using types PERSON, LOCATION, or ORGANIZATION with confidence score > 0.60. Preserve the exact Gujarati surface form as it appears in the text.

5. Provide a concise, natural 1-sentence English translation/summary of the input text.

Input Gujarati Text:
"${normalizedText}"`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an expert Gujarati computational linguist specializing in Saurashtra (Kathiyawadi), South Gujarat (Surti), Central/Charotari, and North Gujarat (Mehsani/Patani) dialectology and multi-task Indic NLP. Return strictly valid JSON conforming to the schema.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            dialect: {
              type: Type.STRING,
              description: 'One of: Kathiyawadi, Surti, Central, North Gujarati',
            },
            dialectConfidence: {
              type: Type.NUMBER,
              description: 'Confidence score between 0 and 1',
            },
            dialectNote: {
              type: Type.STRING,
              description: 'Short linguistic explanation of dialect cues observed in the sentence',
            },
            detectedMarkers: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Gujarati words or phrases indicating this dialect',
            },
            topicLabel: {
              type: Type.STRING,
              description:
                'Top topic from Politics, Sports, Cinema, Education, Health, Technology, Agriculture, Business',
            },
            topicConfidence: {
              type: Type.NUMBER,
              description: 'Confidence between 0 and 1 for the top topic',
            },
            topicScores: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  score: { type: Type.NUMBER },
                },
                required: ['label', 'score'],
              },
              description: 'Top 3 candidate topics with scores',
            },
            offensiveProbability: {
              type: Type.NUMBER,
              description: 'Offensive/toxicity probability from 0.0 (completely safe) to 1.0 (clearly offensive)',
            },
            toxicityReason: {
              type: Type.STRING,
              description: 'One-sentence explanation of the content safety assessment',
            },
            entities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  entity: { type: Type.STRING, description: 'PERSON, LOCATION, or ORGANIZATION' },
                  score: { type: Type.NUMBER },
                },
                required: ['word', 'entity', 'score'],
              },
            },
            englishSummary: {
              type: Type.STRING,
              description: 'Accurate concise English translation of the Gujarati sentence',
            },
          },
          required: [
            'dialect',
            'dialectConfidence',
            'dialectNote',
            'detectedMarkers',
            'topicLabel',
            'topicConfidence',
            'topicScores',
            'offensiveProbability',
            'toxicityReason',
            'entities',
            'englishSummary',
          ],
        },
      },
    });

    const raw = (response.text ?? '{}').trim();
    const parsed = JSON.parse(raw);

    const safeDialect: GujaratiDialect = VALID_DIALECTS.includes(parsed.dialect)
      ? parsed.dialect
      : localDialect.dialect;

    const safeTopic: TopicLabel = VALID_TOPICS.includes(parsed.topicLabel)
      ? parsed.topicLabel
      : 'Business';

    const topicScores: TopicScore[] = Array.isArray(parsed.topicScores)
      ? parsed.topicScores
          .filter((item: { label?: string; score?: number }) =>
            VALID_TOPICS.includes(item.label as TopicLabel)
          )
          .slice(0, 4)
          .map((item: { label: TopicLabel; score: number }) => ({
            label: item.label,
            score: Math.min(1, Math.max(0, Number(item.score) || 0)),
          }))
      : [{ label: safeTopic, score: Math.min(1, Math.max(0, Number(parsed.topicConfidence) || 0.85)) }];

    if (!topicScores.some((t) => t.label === safeTopic)) {
      topicScores.unshift({
        label: safeTopic,
        score: Math.min(1, Math.max(0, Number(parsed.topicConfidence) || 0.85)),
      });
    }

    const entities: NamedEntity[] = Array.isArray(parsed.entities)
      ? parsed.entities
          .filter(
            (e: { word?: string; entity?: string; score?: number }) =>
              e.word &&
              VALID_ENTITIES.includes(e.entity as EntityType) &&
              Number(e.score) > 0.6
          )
          .map((e: { word: string; entity: EntityType; score: number }) => ({
            word: e.word.trim(),
            entity: e.entity,
            score: Number(Math.min(0.99, Math.max(0.61, Number(e.score))).toFixed(2)),
          }))
      : [];

    return {
      dialect: safeDialect,
      dialectConfidence: Math.min(0.99, Math.max(0.5, Number(parsed.dialectConfidence) || 0.85)),
      dialectNote: String(parsed.dialectNote || 'Classified using lexical and morphological cues.'),
      detectedMarkers: Array.isArray(parsed.detectedMarkers)
        ? parsed.detectedMarkers.map(String).filter(Boolean).slice(0, 8)
        : [],
      topicLabel: safeTopic,
      topicConfidence: Math.min(0.99, Math.max(0.4, Number(parsed.topicConfidence) || 0.85)),
      topicScores,
      offensiveProbability: Math.min(1, Math.max(0, Number(parsed.offensiveProbability) || 0)),
      toxicityReason: String(parsed.toxicityReason || 'Neutral Gujarati expression with no offensive markers.'),
      entities,
      englishSummary: String(parsed.englishSummary || ''),
    };
  });
}

export async function runGujaratiDialectTranslation(params: {
  normalizedText: string;
  sourceDialect: GujaratiDialect;
  targetDialect: GujaratiDialect;
  lexiconDraft: string;
  lexiconMappings: LexicalMappingItem[];
}): Promise<{
  translatedText: string;
  englishMeaning: string;
  contextualMappings: LexicalMappingItem[];
}> {
  const ai = getClient();

  const lexiconSummary =
    params.lexiconMappings.length > 0
      ? params.lexiconMappings
          .map((m) => `"${m.sourceWord}" -> "${m.targetWord}" (${m.englishGloss})`)
          .join('; ')
      : 'None matched directly in base lexicon';

  const prompt = `Translate the following Gujarati sentence from ${params.sourceDialect} Gujarati to natural, authentic ${params.targetDialect} Gujarati.

Dialect guidelines:
- Kathiyawadi (Saurashtra): uses words/forms like હાલો, અટાણે, હાવ, હંધુંય, ઓલ્યો, ભાળ્યું, પોગી ગયા, હાચું, ભારી, મોજ, વાલા, જાવું, આવું.
- Surti (South Gujarat): uses words/forms like હું (for શું), બઉ, નઈ, ભઈલા, લ્યા, જબરું, ટેસડો, મસ્ત, હમણાં, ચલ, આવજે હોં.
- Central (Standard / Charotari): uses standard Gujarati forms like ચાલો, અત્યારે, ખૂબ જ, શું, સાચું, પહોંચી ગયા, જોયું, નથી, ક્યાં, જબરદસ્ત, સરસ.
- North Gujarati (Mehsani / Patani): uses forms like ચ્યમ/ચેમ, ચ્યોં, ત્યોં, આયા, જ્યા તા, નથ, સે (for છે), તા (for હતા), બઉ હારું, રોમ રોમ, ભઈબંધ.

Rules:
- Preserve exact meaning, tone, and named entities (people, cities, organizations).
- Output MUST be written strictly in Gujarati Unicode script.
- Incorporate the verified lexical substitutions where natural: ${lexiconSummary}
- List each regional lexical or morphological adaptation you made in contextualMappings.

Source (${params.sourceDialect}):
"${params.normalizedText}"

Lexicon Rule Draft:
"${params.lexiconDraft}"`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a native Gujarati dialectologist fluent in Kathiyawadi, Surti, Central/Standard Gujarati, and North Gujarati (Mehsani). Produce natural, authentic Gujarati script translations between regional dialects.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            translatedText: {
              type: Type.STRING,
              description: 'The full sentence rendered naturally in the target Gujarati dialect (Gujarati Unicode script)',
            },
            englishMeaning: {
              type: Type.STRING,
              description: 'Concise English translation of the sentence',
            },
            contextualMappings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sourceWord: { type: Type.STRING },
                  targetWord: { type: Type.STRING },
                  englishGloss: { type: Type.STRING },
                },
                required: ['sourceWord', 'targetWord', 'englishGloss'],
              },
              description: 'Word or phrase adaptations between source and target Gujarati dialects',
            },
          },
          required: ['translatedText', 'englishMeaning', 'contextualMappings'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const contextualMappings: LexicalMappingItem[] = Array.isArray(parsed.contextualMappings)
      ? parsed.contextualMappings
          .filter(
            (m: { sourceWord?: string; targetWord?: string }) =>
              m.sourceWord && m.targetWord && m.sourceWord.trim() !== m.targetWord.trim()
          )
          .map((m: { sourceWord: string; targetWord: string; englishGloss?: string }) => ({
            sourceWord: m.sourceWord.trim(),
            targetWord: m.targetWord.trim(),
            englishGloss: (m.englishGloss || 'Dialect equivalent').trim(),
            sourceType: 'Contextual Adaptation' as const,
          }))
      : [];

    return {
      translatedText: String(parsed.translatedText || params.lexiconDraft).trim(),
      englishMeaning: String(parsed.englishMeaning || '').trim(),
      contextualMappings,
    };
  });
}

export async function transcribeGujaratiAudio(
  audioBase64: string,
  mimeType: string
): Promise<string> {
  const ai = getClient();

  const normalizedMime = mimeType && mimeType.startsWith('audio/') ? mimeType : 'audio/wav';

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: normalizedMime,
              data: audioBase64,
            },
          },
          {
            text: 'Transcribe this spoken Gujarati audio verbatim into Gujarati Unicode script, preserving regional dialect words (Kathiyawadi, Surti, Central, or North Gujarati) exactly as spoken. Return only the Gujarati transcript with no commentary.',
          },
        ],
      },
    });

    const transcript = (response.text ?? '').trim();
    if (!transcript) {
      throw new GeminiServiceError('No speech was detected in the provided audio.', 422);
    }
    return transcript;
  });
}
