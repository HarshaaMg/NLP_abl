export type GujaratiDialect =
  | 'Kathiyawadi'
  | 'Surti'
  | 'Central'
  | 'North Gujarati';

export type TopicLabel =
  | 'Politics'
  | 'Sports'
  | 'Cinema'
  | 'Education'
  | 'Health'
  | 'Technology'
  | 'Agriculture'
  | 'Business';

export type ToxicityLabel = 'Safe' | 'Offensive';

export type EntityType = 'PERSON' | 'LOCATION' | 'ORGANIZATION';

export interface NamedEntity {
  word: string;
  entity: EntityType;
  score: number;
}

export interface PreprocessingReport {
  originalText: string;
  normalizedText: string;
  urlsRemoved: number;
  zeroWidthCharsRemoved: number;
  tokenCount: number;
  gujaratiCharRatio: number;
}

export interface DialectProbability {
  dialect: GujaratiDialect;
  probability: number;
}

export interface DialectAnalysisResult {
  dialect: GujaratiDialect;
  regionName: string;
  confidence: number;
  method: 'Lexicon Rule Layer' | 'TF-IDF Character N-Gram + Contextual' | 'Hybrid Lexicon + ML';
  matchedMarkers: string[];
  probabilities: DialectProbability[];
  linguisticNote: string;
}

export interface TopicScore {
  label: TopicLabel;
  score: number;
}

export interface TopicAnalysisResult {
  label: TopicLabel;
  confidence: number;
  topScores: TopicScore[];
}

export interface ToxicityAnalysisResult {
  label: ToxicityLabel;
  score: number;
  offensiveProbability: number;
  threshold: number;
  reason: string;
}

export interface AnalyzeResponse {
  id: string;
  timestamp: string;
  preprocessing: PreprocessingReport;
  dialect: DialectAnalysisResult;
  topic: TopicAnalysisResult;
  toxicity: ToxicityAnalysisResult;
  entities: NamedEntity[];
  englishSummary: string;
}

export interface LexicalMappingItem {
  sourceWord: string;
  targetWord: string;
  englishGloss: string;
  sourceType: 'Lexicon Rule' | 'Contextual Adaptation';
}

export interface TranslateResponse {
  sourceText: string;
  normalizedSourceText: string;
  detectedSourceDialect: GujaratiDialect;
  sourceDialectUsed: GujaratiDialect;
  targetDialect: GujaratiDialect;
  translatedText: string;
  englishMeaning: string;
  lexicalMappings: LexicalMappingItem[];
}

export interface TranscribeResponse {
  transcript: string;
  detectedDialectHint?: GujaratiDialect;
  fileName?: string;
}

export interface LexiconEntry {
  id: string;
  concept: string;
  category: 'Greeting' | 'Pronoun & Question' | 'Verb & Action' | 'Adverb & Emphasis' | 'Expression & Culture';
  Kathiyawadi: string;
  Surti: string;
  Central: string;
  'North Gujarati': string;
  notes: string;
}

export interface HistoryRecord {
  id: string;
  timestamp: string;
  text: string;
  dialect: GujaratiDialect;
  topic: TopicLabel;
  toxicity: ToxicityLabel;
  entityCount: number;
  fullResult: AnalyzeResponse;
}
