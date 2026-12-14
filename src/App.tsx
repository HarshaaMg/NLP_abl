import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  BookOpen,
  Cpu,
  Menu,
  ScanText,
  X,
} from 'lucide-react';
import type {
  AnalyzeResponse,
  GujaratiDialect,
  HistoryRecord,
  TranslateResponse,
} from './types/nlp';
import { GUJARATI_SAMPLES } from './data/samples';
import { AnalyzerView } from './components/AnalyzerView';
import { TranslatorView } from './components/TranslatorView';
import { LexiconView } from './components/LexiconView';
import { PipelineView } from './components/PipelineView';

type ActiveTab = 'analyzer' | 'translator' | 'lexicon' | 'pipeline';

const HISTORY_STORAGE_KEY = 'gujarati_nlp_history_v1';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  breadcrumb: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'analyzer', label: 'Multi-Task Analyzer', breadcrumb: 'Multi-Task Analyzer', icon: ScanText },
  { id: 'translator', label: 'Dialect Translator', breadcrumb: 'Dialect Translator', icon: ArrowRightLeft },
  { id: 'lexicon', label: 'Dialect Lexicon', breadcrumb: 'Dialect Lexicon', icon: BookOpen },
  { id: 'pipeline', label: 'Pipeline Reference', breadcrumb: 'Pipeline Reference', icon: Cpu },
];

function pickDefaultTargetDialect(source?: GujaratiDialect): GujaratiDialect {
  if (source === 'Kathiyawadi') return 'Surti';
  if (source === 'Surti') return 'Central';
  if (source === 'Central') return 'Kathiyawadi';
  return 'Kathiyawadi';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('analyzer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Analyzer State
  const [analyzerInput, setAnalyzerInput] = useState<string>(GUJARATI_SAMPLES[0].text);
  const [analysisResult, setAnalysisResult] = useState<AnalyzeResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // Translator State
  const [translatorInput, setTranslatorInput] = useState<string>(GUJARATI_SAMPLES[0].text);
  const [sourceDialect, setSourceDialect] = useState<GujaratiDialect | 'Auto'>('Auto');
  const [targetDialect, setTargetDialect] = useState<GujaratiDialect>('Surti');
  const [translationResult, setTranslationResult] = useState<TranslateResponse | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  // Local History
  const [history, setHistory] = useState<HistoryRecord[]>(() => {
    try {
      const saved = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as HistoryRecord[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const runAnalysis = useCallback(
    async (textOverride?: string) => {
      const textToRun = (textOverride ?? analyzerInput).trim();
      if (!textToRun) return;

      setIsAnalyzing(true);
      setAnalyzeError(null);

      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: textToRun }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Analysis request failed.');
        }

        const parsed = data as AnalyzeResponse;
        setAnalysisResult(parsed);

        const newRecord: HistoryRecord = {
          id: parsed.id,
          timestamp: parsed.timestamp,
          text: parsed.preprocessing.normalizedText,
          dialect: parsed.dialect.dialect,
          topic: parsed.topic.label,
          toxicity: parsed.toxicity.label,
          entityCount: parsed.entities.length,
          fullResult: parsed,
        };

        setHistory((prev) => [newRecord, ...prev.filter((r) => r.text !== newRecord.text)].slice(0, 12));
      } catch (err) {
        setAnalyzeError(err instanceof Error ? err.message : 'Unable to analyze Gujarati text.');
      } finally {
        setIsAnalyzing(false);
      }
    },
    [analyzerInput]
  );

  const runTranslation = useCallback(
    async (overrides?: {
      text?: string;
      source?: GujaratiDialect | 'Auto';
      target?: GujaratiDialect;
    }) => {
      const textToTranslate = (overrides?.text ?? translatorInput).trim();
      const src = overrides?.source ?? sourceDialect;
      const tgt = overrides?.target ?? targetDialect;
      if (!textToTranslate) return;

      setIsTranslating(true);
      setTranslateError(null);

      try {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: textToTranslate,
            sourceDialect: src,
            targetDialect: tgt,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Translation request failed.');
        }
        setTranslationResult(data as TranslateResponse);
      } catch (err) {
        setTranslateError(err instanceof Error ? err.message : 'Unable to translate dialect.');
      } finally {
        setIsTranslating(false);
      }
    },
    [translatorInput, sourceDialect, targetDialect]
  );

  const handleSendToTranslator = (text: string, detected?: GujaratiDialect) => {
    const nextSource: GujaratiDialect | 'Auto' = detected ?? 'Auto';
    const nextTarget = pickDefaultTargetDialect(detected);
    setTranslatorInput(text);
    setSourceDialect(nextSource);
    setTargetDialect(nextTarget);
    setActiveTab('translator');
    void runTranslation({ text, source: nextSource, target: nextTarget });
  };

  const handleTryFromLexicon = (
    text: string,
    source: GujaratiDialect,
    target: GujaratiDialect
  ) => {
    setTranslatorInput(text);
    setSourceDialect(source);
    setTargetDialect(target);
    setActiveTab('translator');
    void runTranslation({ text, source, target });
  };

  const handleAnalyzeTranslation = (translatedText: string) => {
    setAnalyzerInput(translatedText);
    setActiveTab('analyzer');
    void runAnalysis(translatedText);
  };

  const handleSelectHistory = (record: HistoryRecord) => {
    setAnalyzerInput(record.text);
    setAnalysisResult(record.fullResult);
    setAnalyzeError(null);
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-800/90 bg-[#0D1426]">
        <div className="flex h-16 items-center px-6 border-b border-slate-800/80">
          <span className="font-display text-base font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
            Gujarati NLP Lab
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-slate-800/90 text-amber-300'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 px-5 py-4 text-xs text-slate-400 space-y-1">
          <div className="font-medium text-slate-300">Supported Dialects</div>
          <div className="leading-relaxed">
            Kathiyawadi · Surti · Central · North Gujarati
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 border-r border-slate-800 bg-[#0D1426] p-4 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="font-display text-base font-bold text-slate-50">
                Gujarati NLP Lab
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-slate-800 text-amber-300'
                        : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Workspace Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#0B1120]/90 px-4 sm:px-8 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 hidden sm:inline">Gujarati NLP Workbench</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-medium text-slate-100 truncate">
                {currentNav.breadcrumb}
              </span>
            </div>
          </div>

          <div className="shrink-0">
            {activeTab === 'translator' ? (
              <button
                type="button"
                onClick={() => setActiveTab('analyzer')}
                className="rounded-lg border border-slate-700 bg-slate-800/90 px-4 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                Open Analyzer
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('translator')}
                className="rounded-lg border border-slate-700 bg-slate-800/90 px-4 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                Open Translator
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-8">
          {activeTab === 'analyzer' && (
            <AnalyzerView
              inputText={analyzerInput}
              onInputChange={setAnalyzerInput}
              result={analysisResult}
              isLoading={isAnalyzing}
              error={analyzeError}
              history={history}
              onAnalyze={runAnalysis}
              onSendToTranslator={handleSendToTranslator}
              onSelectHistory={handleSelectHistory}
              onClearHistory={() => setHistory([])}
            />
          )}

          {activeTab === 'translator' && (
            <TranslatorView
              sourceText={translatorInput}
              onSourceTextChange={setTranslatorInput}
              sourceDialect={sourceDialect}
              onSourceDialectChange={setSourceDialect}
              targetDialect={targetDialect}
              onTargetDialectChange={setTargetDialect}
              result={translationResult}
              isLoading={isTranslating}
              error={translateError}
              onTranslate={() => void runTranslation()}
              onAnalyzeTranslation={handleAnalyzeTranslation}
            />
          )}

          {activeTab === 'lexicon' && (
            <LexiconView onTryInTranslator={handleTryFromLexicon} />
          )}

          {activeTab === 'pipeline' && <PipelineView />}
        </main>
      </div>
    </div>
  );
}
