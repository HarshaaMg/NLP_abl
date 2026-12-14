import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowRightLeft,
  Check,
  Copy,
  Loader2,
  Mic,
  ScanText,
  Square,
  Upload,
} from 'lucide-react';
import type { GujaratiDialect, TranslateResponse } from '../types/nlp';
import { useAudioCapture } from '../hooks/useAudioCapture';

interface TranslatorViewProps {
  sourceText: string;
  onSourceTextChange: (text: string) => void;
  sourceDialect: GujaratiDialect | 'Auto';
  onSourceDialectChange: (dialect: GujaratiDialect | 'Auto') => void;
  targetDialect: GujaratiDialect;
  onTargetDialectChange: (dialect: GujaratiDialect) => void;
  result: TranslateResponse | null;
  isLoading: boolean;
  error: string | null;
  onTranslate: () => void;
  onAnalyzeTranslation: (text: string) => void;
}

const DIALECT_OPTIONS: Array<{ value: GujaratiDialect; label: string; gujarati: string }> = [
  { value: 'Kathiyawadi', label: 'Kathiyawadi (Saurashtra)', gujarati: 'કાઠિયાવાડી' },
  { value: 'Surti', label: 'Surti (South Gujarat)', gujarati: 'સુરતી' },
  { value: 'Central', label: 'Central / Standard Gujarati', gujarati: 'મધ્ય ગુજરાતી' },
  { value: 'North Gujarati', label: 'North Gujarati (Mehsani)', gujarati: 'ઉત્તર ગુજરાતી' },
];

const QUICK_PAIRS: Array<{
  label: string;
  source: GujaratiDialect;
  target: GujaratiDialect;
  text: string;
}> = [
  {
    label: 'Kathiyawadi → Surti',
    source: 'Kathiyawadi',
    target: 'Surti',
    text: 'હાલો વાલા, અટાણે ઓલ્યો નવો નાટક ભાળવા જઈએ, હાવ ભારી મજા આવશે!',
  },
  {
    label: 'Surti → Central',
    source: 'Surti',
    target: 'Central',
    text: 'કેમ છે ભઈલા, અહીં હું ચાલે છે? કાલે લોચો ખાવાની બઉ મજા પડી ગઈ.',
  },
  {
    label: 'North Gujarati → Kathiyawadi',
    source: 'North Gujarati',
    target: 'Kathiyawadi',
    text: 'ચ્યમ છો ભઈબંધ, ચ્યોં જ્યા તા? આયા બઉ હારું કામ ચાલે સે.',
  },
  {
    label: 'Central → North Gujarati',
    source: 'Central',
    target: 'North Gujarati',
    text: 'ચાલો મિત્રો, અત્યારે આપણે બધું જ કામ પૂરું કરીને ગામમાં જઈએ.',
  },
];

export function TranslatorView({
  sourceText,
  onSourceTextChange,
  sourceDialect,
  onSourceDialectChange,
  targetDialect,
  onTargetDialectChange,
  result,
  isLoading,
  error,
  onTranslate,
  onAnalyzeTranslation,
}: TranslatorViewProps) {
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    isRecording,
    isTranscribing,
    recordingSeconds,
    audioError,
    toggleDictation,
    uploadAudioFile,
  } = useAudioCapture({
    onTranscribed: (res) => {
      onSourceTextChange(res.transcript);
      if (res.detectedDialectHint) {
        onSourceDialectChange(res.detectedDialectHint);
      }
    },
  });

  const handleCopy = async () => {
    if (!result?.translatedText) return;
    try {
      await navigator.clipboard.writeText(result.translatedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via temporary textarea
      const area = document.createElement('textarea');
      area.value = result.translatedText;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleSwapDialects = () => {
    const resolvedSource =
      sourceDialect === 'Auto' ? result?.sourceDialectUsed || 'Kathiyawadi' : sourceDialect;
    onSourceDialectChange(targetDialect);
    onTargetDialectChange(resolvedSource);
    if (result?.translatedText) {
      onSourceTextChange(result.translatedText);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadAudioFile(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      {/* Header & Preset Bar */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
            Gujarati Dialect Translator
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Convert sentences across Kathiyawadi, Surti, Central/Standard, and North Gujarati with transparent word-level lexical mappings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_PAIRS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                onSourceTextChange(preset.text);
                onSourceDialectChange(preset.source);
                onTargetDialectChange(preset.target);
              }}
              className="rounded-md bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      {/* Two-Column Source & Target Workspace */}
      <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
        {/* Source Dialect Card */}
        <div className="glass-surface flex flex-col justify-between rounded-xl border border-slate-800 p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label
                htmlFor="source-dialect-select"
                className="text-xs font-medium text-slate-400"
              >
                Source Dialect
              </label>
              <select
                id="source-dialect-select"
                value={sourceDialect}
                onChange={(e) =>
                  onSourceDialectChange(e.target.value as GujaratiDialect | 'Auto')
                }
                className="rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-500 focus:outline-none"
              >
                <option value="Auto">Auto-Detect Source Dialect</option>
                {DIALECT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              value={sourceText}
              onChange={(e) => onSourceTextChange(e.target.value)}
              rows={6}
              placeholder="અહીં મૂળ ગુજરાતી વાક્ય દાખલ કરો..."
              className="font-gujarati mt-4 w-full resize-none rounded-lg border border-slate-700/80 bg-[#0B1120]/90 p-4 text-base leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-amber-500/80 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleDictation}
                disabled={isTranscribing}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isRecording
                    ? 'border-red-500/70 bg-red-500/15 text-red-200'
                    : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span className="font-mono tabular-nums">Stop ({recordingSeconds}s)</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5 text-amber-400" />
                    <span>Dictate</span>
                  </>
                )}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".wav,.flac,.mp3,.ogg,.m4a,.webm,audio/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isRecording || isTranscribing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isTranscribing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                ) : (
                  <Upload className="h-3.5 w-3.5 text-slate-400" />
                )}
                <span>{isTranscribing ? 'Transcribing...' : 'Upload Audio'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onTranslate}
              disabled={isLoading || isTranscribing || !sourceText.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Translating...</span>
                </>
              ) : (
                <>
                  <span>Translate Dialect</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Target Dialect Output Card */}
        <div className="glass-surface flex flex-col justify-between rounded-xl border border-slate-800 p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="target-dialect-select"
                  className="text-xs font-medium text-slate-400"
                >
                  Target Dialect
                </label>
                <button
                  type="button"
                  onClick={handleSwapDialects}
                  title="Swap source and target dialects"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 whitespace-nowrap shrink-0"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  <span>Swap</span>
                </button>
              </div>

              <select
                id="target-dialect-select"
                value={targetDialect}
                onChange={(e) => onTargetDialectChange(e.target.value as GujaratiDialect)}
                className="rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs font-medium text-amber-300 focus:border-amber-500 focus:outline-none"
              >
                {DIALECT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 min-h-[164px] rounded-lg border border-slate-800 bg-[#0B1120]/70 p-4">
              {isLoading ? (
                <div className="space-y-3 py-2">
                  <div className="h-4 w-5/6 rounded bg-slate-800" />
                  <div className="h-4 w-3/4 rounded bg-slate-800" />
                  <div className="h-4 w-1/2 rounded bg-slate-800" />
                </div>
              ) : result ? (
                <div className="space-y-3">
                  <div className="text-xs text-slate-400">
                    <span>Source: {result.sourceDialectUsed}</span>
                    <span className="mx-1.5" aria-hidden="true">→</span>
                    <span className="text-amber-300">Target: {result.targetDialect}</span>
                  </div>
                  <p className="font-gujarati text-lg leading-relaxed text-slate-50">
                    {result.translatedText}
                  </p>
                  {result.englishMeaning && (
                    <p className="border-t border-slate-800/80 pt-2.5 text-xs text-slate-400">
                      English meaning: {result.englishMeaning}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex h-full min-h-[128px] flex-col items-center justify-center text-center text-sm text-slate-500">
                  Translated Gujarati output will appear here once you run translation.
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => result && onAnalyzeTranslation(result.translatedText)}
              disabled={!result?.translatedText}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <ScanText className="h-3.5 w-3.5 text-amber-400" />
              <span>Verify in Analyzer</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!result?.translatedText}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Copied Translation</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-300" />
                  <span>Copy Translation</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {(error || audioError) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{error || audioError}</span>
        </div>
      )}

      {/* Lexical Substitutions & Morphological Mapping Table */}
      <section className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
        <div className="border-b border-slate-800 px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-100">
            Lexical & Morphological Substitutions
          </h2>
          <p className="text-xs text-slate-400">
            Word-by-word regional markers adapted between the source and target Gujarati dialects.
          </p>
        </div>

        {!result || result.lexicalMappings.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-slate-400">
            {result
              ? 'No regional lexical substitutions were required for this pair.'
              : 'Translate a Gujarati sentence above to inspect exact word-level dialect replacements.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs text-slate-400">
                <tr>
                  <th className="px-6 py-3 font-medium">
                    Source ({result.sourceDialectUsed})
                  </th>
                  <th className="px-4 py-3 font-medium">
                    Target ({result.targetDialect})
                  </th>
                  <th className="px-4 py-3 font-medium">English Gloss</th>
                  <th className="px-6 py-3 font-medium text-right">Mapping Layer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {result.lexicalMappings.map((item, idx) => (
                  <tr key={`${item.sourceWord}-${idx}`} className="hover:bg-slate-800/40">
                    <td className="font-gujarati px-6 py-3 font-medium text-slate-200">
                      {item.sourceWord}
                    </td>
                    <td className="font-gujarati px-4 py-3 font-medium text-amber-300">
                      {item.targetWord}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{item.englishGloss}</td>
                    <td className="px-6 py-3 text-right text-xs text-slate-400 whitespace-nowrap">
                      {item.sourceType}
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
