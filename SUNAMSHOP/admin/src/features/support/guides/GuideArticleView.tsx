import React from 'react';
import { Search } from 'lucide-react';
import type { Block } from './guideMarkdownParser';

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
  const tokens = text.split(/(\*\*(?:`[^`]+`|[^*])+\*\*|`[^`]+`|\*(?:`[^`]+`|[^*])+\*)/g);
  return tokens.map((tok, idx) => {
    if (!tok) return null;
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      const inner = tok.slice(2, -2);
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {renderInline(inner, query)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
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
          {renderInline(tok.slice(1, -1), query)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{highlightText(tok, query)}</React.Fragment>;
  });
}

interface GuideArticleViewProps {
  qLower: string;
  search: string;
  visibleBlocks: Block[];
  onClearSearch: () => void;
}

export function GuideArticleView({
  qLower,
  search,
  visibleBlocks,
  onClearSearch,
}: GuideArticleViewProps) {
  return (
    <article
      className={`${
        qLower ? 'lg:col-span-12' : 'lg:col-span-9'
      } bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-8 space-y-4 text-slate-700 leading-relaxed`}
    >
      {visibleBlocks.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <Search className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-semibold text-slate-600">কোনো তথ্য খুঁজে পাওয়া যায়নি।</div>
          <button
            type="button"
            onClick={onClearSearch}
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
                      <div className="min-w-0 flex-1">{renderInline(item.text, search)}</div>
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
                      <div className="min-w-0 flex-1">{renderInline(item.text, search)}</div>
                    </li>
                  ))}
                </ol>
              );

            case 'table':
              return (
                <div key={idx} className="overflow-x-auto rounded-xl border border-slate-200 my-2">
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
                        <tr key={ri} className="hover:bg-slate-50/70 transition-colors">
                          {row.map((cell, ci) => (
                            <td key={ci} className="px-3.5 py-2.5 text-slate-700 align-top leading-6">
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
  );
}
