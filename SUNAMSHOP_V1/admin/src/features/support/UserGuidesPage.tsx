import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import adminGuideMd from './guides/admin-guide.md?raw';
import userGuideMd from './guides/user-guide.md?raw';
import {
  blockMatchesQuery,
  parseMarkdown,
  type Block,
  type GuideKey,
} from './guides/guideMarkdownParser';
import { GuideHeaderBanner } from './guides/GuideHeaderBanner';
import { GuideArticleView } from './guides/GuideArticleView';

export function UserGuidesPage() {
  const [activeGuide, setActiveGuide] = useState<GuideKey>('admin');
  const [search, setSearch] = useState('');
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  const parsed = useMemo(() => {
    return parseMarkdown(activeGuide === 'admin' ? adminGuideMd : userGuideMd);
  }, [activeGuide]);

  const qLower = search.trim().toLowerCase();

  const visibleBlocks = useMemo(() => {
    if (!qLower) return parsed.blocks;
    const out: Block[] = [];
    for (const b of parsed.blocks) {
      if (b.type === 'heading') {
        if (blockMatchesQuery(b, qLower)) out.push(b);
      } else if (blockMatchesQuery(b, qLower)) {
        out.push(b);
      }
    }
    return out;
  }, [parsed.blocks, qLower]);

  const matchCount = qLower
    ? visibleBlocks.filter((b) => b.type !== 'hr').length
    : 0;

  const scrollToSection = (id: string) => {
    setMobileTocOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-4">
      <GuideHeaderBanner
        activeGuide={activeGuide}
        onSelectGuide={(g) => {
          setActiveGuide(g);
          setSearch('');
        }}
        search={search}
        onSearchChange={setSearch}
        qLower={qLower}
        matchCount={matchCount}
      />

      {!qLower && parsed.toc.length > 0 && (
        <div className="no-print lg:hidden bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setMobileTocOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-bold text-slate-800"
          >
            <span>সূচিপত্র (যেকোনো অংশে যান)</span>
            {mobileTocOpen ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>
          {mobileTocOpen && (
            <div className="border-t border-slate-100 max-h-64 overflow-y-auto p-2 space-y-0.5">
              {parsed.toc.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`w-full text-left rounded-lg px-3 py-1.5 text-xs transition-colors hover:bg-indigo-50 hover:text-indigo-700 ${
                    item.level === 2
                      ? 'font-bold text-slate-800'
                      : 'pl-6 text-slate-600'
                  }`}
                >
                  {item.text}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {!qLower && (
          <aside className="no-print hidden lg:block lg:col-span-3 sticky top-20">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3.5 max-h-[calc(100vh-7rem)] overflow-y-auto">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2.5 pb-2 border-b border-slate-100 mb-2">
                সূচিপত্র
              </div>
              <nav className="space-y-0.5">
                {parsed.toc.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className={`w-full text-left rounded-lg px-2.5 py-1.5 text-xs leading-snug transition-colors hover:bg-indigo-50 hover:text-indigo-700 ${
                      item.level === 2
                        ? 'font-bold text-slate-800 mt-1'
                        : 'pl-5 font-medium text-slate-500'
                    }`}
                  >
                    {item.text}
                  </button>
                ))}
              </nav>
            </div>
          </aside>
        )}

        <GuideArticleView
          qLower={qLower}
          search={search}
          visibleBlocks={visibleBlocks}
          onClearSearch={() => setSearch('')}
        />
      </div>
    </div>
  );
}
