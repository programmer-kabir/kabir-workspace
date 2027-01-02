import { getCategoryMeta, type CashClosingRow, type CashLedgerRow } from './cashbookTypes';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function money(n: number): string {
  const abs = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${n < 0 ? '−' : ''}৳ ${abs}`;
}

function printHtmlDocument(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 250);
}

const BASE_CSS = `
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body {
    font-family: 'Hind Siliguri', 'Noto Sans Bengali', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    color: #0f172a;
    margin: 0;
    font-size: 11px;
    line-height: 1.4;
  }
  .hdr {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 2px solid #0f172a;
    padding-bottom: 8px;
    margin-bottom: 12px;
  }
  .brand { font-size: 18px; font-weight: 800; letter-spacing: -0.02em; }
  .sub { font-size: 10.5px; color: #475569; margin-top: 2px; }
  .meta { text-align: right; font-size: 10px; color: #334155; }
  .summary {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
    margin-bottom: 12px;
  }
  .box {
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 7px 8px;
    background: #f8fafc;
  }
  .box-lbl { font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase; }
  .box-val { font-size: 12px; font-weight: 800; margin-top: 2px; font-variant-numeric: tabular-nums; }
  .green { color: #047857; }
  .red { color: #be123c; }
  .blue { color: #1d4ed8; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 9.8px; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  th {
    background: #f1f5f9;
    border: 1px solid #cbd5e1;
    padding: 5px 6px;
    font-weight: 700;
    text-align: left;
    color: #334155;
  }
  td {
    border: 1px solid #e2e8f0;
    padding: 4px 6px;
    vertical-align: top;
  }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .nowrap { white-space: nowrap; }
  .sigs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 28px;
    margin-top: 42px;
    break-inside: avoid;
  }
  .sig-line {
    border-top: 1px solid #334155;
    padding-top: 5px;
    text-align: center;
    font-size: 10px;
    font-weight: 700;
    color: #334155;
  }
  .ftr {
    margin-top: 14px;
    font-size: 9px;
    color: #64748b;
    display: flex;
    justify-content: space-between;
  }
  .badge {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 4px;
    font-size: 9px;
    font-weight: 700;
    border: 1px solid #cbd5e1;
    background: #f1f5f9;
  }
`;

export interface CashStatementPrintArgs {
  businessName: string;
  isBn: boolean;
  periodLabel: string;
  accountLabel: string;
  showRunningBalance: boolean;
  periodSummary?: {
    opening_balance: number;
    cash_in: number;
    cash_out: number;
    net_change: number;
    closing_balance: number;
  };
  rows: CashLedgerRow[];
}

export function printCashStatement(args: CashStatementPrintArgs): void {
  const { businessName, isBn, periodLabel, accountLabel, showRunningBalance, periodSummary, rows } = args;
  const nowStr = new Date().toLocaleString('en-GB');
  const totalIn = rows.reduce((s, r) => (r.approval_status === 'approved' && r.direction === 'in' ? s + r.amount : s), 0);
  const totalOut = rows.reduce((s, r) => (r.approval_status === 'approved' && r.direction === 'out' ? s + r.amount : s), 0);

  const summaryHtml = periodSummary
    ? `
      <div class="summary">
        <div class="box"><div class="box-lbl">${isBn ? 'শুরুতে (Opening)' : 'Opening Balance'}</div><div class="box-val">${esc(money(periodSummary.opening_balance))}</div></div>
        <div class="box"><div class="box-lbl">${isBn ? 'মোট জমা (+ In)' : 'Cash In (+)'}</div><div class="box-val green">+ ${esc(money(periodSummary.cash_in))}</div></div>
        <div class="box"><div class="box-lbl">${isBn ? 'মোট খরচ (− Out)' : 'Cash Out (−)'}</div><div class="box-val red">− ${esc(money(periodSummary.cash_out))}</div></div>
        <div class="box"><div class="box-lbl">${isBn ? 'নেট পরিবর্তন' : 'Net Change'}</div><div class="box-val ${periodSummary.net_change >= 0 ? 'green' : 'red'}">${esc(money(periodSummary.net_change))}</div></div>
        <div class="box"><div class="box-lbl">${isBn ? 'শেষে (Closing)' : 'Closing Balance'}</div><div class="box-val blue">${esc(money(periodSummary.closing_balance))}</div></div>
      </div>`
    : '';

  const bodyRows = rows.length === 0
    ? `<tr><td colspan="${showRunningBalance ? 8 : 7}" style="text-align:center;padding:16px;color:#64748b;">${isBn ? 'কোনো রেকর্ড নেই' : 'No records found'}</td></tr>`
    : rows.map((r) => {
        const cat = getCategoryMeta(r.category, isBn).label;
        const details = [r.party_name, r.source_ref, r.note].filter(Boolean).join(' — ');
        const balCell = showRunningBalance
          ? `<td class="num">${r.running_balance !== null && r.running_balance !== undefined ? esc(money(r.running_balance)) : '—'}</td>`
          : '';
        return `
          <tr>
            <td class="nowrap">${esc(r.entry_date.slice(0, 10))}</td>
            <td class="nowrap">${esc(cat)}</td>
            <td>${esc(details || '—')}</td>
            <td class="nowrap">${esc(r.account_name)}</td>
            <td class="num green">${r.direction === 'in' ? esc(money(r.amount)) : ''}</td>
            <td class="num red">${r.direction === 'out' ? esc(money(r.amount)) : ''}</td>
            ${balCell}
            <td class="nowrap">${esc(r.approval_status.toUpperCase())}</td>
          </tr>`;
      }).join('');

  const html = `<!doctype html>
  <html lang="${isBn ? 'bn' : 'en'}">
  <head><meta charset="utf-8" /><title>${esc(businessName)} — Cash Statement</title><style>${BASE_CSS}</style></head>
  <body>
    <div class="hdr">
      <div>
        <div class="brand">${esc(businessName)}</div>
        <div class="sub">${isBn ? 'ক্যাশ স্টেটমেন্ট রিপোর্ট (Master Cash Statement)' : 'Master Cash Statement Report'}</div>
      </div>
      <div class="meta">
        <div><strong>${isBn ? 'সময়কাল:' : 'Period:'}</strong> ${esc(periodLabel)}</div>
        <div><strong>${isBn ? 'অ্যাকাউন্ট:' : 'Account:'}</strong> ${esc(accountLabel)}</div>
        <div><strong>${isBn ? 'প্রিন্ট:' : 'Printed:'}</strong> ${esc(nowStr)}</div>
      </div>
    </div>
    ${summaryHtml}
    <table>
      <thead>
        <tr>
          <th>${isBn ? 'তারিখ' : 'Date'}</th>
          <th>${isBn ? 'ক্যাটাগরি' : 'Category'}</th>
          <th>${isBn ? 'পার্টি / রেফ / বিবরণ' : 'Party / Ref / Note'}</th>
          <th>${isBn ? 'অ্যাকাউন্ট' : 'Account'}</th>
          <th class="num">${isBn ? 'জমা (In)' : 'In'}</th>
          <th class="num">${isBn ? 'খরচ (Out)' : 'Out'}</th>
          ${showRunningBalance ? `<th class="num">${isBn ? 'ব্যালেন্স' : 'Balance'}</th>` : ''}
          <th>${isBn ? 'স্ট্যাটাস' : 'Status'}</th>
        </tr>
      </thead>
      <tbody>${bodyRows}</tbody>
      <tfoot>
        <tr style="background:#f8fafc;font-weight:800;">
          <td colspan="4" style="text-align:right;">${isBn ? 'তালিকার অনুমোদিত মোট:' : 'Approved Table Totals:'}</td>
          <td class="num green">${esc(money(totalIn))}</td>
          <td class="num red">${esc(money(totalOut))}</td>
          ${showRunningBalance ? `<td class="num">${esc(money(periodSummary?.closing_balance ?? (totalIn - totalOut)))}</td>` : ''}
          <td>${rows.length} ${isBn ? 'টি' : 'rows'}</td>
        </tr>
      </tfoot>
    </table>
    <div class="sigs">
      <div class="sig-line">${isBn ? 'প্রস্তুতকারী (Prepared By)' : 'Prepared By'}</div>
      <div class="sig-line">${isBn ? 'যাচাইকারী (Checked By)' : 'Checked By'}</div>
      <div class="sig-line">${isBn ? 'অনুমোদনকারী (Admin / Authorized)' : 'Approved By (Admin)'}</div>
    </div>
    <div class="ftr">
      <span>${esc(businessName)} ERP — ${isBn ? 'অফিসিয়াল ক্যাশ স্টেটমেন্ট' : 'Official Cash Statement'}</span>
      <span>${esc(nowStr)}</span>
    </div>
  </body></html>`;

  printHtmlDocument(html);
}

const BDT_DENOMS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];

export function printDailyClosingSlip(row: CashClosingRow, businessName: string, isBn: boolean): void {
  const nowStr = new Date().toLocaleString('en-GB');
  const denomEntries = row.denominations
    ? BDT_DENOMS.filter((d) => (row.denominations?.[String(d)] ?? 0) > 0).map((d) => {
        const cnt = row.denominations?.[String(d)] ?? 0;
        return `<tr><td class="nowrap"><strong>৳ ${d}</strong></td><td style="text-align:center;">× ${cnt}</td><td class="num">${esc(money(d * cnt))}</td></tr>`;
      }).join('')
    : '';

  const denomBlock = denomEntries
    ? `
      <div style="margin-top:14px;">
        <div style="font-weight:800;margin-bottom:4px;">${isBn ? 'নোট ব্রেকডাউন (BDT Denomination Breakdown)' : 'BDT Denomination Breakdown'}</div>
        <table>
          <thead><tr><th>${isBn ? 'নোট / কয়েন' : 'Note / Coin'}</th><th style="text-align:center;">${isBn ? 'সংখ্যা' : 'Count'}</th><th class="num">${isBn ? 'মোট' : 'Subtotal'}</th></tr></thead>
          <tbody>${denomEntries}</tbody>
          <tfoot><tr style="background:#f8fafc;font-weight:800;"><td colspan="2">${isBn ? 'সর্বমোট গোনা টাকা' : 'Total Physical Count'}</td><td class="num">${esc(money(row.physical_balance))}</td></tr></tfoot>
        </table>
      </div>`
    : '';

  const html = `<!doctype html>
  <html lang="${isBn ? 'bn' : 'en'}">
  <head><meta charset="utf-8" /><title>Cash Closing Slip — ${esc(row.closing_date)}</title><style>${BASE_CSS}</style></head>
  <body>
    <div class="hdr">
      <div>
        <div class="brand">${esc(businessName)}</div>
        <div class="sub">${isBn ? 'দৈনিক ক্যাশ ক্লোজিং স্লিপ (Daily Cash Closing Slip)' : 'Daily Cash Closing Slip'}</div>
      </div>
      <div class="meta">
        <div><strong>${isBn ? 'তারিখ:' : 'Date:'}</strong> ${esc(row.closing_date)}</div>
        <div><strong>${isBn ? 'অ্যাকাউন্ট:' : 'Account:'}</strong> ${esc(row.account_name)}</div>
        <div><span class="badge">${esc(row.status.toUpperCase())}</span></div>
      </div>
    </div>
    <div class="summary" style="grid-template-columns: repeat(3, 1fr);">
      <div class="box"><div class="box-lbl">${isBn ? 'সিস্টেম ব্যালেন্স' : 'System Balance'}</div><div class="box-val">${esc(money(row.system_balance))}</div></div>
      <div class="box"><div class="box-lbl">${isBn ? 'হাতে গোনা আসল টাকা' : 'Physical Cash Count'}</div><div class="box-val blue">${esc(money(row.physical_balance))}</div></div>
      <div class="box"><div class="box-lbl">${isBn ? 'কম / বেশি (Variance)' : 'Variance'}</div><div class="box-val ${Math.abs(row.variance) < 0.01 ? 'green' : 'red'}">${row.variance > 0 ? '+' : ''}${esc(money(row.variance))}</div></div>
    </div>
    ${denomBlock}
    <table style="margin-top:14px;">
      <tbody>
        <tr><th style="width:28%;">${isBn ? 'জমাদানকারী (Submitted By)' : 'Submitted By'}</th><td>${esc(row.submitted_by_name ?? '—')}</td></tr>
        <tr><th>${isBn ? 'অনুমোদনকারী (Approved By)' : 'Approved By'}</th><td>${esc(row.approved_by_name ?? '—')} ${row.approved_at ? `(${esc(row.approved_at)})` : ''}</td></tr>
        <tr><th>${isBn ? 'নোট / অডিট মন্তব্য' : 'Note / Audit Trail'}</th><td>${esc(row.note ?? '—')}</td></tr>
      </tbody>
    </table>
    <div class="sigs">
      <div class="sig-line">${isBn ? 'ক্যাশিয়ার (Cashier)' : 'Cashier / Prepared By'}</div>
      <div class="sig-line">${isBn ? 'ম্যানেজার (Checked By)' : 'Manager / Checked By'}</div>
      <div class="sig-line">${isBn ? 'অ্যাডমিন (Approved By)' : 'Admin / Approved By'}</div>
    </div>
    <div class="ftr">
      <span>${esc(businessName)} ERP — ${isBn ? 'ক্লোজিং স্লিপ #' : 'Closing Slip #'}${row.id}</span>
      <span>${esc(nowStr)}</span>
    </div>
  </body></html>`;

  printHtmlDocument(html);
}
