import { Link } from 'react-router-dom';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';

export type ProfitLossTabKey =
  | 'by_product'
  | 'by_category'
  | 'by_brand'
  | 'by_location'
  | 'by_invoice'
  | 'by_date'
  | 'by_customer'
  | 'by_day';

interface ProfitLossBreakdownRowProps {
  row: Record<string, unknown>;
  rank: number;
  tab: ProfitLossTabKey;
  maxAbsProfit: number;
  isColVisible: (key: string) => boolean;
}

export function ProfitLossBreakdownRow({
  row: r,
  rank,
  tab,
  maxAbsProfit,
  isColVisible,
}: ProfitLossBreakdownRowProps) {
  const qty = Number(r.qty_sold ?? 0);
  const sell = tab === 'by_invoice' ? Number(r.final_total ?? r.total_sell ?? 0) : Number(r.total_sell ?? 0);
  const cost = Number(r.total_cost ?? 0);
  const profit = Number(r.gross_profit ?? 0);
  const marginPct = sell > 0 ? (profit / sell) * 100 : 0;
  const barPct = Math.min(100, Math.max(4, Math.round((Math.abs(profit) / maxAbsProfit) * 100)));
  const dateMeta = tab === 'by_invoice' ? formatBDDateTime(String(r.transaction_date ?? '')) : null;

  return (
    <tr className="hover:bg-slate-500/5 transition-colors">
      <td className="py-3 px-3 text-center ss-num">
        <span
          className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-bold ${
            rank === 1
              ? 'bg-amber-500/18 text-amber-700'
              : rank === 2
                ? 'bg-slate-500/18 text-slate-700'
                : rank === 3
                  ? 'bg-orange-500/15 text-orange-700'
                  : 'bg-slate-500/8 opacity-65'
          }`}
        >
          {rank}
        </span>
      </td>

      {isColVisible('label') && (
        <td className="py-3 px-4">
          {tab === 'by_invoice' ? (
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <code className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-bold">
                  {String(r.invoice_no ?? '-')}
                </code>
                {r.customer_id ? (
                  <Link
                    to={`/contacts/customers?details=${String(r.customer_id)}`}
                    style={{ color: 'var(--ss-accent)' }}
                    className="font-semibold hover:underline"
                  >
                    {String(r.customer_name ?? 'Walk-In Customer')}
                  </Link>
                ) : (
                  <span className="font-semibold">{String(r.customer_name ?? 'Walk-In Customer')}</span>
                )}
              </div>
              {dateMeta && <p className="text-[11px] opacity-55 ss-num">{dateMeta.full}</p>}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {tab === 'by_customer' && r.customer_id ? (
                <Link
                  to={`/contacts/customers?details=${String(r.customer_id)}`}
                  style={{ color: 'var(--ss-accent)' }}
                  className="font-semibold text-[13px] hover:underline"
                >
                  {String(r.label ?? '-')}
                </Link>
              ) : (
                <span className="font-semibold text-[13px]">{String(r.label ?? '-')}</span>
              )}
              {typeof r.sku === 'string' && r.sku && (
                <code className="px-1.5 py-0.2 rounded-md bg-slate-500/10 font-mono text-[10px] font-semibold opacity-75">
                  {r.sku}
                </code>
              )}
            </div>
          )}
        </td>
      )}

      {isColVisible('qty') && (
        <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/8 font-semibold">
            {qty.toLocaleString('en-US', { maximumFractionDigits: 2 })}
          </span>
        </td>
      )}

      {isColVisible('sell') && (
        <td className="py-3 px-3.5 text-right whitespace-nowrap font-semibold ss-num">
          {formatBDT(sell)}
        </td>
      )}

      {isColVisible('cost') && (
        <td className="py-3 px-3.5 text-right whitespace-nowrap opacity-75 ss-num">
          {formatBDT(cost)}
        </td>
      )}

      {isColVisible('margin') && (
        <td className="py-3 px-3.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px] ss-num">
              <span className={`font-bold ${marginPct >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {marginPct.toFixed(1)}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-500/12 overflow-hidden">
              <div
                style={{
                  width: `${barPct}%`,
                  backgroundColor: profit >= 0 ? 'var(--ss-accent)' : '#e11d48',
                }}
                className="h-full rounded-full transition-all"
              />
            </div>
          </div>
        </td>
      )}

      {isColVisible('profit') && (
        <td className="py-3 px-4 text-right whitespace-nowrap ss-num">
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-extrabold border ${
              profit >= 0
                ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
                : 'bg-rose-500/10 text-rose-700 border-rose-500/20'
            }`}
          >
            {formatBDT(profit)}
          </span>
        </td>
      )}
    </tr>
  );
}
