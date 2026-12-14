import React, { useMemo, useState } from 'react';

const HTTP_URL_REGEX = /https?:\/\/[^\s]+|www\.[^\s]+/gi;
const ZERO_WIDTH_REGEX = /[\u200C\u200D\uFEFF]/g;
const GUJARATI_CHAR_REGEX = /[\u0A80-\u0AFF]/g;

const ALGORITHMS = [
  {
    index: '01',
    title: 'Gujarati Text Preprocessing & Normalization',
    summary:
      'Sanitizes raw Gujarati Unicode input before model inference by stripping hyperlinks, removing invisible zero-width joiners (U+200C, U+200D, BOM), collapsing irregular whitespace, and computing Gujarati script coverage.',
    steps: [
      'Strip HTTP/HTTPS and www URLs via regular expression.',
      'Remove U+200C (ZWNJ), U+200D (ZWJ), and U+FEFF zero-width artifacts.',
      'Collapse consecutive whitespace and trim leading/trailing spaces.',
      'Tokenize normalized text and compute Gujarati Unicode range (U+0A80–U+0AFF) density.',
    ],
  },
  {
    index: '02',
    title: 'Hybrid Two-Pass Dialect Classification',
    summary:
      'Combines an exact regional slang/phrase lexicon rule layer with a character n-gram (3–6, char_wb) TF-IDF centroid classifier trained on Gujarati dialect vocabulary, fused with contextual linguistic disambiguation.',
    steps: [
      'Pass 1: Score input tokens (+2) and regional phrases (+3) against curated Kathiyawadi, Surti, Central, and North Gujarati word sets.',
      'Pass 2: Extract padded character n-grams (length 3 to 6) to capture regional morphological endings (e.g., -અટાણે, -ચ્યોં, -સે, -નઈ).',
      'Compute cosine similarity against balanced dialect TF-IDF centroids and calibrate softmax probabilities.',
      'Fuse strong lexical markers with contextual inference for unseen or code-mixed Gujarati sentences.',
    ],
  },
  {
    index: '03',
    title: 'Zero-Shot Topic & Calibrated Toxicity Classification',
    summary:
      'Performs 8-class topic categorization and offensive content screening without requiring task-specific labeled Gujarati datasets, applying a calibrated 0.65 decision threshold to distinguish friendly regional banter from abuse.',
    steps: [
      'Evaluate input against 8 domain topics: Politics, Sports, Cinema, Education, Health, Technology, Agriculture, and Business.',
      'Return top topic along with ranked top-3 candidate confidence scores.',
      'Compute offensive content probability in [0.00, 1.00] while preserving colloquial warmth (e.g., affectionate ગાંડા or ભઈલા).',
      'Apply strict calibrated threshold: Offensive if score > 0.65, else Safe.',
    ],
  },
  {
    index: '04',
    title: 'Named Entity Recognition & Gujarati Speech-to-Text',
    summary:
      'Extracts PERSON, LOCATION, and ORGANIZATION entities directly in Gujarati Unicode script above a 0.60 confidence filter, paired with end-to-end spoken Gujarati audio transcription for voice dictation and .wav/.flac/.mp3 uploads.',
    steps: [
      'Identify Gujarati entity spans mapped strictly to PERSON, LOCATION, and ORGANIZATION.',
      'Filter predictions using a minimum confidence score threshold of 0.60 and highlight spans inline.',
      'Capture microphone audio or uploaded audio clips via multipart upload to POST /api/transcribe.',
      'Transcribe dialect-faithful Gujarati Unicode text and pipe directly into multi-task analysis or translation.',
    ],
  },
];

export function PipelineView() {
  const [rawSample, setRawSample] = useState(
    'હાલો   વાલા!  અટાણે\u200C  રાજકોટમાં  https://example.com/news  ભારી\u200D  મજા  પડી   ગઈ.'
  );

  const preview = useMemo(() => {
    const urls = rawSample.match(HTTP_URL_REGEX)?.length ?? 0;
    const withoutUrls = rawSample.replace(HTTP_URL_REGEX, ' ');
    const zwChars = withoutUrls.match(ZERO_WIDTH_REGEX)?.length ?? 0;
    const normalized = withoutUrls
      .replace(ZERO_WIDTH_REGEX, '')
      .replace(/\s+/g, ' ')
      .trim();
    const tokens = normalized ? normalized.split(' ').length : 0;
    const nonSpace = normalized.replace(/\s/g, '');
    const gujChars = nonSpace.match(GUJARATI_CHAR_REGEX)?.length ?? 0;
    const ratio = nonSpace.length ? Math.round((gujChars / nonSpace.length) * 100) : 0;
    return { urls, zwChars, normalized, tokens, ratio };
  }, [rawSample]);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Pipeline Architecture & Algorithms
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Four-stage computational linguistics pipeline adapted specifically for Gujarati regional dialects (Kathiyawadi, Surti, Central/Charotari, and North Gujarati).
        </p>
      </section>

      {/* Four Algorithm Modules */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {ALGORITHMS.map((algo) => (
          <article
            key={algo.index}
            className="rounded-xl border border-slate-800 bg-[#111827] p-6"
          >
            <div className="text-xs font-mono text-amber-400">
              Algorithm {algo.index}
            </div>
            <h2 className="mt-1.5 text-lg font-semibold text-slate-100">
              {algo.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {algo.summary}
            </p>
            <ol className="mt-4 space-y-2 border-t border-slate-800/80 pt-4 text-xs leading-relaxed text-slate-300">
              {algo.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono tabular-nums text-slate-500">
                    {idx + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </article>
        ))}
      </section>

      {/* Interactive Preprocessor Sandbox */}
      <section className="rounded-xl border border-slate-800 bg-[#111827] p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Interactive Normalization Sandbox
            </h2>
            <p className="text-xs text-slate-400">
              Inspect Algorithm 1 live on messy Gujarati text containing URLs, extra spaces, and zero-width characters.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setRawSample(
                'હાલો   વાલા!  અટાણે\u200C  રાજકોટમાં  https://example.com/news  ભારી\u200D  મજા  પડી   ગઈ.'
              )
            }
            className="text-xs font-medium text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0"
          >
            Reset sample noise
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor="raw-preprocess-input" className="text-xs text-slate-400">
              Raw Input String
            </label>
            <textarea
              id="raw-preprocess-input"
              value={rawSample}
              onChange={(e) => setRawSample(e.target.value)}
              rows={3}
              className="font-gujarati mt-2 w-full rounded-lg border border-slate-700 bg-[#0B1120] p-3 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="text-xs text-slate-400">Normalized Output</div>
            <div className="font-gujarati mt-2 min-h-[82px] rounded-lg border border-slate-800 bg-[#0B1120]/70 p-3 text-sm text-amber-200">
              {preview.normalized || '—'}
            </div>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-800 pt-4 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-400">URLs Removed</dt>
            <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-100">
              {preview.urls}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Zero-Width Chars Stripped</dt>
            <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-100">
              {preview.zwChars}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Normalized Tokens</dt>
            <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-100">
              {preview.tokens}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Gujarati Script Ratio</dt>
            <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber-400">
              {preview.ratio}%
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
