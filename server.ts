import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AnalyzeResponse,
  GujaratiDialect,
  LexicalMappingItem,
  TranscribeResponse,
  TranslateResponse,
} from './src/types/nlp.ts';
import { DIALECT_META, PARALLEL_DIALECT_LEXICON } from './server/data/gujaratiLexicon.ts';
import { findLexicalSubstitutions, predictDialectLocal } from './server/nlp/dialectEngine.ts';
import { normalizeGujaratiText } from './server/nlp/preprocessor.ts';
import {
  GeminiServiceError,
  runGujaratiDialectTranslation,
  runMultiTaskGujaratiAnalysis,
  transcribeGujaratiAudio,
} from './server/services/geminiNlp.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TOXICITY_THRESHOLD = 0.65;
const VALID_DIALECTS: GujaratiDialect[] = [
  'Kathiyawadi',
  'Surti',
  'Central',
  'North Gujarati',
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20 MB audio upload cap
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // GET /api/lexicon — Curated Gujarati regional dialect dictionary & metadata
  app.get('/api/lexicon', (_req, res) => {
    res.json({
      dialects: DIALECT_META,
      entries: PARALLEL_DIALECT_LEXICON,
    });
  });

  // POST /api/analyze — Unified Gujarati Multi-Task NLP Pipeline
  app.post('/api/analyze', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
      if (!rawText.trim()) {
        res.status(400).json({ error: 'Please enter Gujarati text to analyze.' });
        return;
      }

      // Algorithm 1: Text Preprocessing & Normalization
      const preprocessing = normalizeGujaratiText(rawText);
      if (!preprocessing.normalizedText) {
        res.status(400).json({ error: 'Input became empty after removing URLs and whitespace.' });
        return;
      }

      // Algorithm 2 (Local Pass 1 + Pass 2): Lexicon Rule Layer + TF-IDF Char N-Gram Classifier
      const localDialect = predictDialectLocal(preprocessing.normalizedText);

      // Algorithms 3 & 4 + Contextual Dialect Fusion via Gemini 4 Hydrogen
      const geminiOutput = await runMultiTaskGujaratiAnalysis(
        preprocessing.normalizedText,
        localDialect
      );

      // Fuse Pass 1 high-confidence lexicon markers with contextual analysis
      const hasStrongLexiconHit =
        localDialect.passUsed === 'lexicon' &&
        localDialect.matchedMarkers.length >= 2 &&
        localDialect.confidence >= 0.72;

      const finalDialect: GujaratiDialect = hasStrongLexiconHit
        ? localDialect.dialect
        : geminiOutput.dialect;

      const mergedMarkers = Array.from(
        new Set([...localDialect.matchedMarkers, ...geminiOutput.detectedMarkers])
      ).slice(0, 8);

      const finalDialectConfidence = Number(
        (hasStrongLexiconHit
          ? Math.max(localDialect.confidence, geminiOutput.dialectConfidence)
          : geminiOutput.dialectConfidence
        ).toFixed(2)
      );

      const dialectMethod =
        localDialect.passUsed === 'lexicon' && localDialect.matchedMarkers.length > 0
          ? hasStrongLexiconHit
            ? 'Lexicon Rule Layer'
            : 'Hybrid Lexicon + ML'
          : 'TF-IDF Character N-Gram + Contextual';

      // Align probability distribution so top bar matches final dialect smoothly
      const adjustedProbs = localDialect.probabilities.map((p) => {
        if (p.dialect === finalDialect) {
          return {
            dialect: p.dialect,
            probability: Number(
              Math.max(p.probability, finalDialectConfidence).toFixed(2)
            ),
          };
        }
        return p;
      });
      const probSum = adjustedProbs.reduce((acc, p) => acc + p.probability, 0) || 1;
      const normalizedProbs = adjustedProbs
        .map((p) => ({
          dialect: p.dialect,
          probability: Number((p.probability / probSum).toFixed(2)),
        }))
        .sort((a, b) => b.probability - a.probability);

      // Algorithm 3: Calibrated Toxicity Threshold (0.65)
      const isOffensive = geminiOutput.offensiveProbability > TOXICITY_THRESHOLD;
      const toxicityLabel = isOffensive ? 'Offensive' : 'Safe';
      const toxicityDisplayScore = isOffensive
        ? geminiOutput.offensiveProbability
        : 1 - geminiOutput.offensiveProbability;

      const payload: AnalyzeResponse = {
        id: `anl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        preprocessing,
        dialect: {
          dialect: finalDialect,
          regionName: DIALECT_META[finalDialect].region,
          confidence: finalDialectConfidence,
          method: dialectMethod,
          matchedMarkers: mergedMarkers,
          probabilities: normalizedProbs,
          linguisticNote: geminiOutput.dialectNote,
        },
        topic: {
          label: geminiOutput.topicLabel,
          confidence: Number(geminiOutput.topicConfidence.toFixed(2)),
          topScores: geminiOutput.topicScores,
        },
        toxicity: {
          label: toxicityLabel,
          score: Number(toxicityDisplayScore.toFixed(2)),
          offensiveProbability: Number(geminiOutput.offensiveProbability.toFixed(2)),
          threshold: TOXICITY_THRESHOLD,
          reason: geminiOutput.toxicityReason,
        },
        entities: geminiOutput.entities,
        englishSummary: geminiOutput.englishSummary,
      };

      res.json(payload);
    } catch (err) {
      const status = err instanceof GeminiServiceError ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Unexpected analysis error.';
      res.status(status).json({ error: message });
    }
  });

  // POST /api/translate — Gujarati Inter-Dialect Translation
  app.post('/api/translate', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
      const targetDialect = req.body?.targetDialect as GujaratiDialect;
      const requestedSource = req.body?.sourceDialect as GujaratiDialect | 'Auto' | undefined;

      if (!rawText.trim()) {
        res.status(400).json({ error: 'Please enter Gujarati text to translate.' });
        return;
      }

      if (!VALID_DIALECTS.includes(targetDialect)) {
        res.status(400).json({ error: 'Please choose a valid target Gujarati dialect.' });
        return;
      }

      const preprocessing = normalizeGujaratiText(rawText);
      const localDetection = predictDialectLocal(preprocessing.normalizedText);
      const detectedSourceDialect = localDetection.dialect;

      const sourceDialectUsed: GujaratiDialect =
        requestedSource && requestedSource !== 'Auto' && VALID_DIALECTS.includes(requestedSource)
          ? requestedSource
          : detectedSourceDialect;

      if (sourceDialectUsed === targetDialect) {
        const samePayload: TranslateResponse = {
          sourceText: rawText,
          normalizedSourceText: preprocessing.normalizedText,
          detectedSourceDialect,
          sourceDialectUsed,
          targetDialect,
          translatedText: preprocessing.normalizedText,
          englishMeaning: 'Source and target dialects are identical.',
          lexicalMappings: [],
        };
        res.json(samePayload);
        return;
      }

      // Pass 1: Deterministic bidirectional lexicon replacement
      const { draftText, mappings: lexiconMappings } = findLexicalSubstitutions(
        preprocessing.normalizedText,
        sourceDialectUsed,
        targetDialect
      );

      // Pass 2: Natural Gujarati dialect fluency & contextual mapping
      const geminiTranslation = await runGujaratiDialectTranslation({
        normalizedText: preprocessing.normalizedText,
        sourceDialect: sourceDialectUsed,
        targetDialect,
        lexiconDraft: draftText,
        lexiconMappings,
      });

      // Merge deterministic lexicon rules + contextual adaptations (deduplicating by sourceWord)
      const combinedMappings: LexicalMappingItem[] = [...lexiconMappings];
      const seenSources = new Set(lexiconMappings.map((m) => m.sourceWord));
      for (const item of geminiTranslation.contextualMappings) {
        if (!seenSources.has(item.sourceWord)) {
          seenSources.add(item.sourceWord);
          combinedMappings.push(item);
        }
      }

      const payload: TranslateResponse = {
        sourceText: rawText,
        normalizedSourceText: preprocessing.normalizedText,
        detectedSourceDialect,
        sourceDialectUsed,
        targetDialect,
        translatedText: geminiTranslation.translatedText,
        englishMeaning: geminiTranslation.englishMeaning,
        lexicalMappings: combinedMappings,
      };

      res.json(payload);
    } catch (err) {
      const status = err instanceof GeminiServiceError ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Unexpected translation error.';
      res.status(status).json({ error: message });
    }
  });

  // POST /api/transcribe — Gujarati Speech-to-Text (.wav, .flac, .mp3, .webm, .ogg, .m4a)
  app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
    try {
      if (!req.file || !req.file.buffer?.length) {
        res.status(400).json({ error: 'Please upload or record a valid audio file.' });
        return;
      }

      const base64Audio = req.file.buffer.toString('base64');
      let mimeType = req.file.mimetype || 'audio/wav';
      const ext = path.extname(req.file.originalname || '').toLowerCase();
      if (mimeType === 'application/octet-stream' || !mimeType.startsWith('audio/')) {
        if (ext === '.flac') mimeType = 'audio/flac';
        else if (ext === '.mp3') mimeType = 'audio/mp3';
        else if (ext === '.webm') mimeType = 'audio/webm';
        else if (ext === '.ogg') mimeType = 'audio/ogg';
        else if (ext === '.m4a') mimeType = 'audio/mp4';
        else mimeType = 'audio/wav';
      }

      const transcript = await transcribeGujaratiAudio(base64Audio, mimeType);
      const normalized = normalizeGujaratiText(transcript);
      const localHint = predictDialectLocal(normalized.normalizedText);

      const payload: TranscribeResponse = {
        transcript: normalized.normalizedText || transcript,
        detectedDialectHint: localHint.dialect,
        fileName: req.file.originalname,
      };

      res.json(payload);
    } catch (err) {
      const status = err instanceof GeminiServiceError ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Audio transcription failed.';
      res.status(status).json({ error: message });
    }
  });

  // Vite dev middleware or production static assets
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gujarati Dialect NLP server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
