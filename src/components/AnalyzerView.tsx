import React, { useMemo, useRef } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  CheckCircle2,
  Loader2,
  Mic,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AnalyzeResponse,
  EntityType,
  GujaratiDialect,
  HistoryRecord,
  NamedEntity,
} from '../types/nlp';
import { GUJARATI_SAMPLES } from '../data/samples';
import { useAudioCapture } from '../hooks/useAudioCapture';

interface AnalyzerViewProps {
  inputText: string;
  onInputChange: (text: string) => void;
  result: AnalyzeResponse | null;
  isLoading: boolean;
  error: string | null;
  history: HistoryRecord[];
  onAnalyze: (textOverride?: string) => void;
  onSendToTranslator: (text: string, sourceDialect?: GujaratiDialect) => void;
  onSelectHistory: (record: HistoryRecord) => void;
  onClearHistory: () => void;
}

const DIALECT_GUJARATI_NAMES: Record<GujaratiDialect, string> = {
  Kathiyawadi: 'કાઠિયાવાડી',
  Surti: 'સુરતી',
  Central: 'મધ્ય ગુજરાતી',
  'North Gujarati': 'ઉત્તર ગુજરાતી',
};

const ENTITY_COLOR_CLASSES: Record<EntityType, string> = {
  PERSON: 'underline decoration-amber-400 decoration-2 underline-offset-4 text-amber-200',
  LOCATION: 'underline decoration-sky-400 decoration-2 underline-offset-4 text-sky-200',
  ORGANIZATION: 'underline decoration-emerald-400 decoration-2 underline-offset-4 text-emerald-200',
};

const ENTITY_TEXT_COLOR: Record<EntityType, string> = {
  PERSON: 'text-amber-300',
  LOCATION: 'text-sky-300',
  ORGANIZATION: 'text-emerald-300',
};

function renderHighlightedSentence(text: string, entities: NamedEntity[]): React.ReactNode {
  if (!entities.length) {
    return text;
  }

  const sorted = [...entities].sort((a, b) => b.word.length - a.word.length);
  const escaped = sorted
    .map((e) => e.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .filter(Boolean);

  if (!escaped.length) return text;

  const regex = new RegExp(`(${escaped.join('|')})`, 'g');
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const match = sorted.find((e) => e.word === part);
    if (!match) {
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    }
    return (
      <span
        key={idx}
        className={`font-medium ${ENTITY_COLOR_CLASSES[match.entity]}`}
        title={`${match.entity} (${Math.round(match.score * 100)}%)`}
      >
        {part}
      </span>
    );
  });
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function AnalyzerView({
  inputText,
  onInputChange,
  result,
  isLoading,
  error,
  history,
  onAnalyze,
  onSendToTranslator,
  onSelectHistory,
  onClearHistory,
}: AnalyzerViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    isRecording,
    isTranscribing,
    recordingSeconds,
    audioError,
    clearAudioError,
    toggleDictation,
    uploadAudioFile,
  } = useAudioCapture({
    onTranscribed: (res) => {
      onInputChange(res.transcript);
    },
  });

  const tokenCount = useMemo(() => {
    const trimmed = inputText.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [inputText]);

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void uploadAudioFile(file);
    }
    event.target.value = '';
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      if (inputText.trim() && !isLoading) {
        onAnalyze();
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Main Input Workspace */}
      <section className="glass-surface rounded-xl border border-slate-800 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
              Gujarati Multi-Task NLP Analyzer
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Classify regional Gujarati dialects, predict topic and safety, extract named entities, or transcribe spoken Gujarati audio.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400 font-mono tabular-nums shrink-0">
            <span>{inputText.length} chars</span>
            <span aria-hidden="true">·</span>
            <span>{tokenCount} words</span>
          </div>
        </div>

        {/* Sample Sentences Selector */}
        <div className="mt-5 flex flex-wrap items-center gap-1.5 border-y border-slate-800/80 py-3">
          <span className="mr-2 text-xs font-medium text-slate-400 whitespace-nowrap">
            Try sample:
          </span>
          {GUJARATI_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                clearAudioError();
                onInputChange(sample.text);
                onAnalyze(sample.text);
              }}
              className="rounded-md bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 whitespace-nowrap shrink-0"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {/* Gujarati Textarea */}
        <div className="mt-4">
          <label htmlFor="gujarati-analyzer-input" className="sr-only">
            Gujarati text input
          </label>
          <textarea
            id="gujarati-analyzer-input"
            value={inputText}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={4}
            placeholder="અહીં ગુજરાતી લખાણ લખો અથવા બોલો... (દા.ત. હાલો વાલા, અટાણે મલ્હાર ઠાકરની નવી ફિલ્મ ભાળીને આયા, હાવ ભારી મજા પડી!)"
            className="font-gujarati w-full resize-y rounded-lg border border-slate-700/80 bg-[#0B1120]/90 px-4 py-3.5 text-base leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-amber-500/80 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
          />
        </div>

        {/* Action Toolbar: Dictate, Upload Audio, Translate, Analyze Text */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={toggleDictation}
              disabled={isTranscribing}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 whitespace-nowrap shrink-0 ${
                isRecording
                  ? 'border-red-500/70 bg-red-500/15 text-red-200 hover:bg-red-500/25'
                  : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-slate-600 hover:bg-slate-800'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="h-4 w-4 fill-current" />
                  <span className="font-mono tabular-nums">
                    Stop ({formatDuration(recordingSeconds)})
                  </span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 text-amber-400" />
                  <span>Dictate</span>
                </>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".wav,.flac,.mp3,.ogg,.m4a,.webm,audio/*"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRecording || isTranscribing}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 whitespace-nowrap shrink-0"
            >
              {isTranscribing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
                  <span>Transcribing...</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 text-slate-400" />
                  <span>Upload Audio</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                onSendToTranslator(inputText, result?.dialect.dialect)
              }
              disabled={!inputText.trim()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 whitespace-nowrap shrink-0"
            >
              <ArrowRightLeft className="h-4 w-4 text-slate-400" />
              <span>Translate</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onAnalyze()}
            disabled={isLoading || isTranscribing || !inputText.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 whitespace-nowrap shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing...</span>
              </>
            ) : (
              <span>Analyze Text</span>
            )}
          </button>
        </div>

        {/* Error Display */}
        {(error || audioError) && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error || audioError}</span>
          </div>
        )}
      </section>

      {/* Loading Skeleton State */}
      {isLoading && (
        <section aria-label="Loading analysis results" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-800 bg-[#111827] p-5 space-y-4"
            >
              <div className="h-3.5 w-24 rounded bg-slate-800" />
              <div className="h-8 w-36 rounded bg-slate-800" />
              <div className="space-y-2 pt-2">
                <div className="h-2.5 w-full rounded bg-slate-800/80" />
                <div className="h-2.5 w-4/5 rounded bg-slate-800/80" />
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Empty State before first run */}
      {!isLoading && !result && (
        <section className="rounded-xl border border-slate-800 bg-[#111827]/70 px-6 py-12 text-center">
          <h2 className="text-lg font-semibold text-slate-100">
            Ready for Gujarati Multi-Task Analysis
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
            Enter a Gujarati sentence above, dictate with your microphone, upload a speech clip, or select one of the regional samples to inspect dialect classification, topic prediction, safety scoring, and named entity extraction.
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => {
                const first = GUJARATI_SAMPLES[0];
                onInputChange(first.text);
                onAnalyze(first.text);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-700"
            >
              Run Kathiyawadi Sample
            </button>
          </div>
        </section>
      )}

      {/* Populated Multi-Task Results (4-Card Grid + Highlighted Trace) */}
      {!isLoading && result && (
        <div className="space-y-6">
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {/* Card 1: Dialect Classification */}
            <article className="glass-surface flex flex-col justify-between rounded-xl border border-slate-800 p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-medium text-slate-300">Dialect</span>
                  <span className="font-mono tabular-nums text-amber-400">
                    {Math.round(result.dialect.confidence * 100)}%
                  </span>
                </div>
                <div className="mt-2.5 flex items-baseline gap-2.5">
                  <h2 className="text-2xl font-semibold text-slate-50">
                    {result.dialect.dialect}
                  </h2>
                  <span className="font-gujarati text-sm text-slate-400">
                    {DIALECT_GUJARATI_NAMES[result.dialect.dialect]}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {result.dialect.regionName} · {result.dialect.method}
                </p>

                {result.dialect.matchedMarkers.length > 0 && (
                  <div className="mt-3.5 border-t border-slate-800/80 pt-3">
                    <div className="text-xs text-slate-400">Matched regional markers</div>
                    <p className="font-gujarati mt-1 text-sm font-medium text-amber-300">
                      {result.dialect.matchedMarkers.join(' · ')}
                    </p>
                  </div>
                )}
              </div>

              {/* 4-Dialect Probability Distribution */}
              <div className="mt-4 space-y-2 border-t border-slate-800/80 pt-3.5">
                {result.dialect.probabilities.map((prob) => (
                  <div key={prob.dialect} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={
                          prob.dialect === result.dialect.dialect
                            ? 'font-medium text-slate-100'
                            : 'text-slate-400'
                        }
                      >
                        {prob.dialect}
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {Math.round(prob.probability * 100)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={
                          prob.dialect === result.dialect.dialect
                            ? 'h-full bg-amber-400'
                            : 'h-full bg-slate-600'
                        }
                        style={{ width: `${Math.max(3, Math.round(prob.probability * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </article>

            {/* Card 2: Topic Classification */}
            <article className="glass-surface flex flex-col justify-between rounded-xl border border-slate-800 p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-medium text-slate-300">Topic</span>
                  <span className="font-mono tabular-nums text-amber-400">
                    {Math.round(result.topic.confidence * 100)}%
                  </span>
                </div>
                <h2 className="mt-2.5 text-2xl font-semibold text-slate-50">
                  {result.topic.label}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  8-class zero-shot Gujarati topic inference
                </p>
              </div>

              <div className="mt-4 space-y-2.5 border-t border-slate-800/80 pt-3.5">
                <div className="text-xs text-slate-400">Top candidate scores</div>
                {result.topic.topScores.slice(0, 3).map((item, idx) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={idx === 0 ? 'font-medium text-slate-100' : 'text-slate-400'}>
                        {item.label}
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">
                        {Math.round(item.score * 100)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={idx === 0 ? 'h-full bg-sky-400' : 'h-full bg-slate-600'}
                        style={{ width: `${Math.max(4, Math.round(item.score * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </article>

            {/* Card 3: Content Safety / Toxicity */}
            <article className="glass-surface flex flex-col justify-between rounded-xl border border-slate-800 p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-medium text-slate-300">Content Safety</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {Math.round(result.toxicity.score * 100)}%
                  </span>
                </div>

                <div className="mt-2.5 flex items-center gap-2.5">
                  {result.toxicity.label === 'Safe' ? (
                    <ShieldCheck className="h-6 w-6 shrink-0 text-emerald-400" />
                  ) : (
                    <ShieldAlert className="h-6 w-6 shrink-0 text-red-400" />
                  )}
                  <h2
                    className={`text-2xl font-semibold ${
                      result.toxicity.label === 'Safe' ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {result.toxicity.label}
                  </h2>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {result.toxicity.reason}
                </p>
              </div>

              <div className="mt-4 space-y-2 border-t border-slate-800/80 pt-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Offensive score</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {result.toxicity.offensiveProbability.toFixed(2)} / threshold {result.toxicity.threshold.toFixed(2)}
                  </span>
                </div>
                <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={
                      result.toxicity.label === 'Safe' ? 'h-full bg-emerald-500' : 'h-full bg-red-500'
                    }
                    style={{
                      width: `${Math.max(4, Math.round(result.toxicity.offensiveProbability * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </article>

            {/* Card 4: Named Entities (NER) */}
            <article className="glass-surface flex flex-col justify-between rounded-xl border border-slate-800 p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-medium text-slate-300">Named Entities</span>
                  <span className="font-mono tabular-nums text-slate-400">
                    {result.entities.length} found
                  </span>
                </div>

                {result.entities.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-400">
                    No PERSON, LOCATION, or ORGANIZATION entities detected above the 0.60 confidence threshold.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-800/80">
                    {result.entities.map((ent, idx) => (
                      <li
                        key={`${ent.word}-${idx}`}
                        className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <div className="font-gujarati truncate text-sm font-medium text-slate-100">
                            {ent.word}
                          </div>
                          <div className={`text-xs font-medium ${ENTITY_TEXT_COLOR[ent.entity]}`}>
                            {ent.entity}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-xs text-slate-400 shrink-0">
                          {Math.round(ent.score * 100)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-4 flex items-center gap-3 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
                <span className="text-amber-300">PERSON</span>
                <span aria-hidden="true">·</span>
                <span className="text-sky-300">LOCATION</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-300">ORGANIZATION</span>
              </div>
            </article>
          </section>

          {/* Entity-Highlighted Sentence & Preprocessing Summary */}
          <section className="rounded-xl border border-slate-800 bg-[#111827] p-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2 space-y-3">
                <div className="text-xs font-medium text-slate-400">
                  Normalized Gujarati Input & Entity Span Highlighting
                </div>
                <p className="font-gujarati text-lg leading-relaxed text-slate-100">
                  {renderHighlightedSentence(
                    result.preprocessing.normalizedText,
                    result.entities
                  )}
                </p>
                {result.englishSummary && (
                  <p className="text-sm text-slate-300">
                    <span className="text-slate-500">English gloss: </span>
                    {result.englishSummary}
                  </p>
                )}
                <p className="text-xs text-slate-400">
                  <span className="text-slate-500">Dialect note: </span>
                  {result.dialect.linguisticNote}
                </p>
              </div>

              <div className="space-y-2.5 border-t border-slate-800 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
                <div className="text-xs font-medium text-slate-400">
                  Preprocessing Telemetry
                </div>
                <dl className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">Tokens normalized</dt>
                    <dd className="font-mono tabular-nums text-slate-200">
                      {result.preprocessing.tokenCount}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">Gujarati script ratio</dt>
                    <dd className="font-mono tabular-nums text-slate-200">
                      {Math.round(result.preprocessing.gujaratiCharRatio * 100)}%
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">URLs stripped</dt>
                    <dd className="font-mono tabular-nums text-slate-200">
                      {result.preprocessing.urlsRemoved}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-400">Zero-width chars stripped</dt>
                    <dd className="font-mono tabular-nums text-slate-200">
                      {result.preprocessing.zeroWidthCharsRemoved}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Recent Analyses History Table */}
      <section className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Recent Analyses</h2>
            <p className="text-xs text-slate-400">
              Saved locally in your browser for quick comparison across dialects.
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-red-300 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear history</span>
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-slate-400">
            No saved analyses yet. Run an analysis above to build your dialect log.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs text-slate-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Gujarati Sentence</th>
                  <th className="px-4 py-3 font-medium">Dialect</th>
                  <th className="px-4 py-3 font-medium">Topic</th>
                  <th className="px-4 py-3 font-medium">Safety</th>
                  <th className="px-4 py-3 font-medium text-right">Entities</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {history.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => onSelectHistory(item)}
                    className="cursor-pointer transition-colors hover:bg-slate-800/50"
                  >
                    <td className="font-gujarati max-w-md truncate px-6 py-3 text-slate-200">
                      {item.text}
                    </td>
                    <td className="px-4 py-3 text-amber-300 whitespace-nowrap">
                      {item.dialect}
                    </td>
                    <td className="px-4 py-3 text-slate-300 whitespace-nowrap">
                      {item.topic}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          item.toxicity === 'Safe' ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {item.toxicity}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-400">
                      {item.entityCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
