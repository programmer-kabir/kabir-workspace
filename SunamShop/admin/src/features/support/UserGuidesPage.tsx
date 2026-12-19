import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Printer,
  Search,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import adminGuideMd from './guides/admin-guide.md?raw';
import userGuideMd from './guides/user-guide.md?raw';

type GuideKey = 'admin' | 'user';

interface TocItem {
  id: string;
  level: 2 | 3;
  text: string;
}

type Block =
  | { type: 'heading'; level: number; text: string; id: string }
  | { type: 'paragraph'; text: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'hr' }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'ul'; items: { indent: number; text: string }[] }
  | { type: 'ol'; items: { num: string; text: string }[] };

function slugifyHeading(text: string, index: number): string {
  const clean = text
    .replace(/[`*_~]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return clean ? `sec-${index}-${clean}` : `sec-${index}`;
}

function parseTableCells(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = parseTableCells(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseMarkdown(md: string): { blocks: Block[]; toc: TocItem[] } {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  const toc: TocItem[] = [];
  let i = 0;
  let headingIdx = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2].trim();
      headingIdx++;
      const id = slugifyHeading(text, headingIdx);
      blocks.push({ type: 'heading', level, text, id });
      if (level === 2 || level === 3) {
        toc.push({ id, level, text: text.replace(/`/g, '') });
      }
      i++;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', lines: qLines });
      continue;
    }

    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    if (/^(\s*)[-*]\s+/.test(raw)) {
      const items: { indent: number; text: string }[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)[-*]\s+(.+)$/);
        if (!m) break;
        items.push({ indent: m[1].length, text: m[2].trim() });
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: { num: string; text: string }[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(/^(\d+)[.)]\s+(.+)$/);
        if (!m) break;
        items.push({ num: m[1], text: m[2].trim() });
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    const paraLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const next = lines[i];
      const nt = next.trim();
      if (
        !nt ||
        /^---+$/.test(nt) ||
        /^#{1,4}\s+/.test(nt) ||
        nt.startsWith('>') ||
        /^(\s*)[-*]\s+/.test(next) ||
        /^\d+[.)]\s+/.test(nt) ||
        (nt.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(nt);
      i++;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return { blocks, toc };
}

function highlightText(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={idx} className="rounded bg-amber-200/90 px-0.5 text-slate-900">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

function renderInline(text: string, query: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      const inner = tok.slice(2, -2);
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {renderInline(inner, query)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded-md bg-slate-100 border border-slate-200/80 px-1.5 py-0.5 text-[0.9em] font-semibold text-indigo-700"
        >
          {highlightText(tok.slice(1, -1), query)}
        </code>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em key={idx} className="italic text-slate-600">
          {highlightText(tok.slice(1, -1), query)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{highlightText(tok, query)}</React.Fragment>;
  });
}

function blockMatchesQuery(block: Block, qLower: string): boolean {
  if (!qLower) return true;
  if (block.type === 'hr') return false;
  if (block.type === 'heading' || block.type === 'paragraph') {
    return block.text.toLowerCase().includes(qLower);
  }
  if (block.type === 'blockquote') {
    return block.lines.some((l) => l.toLowerCase().includes(qLower));
  }
  if (block.type === 'ul') {
    return block.items.some((it) => it.text.toLowerCase().includes(qLower));
  }
  if (block.type === 'ol') {
    return block.items.some((it) => it.text.toLowerCase().includes(qLower));
  }
  if (block.type === 'table') {
    return (
      block.headers.some((h) => h.toLowerCase().includes(qLower)) ||
      block.rows.some((r) => r.some((c) => c.toLowerCase().includes(qLower)))
    );
  }
  return false;
}

export function UserGuidesPage() {
  const [activeGuide, setActiveGuide] = useState<GuideKey>('admin');
  const [search, setSearch] = useState('');
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  const parsed = useMemo(() => {
    return parseMarkdown(activeGuide === 'admin' ? adminGuideMd : userGuideMd);
  }, [activeGuide]);

  const qLower = search.trim().toLowerCase();

  // When searching, keep only sections/headings + matching blocks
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
      {/* Header Banner & Guide Switcher */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                সহজ ইউজার গাইড (User Guides)
              </h1>
              <p className="text-xs text-slate-500">
                অ্যাডমিন ও ইউজার পোর্টাল চালানোর সম্পূর্ণ সহজ বাংলা নির্দেশিকা — যেকোনো সময় এখান থেকেই পড়ুন ও প্রিন্ট করুন।
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-bold shadow-xs transition-colors shrink-0"
          >
            <Printer className="w-4 h-4" />
            <span>প্রিন্ট / PDF</span>
          </button>
        </div>

        {/* 2 Big Friendly Guide Tabs + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:max-w-xl w-full">
            <button
              type="button"
              onClick={() => {
                setActiveGuide('admin');
                setSearch('');
              }}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
                activeGuide === 'admin'
                  ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/15 shadow-xs'
                  : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  activeGuide === 'admin'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-slate-500 border border-slate-200'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div
                  className={`text-sm font-bold truncate ${
                    activeGuide === 'admin' ? 'text-indigo-900' : 'text-slate-800'
                  }`}
                >
                  অ্যাডমিন পোর্টাল গাইড
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  দোকান, স্টক, বিক্রয়, ইনভেস্টর ও সেটিংস
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveGuide('user');
                setSearch('');
              }}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
                activeGuide === 'user'
                  ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/15 shadow-xs'
                  : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  activeGuide === 'user'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white text-slate-500 border border-slate-200'
                }`}
              >
                <Smartphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div
                  className={`text-sm font-bold truncate ${
                    activeGuide === 'user' ? 'text-emerald-900' : 'text-slate-800'
                  }`}
                >
                  ইউজার পোর্টাল গাইড
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  কাস্টমার ও ইনভেস্টরদের ব্যবহার বিধি
                </div>
              </div>
            </button>
          </div>

          <div className="relative flex-1 lg:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="গাইডের ভেতরে খুঁজুন (যেমন: POS, ইনভেস্টর)..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-9 pr-8 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-2 p-0.5 rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {qLower && (
          <div className="text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-2">
            &ldquo;{search}&rdquo; লিখে <strong>{matchCount}টি</strong> প্রাসঙ্গিক অংশ পাওয়া গেছে।
          </div>
        )}
      </div>

      {/* Mobile Collapsible Table of Contents */}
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

      {/* Main Content Grid: Sticky ToC + Clean Article */}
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

        <article
          className={`${
            qLower ? 'lg:col-span-12' : 'lg:col-span-9'
          } bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-8 space-y-4 text-slate-700 leading-relaxed`}
        >
          {visibleBlocks.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Search className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-semibold text-slate-600">
                কোনো তথ্য খুঁজে পাওয়া যায়নি।
              </div>
              <button
                type="button"
                onClick={() => setSearch('')}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                সার্চ মুছে সব দেখুন
              </button>
            </div>
          ) : (
            visibleBlocks.map((block, idx) => {
              switch (block.type) {
                case 'hr':
                  return <hr key={idx} className="border-slate-200/80 my-6" />;

                case 'heading':
                  if (block.level === 1) {
                    return (
                      <h1
                        key={idx}
                        id={block.id}
                        className="text-xl sm:text-2xl font-extrabold text-slate-900 pb-3 border-b border-slate-200 scroll-mt-24"
                      >
                        {renderInline(block.text, search)}
                      </h1>
                    );
                  }
                  if (block.level === 2) {
                    return (
                      <h2
                        key={idx}
                        id={block.id}
                        className="text-lg font-extrabold text-indigo-900 pt-3 flex items-center gap-2 scroll-mt-24"
                      >
                        <span className="w-1.5 h-5 rounded-full bg-indigo-500 shrink-0" />
                        <span>{renderInline(block.text, search)}</span>
                      </h2>
                    );
                  }
                  if (block.level === 3) {
                    return (
                      <h3
                        key={idx}
                        id={block.id}
                        className="text-[15px] font-bold text-slate-900 pt-2 scroll-mt-24"
                      >
                        {renderInline(block.text, search)}
                      </h3>
                    );
                  }
                  return (
                    <h4
                      key={idx}
                      id={block.id}
                      className="text-sm font-bold text-slate-800 pt-1 scroll-mt-24"
                    >
                      {renderInline(block.text, search)}
                    </h4>
                  );

                case 'paragraph':
                  return (
                    <p key={idx} className="text-[13.5px] sm:text-sm text-slate-700 leading-7">
                      {renderInline(block.text, search)}
                    </p>
                  );

                case 'blockquote':
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-[13px] text-amber-950 space-y-1"
                    >
                      {block.lines.map((line, li) => (
                        <div key={li}>{renderInline(line, search)}</div>
                      ))}
                    </div>
                  );

                case 'ul':
                  return (
                    <ul key={idx} className="space-y-1.5 text-[13.5px] sm:text-sm">
                      {block.items.map((item, ii) => (
                        <li
                          key={ii}
                          style={{ marginLeft: `${Math.min(item.indent, 6) * 8}px` }}
                          className="flex items-start gap-2.5 leading-7"
                        >
                          <span
                            className={`mt-2.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                              item.indent > 0 ? 'bg-slate-400' : 'bg-indigo-500'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            {renderInline(item.text, search)}
                          </div>
                        </li>
                      ))}
                    </ul>
                  );

                case 'ol':
                  return (
                    <ol key={idx} className="space-y-2 text-[13.5px] sm:text-sm">
                      {block.items.map((item, ii) => (
                        <li key={ii} className="flex items-start gap-2.5 leading-7">
                          <span className="mt-1 inline-flex w-5 h-5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80 items-center justify-center text-[11px] font-bold shrink-0">
                            {item.num}
                          </span>
                          <div className="min-w-0 flex-1">
                            {renderInline(item.text, search)}
                          </div>
                        </li>
                      ))}
                    </ol>
                  );

                case 'table':
                  return (
                    <div
                      key={idx}
                      className="overflow-x-auto rounded-xl border border-slate-200 my-2"
                    >
                      <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
                        <thead>
                          <tr className="bg-slate-100/90 border-b border-slate-200">
                            {block.headers.map((h, hi) => (
                              <th
                                key={hi}
                                className="px-3.5 py-2.5 font-bold text-slate-800 whitespace-nowrap"
                              >
                                {renderInline(h, search)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {block.rows.map((row, ri) => (
                            <tr
                              key={ri}
                              className="hover:bg-slate-50/70 transition-colors"
                            >
                              {row.map((cell, ci) => (
                                <td
                                  key={ci}
                                  className="px-3.5 py-2.5 text-slate-700 align-top leading-6"
                                >
                                  {renderInline(cell, search)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );

                default:
                  return null;
              }
            })
          )}
        </article>
      </div>
    </div>
  );
}
