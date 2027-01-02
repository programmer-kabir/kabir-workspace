import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Command, Search, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';

interface AdminGlobalSearchProps {
  isBn: boolean;
  hasPerm: (p?: string) => boolean;
  searchEntries: { title: string; subtitle: string; to?: string; href?: string }[];
  onClosePalette: () => void;
}

export function AdminGlobalSearch({
  isBn,
  hasPerm,
  searchEntries,
  onClosePalette,
}: AdminGlobalSearchProps) {
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [liveResults, setLiveResults] = useState<
    { title: string; subtitle: string; badge: string; to: string }[]
  >([]);
  const [searchingLive, setSearchingLive] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setSearchOpen(true);
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (ev.key === 'Escape') {
        setSearchOpen(false);
        onClosePalette();
        searchInputRef.current?.blur();
      }
    };
    const onClickOutside = (ev: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(ev.target as Node)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [onClosePalette]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!searchOpen || q.length < 2) {
      setLiveResults([]);
      setSearchingLive(false);
      return;
    }

    let cancelled = false;
    setSearchingLive(true);
    const timer = window.setTimeout(async () => {
      const hits: { title: string; subtitle: string; badge: string; to: string }[] = [];
      const tasks: Promise<void>[] = [];

      if (hasPerm('product.view') || hasPerm('pos.create') || hasPerm('sell.create')) {
        tasks.push(
          apiRequest<{
            items: { product_id: number; product_name: string; sub_sku: string; sell_price_inc_tax: string }[];
          }>(`/products/search?limit=5&q=${encodeURIComponent(q)}`)
            .then((res) => {
              for (const p of res.items ?? []) {
                hits.push({
                  title: p.product_name,
                  subtitle: `SKU: ${p.sub_sku} · ${formatBDT(Number(p.sell_price_inc_tax || 0))}`,
                  badge: isBn ? 'পণ্য' : 'Product',
                  to: hasPerm('product.update') ? `/products/${p.product_id}/edit` : '/products',
                });
              }
            })
            .catch(() => {})
        );
      }

      if (hasPerm('customer.view') || hasPerm('pos.create') || hasPerm('sell.view')) {
        tasks.push(
          apiRequest<{ contacts: { id: number; name: string; mobile: string | null; contact_id: string }[] }>(
            `/contacts/list?type=customer&search=${encodeURIComponent(q)}`
          )
            .then((res) => {
              for (const c of (res.contacts ?? []).slice(0, 4)) {
                hits.push({
                  title: c.name,
                  subtitle: `${c.contact_id}${c.mobile ? ` · ${c.mobile}` : ''}`,
                  badge: isBn ? 'কাস্টমার' : 'Customer',
                  to: `/contacts/customers?details=${c.id}`,
                });
              }
            })
            .catch(() => {})
        );
      }

      if (hasPerm('supplier.view') || hasPerm('purchase.view')) {
        tasks.push(
          apiRequest<{ contacts: { id: number; name: string; mobile: string | null; contact_id: string }[] }>(
            `/contacts/list?type=supplier&search=${encodeURIComponent(q)}`
          )
            .then((res) => {
              for (const s of (res.contacts ?? []).slice(0, 3)) {
                hits.push({
                  title: s.name,
                  subtitle: `${s.contact_id}${s.mobile ? ` · ${s.mobile}` : ''}`,
                  badge: isBn ? 'সাপ্লায়ার' : 'Supplier',
                  to: `/contacts/suppliers?details=${s.id}`,
                });
              }
            })
            .catch(() => {})
        );
      }

      if (hasPerm('sell.view') || hasPerm('pos.view')) {
        tasks.push(
          apiRequest<{ sales: { id: number; invoice_no: string; customer_name: string; final_total: string }[] }>(
            `/sales/list?search=${encodeURIComponent(q)}`
          )
            .then((res) => {
              for (const inv of (res.sales ?? []).slice(0, 4)) {
                hits.push({
                  title: inv.invoice_no || `Sale #${inv.id}`,
                  subtitle: `${inv.customer_name} · ${formatBDT(Number(inv.final_total || 0))}`,
                  badge: isBn ? 'ইনভয়েস' : 'Invoice',
                  to: hasPerm('sell.update') ? `/sells/${inv.id}/edit` : '/sells',
                });
              }
            })
            .catch(() => {})
        );
      }

      await Promise.all(tasks);
      if (!cancelled) {
        setLiveResults(hits);
        setSearchingLive(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, searchOpen, isBn]);

  const qLower = searchQuery.trim().toLowerCase();
  const filteredSearchEntries = !qLower
    ? searchEntries.slice(0, 10)
    : searchEntries
        .filter(
          (e) =>
            e.title.toLowerCase().includes(qLower) ||
            e.subtitle.toLowerCase().includes(qLower) ||
            (e.to ?? '').toLowerCase().includes(qLower)
        )
        .slice(0, 12);

  return (
    <div ref={searchBoxRef} className="relative flex-1 min-w-0 max-w-md lg:max-w-lg">
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
      <input
        ref={searchInputRef}
        type="text"
        name="global_navbar_search"
        aria-label={isBn ? 'যেকোনো কিছু খুঁজুন' : 'Search anything'}
        value={searchQuery}
        onFocus={() => setSearchOpen(true)}
        onChange={(e) => {
          setSearchQuery(e.target.value);
          setSearchOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (liveResults[0]) {
              setSearchOpen(false);
              navigate(liveResults[0].to);
            } else if (filteredSearchEntries[0]) {
              const hit = filteredSearchEntries[0];
              setSearchOpen(false);
              if (hit.to) navigate(hit.to);
              else if (hit.href) window.open(hit.href, '_blank', 'noreferrer');
            }
          }
        }}
        placeholder={
          isBn
            ? 'খুঁজুন — পণ্য, কাস্টমার, ইনভয়েস, বা মেনু...'
            : 'Search products, customers, invoices, or menus...'
        }
        className="w-full pl-9 pr-14 py-2 text-[13px] border border-slate-200 rounded-xl bg-slate-50/90 focus:bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
      />
      {searchQuery ? (
        <button
          type="button"
          onClick={() => {
            setSearchQuery('');
            searchInputRef.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
        >
          <X className="w-4 h-4" />
        </button>
      ) : (
        <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-medium text-slate-400 absolute right-2.5 top-2 pointer-events-none">
          <Command className="w-2.5 h-2.5" />K
        </kbd>
      )}

      {searchOpen && (
        <div className="absolute left-0 right-0 sm:w-[26rem] mt-2 bg-white text-slate-800 rounded-xl border border-slate-200 shadow-2xl max-h-96 overflow-y-auto z-50 divide-y divide-slate-100">
          {searchingLive && (
            <div className="px-3.5 py-2.5 text-xs text-slate-400">
              {isBn
                ? 'পণ্য, কাস্টমার ও ইনভয়েস খোঁজা হচ্ছে...'
                : 'Searching products, customers & invoices...'}
            </div>
          )}

          {liveResults.length > 0 && (
            <div>
              <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50">
                {isBn
                  ? 'ডাটাবেস ফলাফল (পণ্য / কন্টাক্ট / ইনভয়েস)'
                  : 'Database Results (Products / Contacts / Invoices)'}
              </div>
              {liveResults.map((r, i) => (
                <button
                  key={`live-${i}`}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate(r.to);
                  }}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-sky-50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">{r.title}</div>
                    <div className="text-[11px] text-slate-500 truncate">{r.subtitle}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-semibold shrink-0">
                    {r.badge}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50">
              {isBn ? 'মেনু, রিপোর্ট ও সেটিংস' : 'Menus, Reports & Settings'}
            </div>
            {filteredSearchEntries.length === 0 && liveResults.length === 0 && !searchingLive ? (
              <div className="py-6 text-center text-xs text-slate-400">
                {isBn ? 'কোনো মিল পাওয়া যায়নি।' : 'No matching results found.'}
              </div>
            ) : (
              filteredSearchEntries.map((item, idx) => (
                <button
                  key={`nav-${idx}`}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    if (item.to) navigate(item.to);
                    else if (item.href) window.open(item.href, '_blank', 'noreferrer');
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-sky-50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">{item.title}</div>
                    <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
