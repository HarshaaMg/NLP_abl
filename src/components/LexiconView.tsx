import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { GujaratiDialect, LexiconEntry } from '../types/nlp';

interface DialectMetaInfo {
  gujaratiName: string;
  region: string;
  cities: string;
  description: string;
}

interface LexiconPayload {
  dialects: Record<GujaratiDialect, DialectMetaInfo>;
  entries: LexiconEntry[];
}

interface LexiconViewProps {
  onTryInTranslator: (text: string, source: GujaratiDialect, target: GujaratiDialect) => void;
}

const CATEGORIES: Array<'All' | LexiconEntry['category']> = [
  'All',
  'Greeting',
  'Pronoun & Question',
  'Verb & Action',
  'Adverb & Emphasis',
  'Expression & Culture',
];

const DIALECT_ORDER: GujaratiDialect[] = [
  'Kathiyawadi',
  'Surti',
  'Central',
  'North Gujarati',
];

export function LexiconView({ onTryInTranslator }: LexiconViewProps) {
  const [data, setData] = useState<LexiconPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | LexiconEntry['category']>('All');

  useEffect(() => {
    let active = true;
    fetch('/api/lexicon')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load Gujarati dialect lexicon.');
        return res.json();
      })
      .then((json: LexiconPayload) => {
        if (active) {
          setData(json);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load lexicon.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredEntries = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.entries.filter((entry) => {
      const catMatch = category === 'All' || entry.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        entry.concept.toLowerCase().includes(q) ||
        entry.notes.toLowerCase().includes(q) ||
        entry.Kathiyawadi.includes(q) ||
        entry.Surti.includes(q) ||
        entry.Central.includes(q) ||
        entry['North Gujarati'].includes(q)
      );
    });
  }, [data, search, category]);

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Gujarati Regional Dialect Lexicon
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Curated vocabulary table powering Pass 1 exact lexicon matching, character n-gram TF-IDF training, and bidirectional inter-dialect translation.
        </p>
      </section>

      {/* Regional Overview Grid */}
      {data && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {DIALECT_ORDER.map((dialectKey) => {
            const info = data.dialects[dialectKey];
            return (
              <article
                key={dialectKey}
                className="rounded-xl border border-slate-800 bg-[#111827] p-5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-100">{dialectKey}</h2>
                  <span className="font-gujarati text-sm text-amber-400">
                    {info.gujaratiName}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-400">{info.cities}</div>
                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  {info.description}
                </p>
              </article>
            );
          })}
        </section>
      )}

      {/* Filter & Search Bar */}
      <section className="rounded-xl border border-slate-800 bg-[#111827] overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-slate-800 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0B1120] p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-slate-800 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Gujarati or English..."
              className="font-gujarati w-full rounded-lg border border-slate-700 bg-[#0B1120] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        {loading && (
          <div className="space-y-3 p-6">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="h-9 w-full rounded bg-slate-800/70" />
            ))}
          </div>
        )}

        {error && (
          <div className="p-6 text-sm text-red-300">{error}</div>
        )}

        {!loading && !error && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Concept</th>
                  <th className="px-4 py-3 font-medium">Kathiyawadi</th>
                  <th className="px-4 py-3 font-medium">Surti</th>
                  <th className="px-4 py-3 font-medium">Central</th>
                  <th className="px-4 py-3 font-medium">North Gujarati</th>
                  <th className="px-4 py-3 font-medium">Linguistic Note</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-sm text-slate-400">
                      No lexicon entries match your search filter.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 align-top">
                        <div className="font-medium text-slate-100">{entry.concept}</div>
                        <div className="text-xs text-slate-500">{entry.category}</div>
                      </td>
                      <td className="font-gujarati px-4 py-3.5 align-top text-amber-300 whitespace-nowrap">
                        {entry.Kathiyawadi}
                      </td>
                      <td className="font-gujarati px-4 py-3.5 align-top text-slate-200 whitespace-nowrap">
                        {entry.Surti}
                      </td>
                      <td className="font-gujarati px-4 py-3.5 align-top text-slate-200 whitespace-nowrap">
                        {entry.Central}
                      </td>
                      <td className="font-gujarati px-4 py-3.5 align-top text-slate-200 whitespace-nowrap">
                        {entry['North Gujarati']}
                      </td>
                      <td className="max-w-xs px-4 py-3.5 align-top text-xs leading-relaxed text-slate-400">
                        {entry.notes}
                      </td>
                      <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onTryInTranslator(
                              `${entry.Kathiyawadi} — અટાણે બધું કામ પૂરું થયું છે.`,
                              'Kathiyawadi',
                              'Surti'
                            )
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 transition-colors hover:text-amber-300"
                        >
                          <span>Translate</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
