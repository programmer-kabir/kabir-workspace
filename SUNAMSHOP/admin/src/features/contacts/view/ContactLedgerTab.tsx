import type { ComponentType } from 'react';
import { Hash, Mail, MapPin, Phone, Shield, Users, Wallet } from 'lucide-react';
import { formatBDDateTime, formatBDT } from '../../../lib/formatters';
import type { ContactRow } from '../ContactsListPage';
import type { LedgerEntry } from './contactViewTypes';

function ProfileRow({
  icon: Icon,
  label,
  value,
  mono = false,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start gap-2.5 py-1.5 border-b last:border-b-0 border-slate-500/10">
      <Icon className="w-3.5 h-3.5 opacity-50 shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase tracking-wider opacity-55 font-semibold">{label}</div>
        <div className={`font-semibold break-words mt-0.5 ${mono ? 'ss-num' : ''}`}>{value}</div>
      </div>
    </div>
  );
}

interface ContactLedgerTabProps {
  isBn: boolean;
  contact: ContactRow;
  fullAddress: string;
  ledgerStatement: LedgerEntry[];
}

export function ContactLedgerTab({
  isBn,
  contact: c,
  fullAddress,
  ledgerStatement,
}: ContactLedgerTabProps) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start text-xs">
      <div className="xl:col-span-4 rounded-2xl border border-slate-500/15 bg-slate-500/[0.03] p-4 space-y-3">
        <h2 className="text-sm font-bold pb-2 border-b border-slate-500/12">
          {isBn ? 'কন্টাক্ট প্রোফাইল' : 'Contact Details'}
        </h2>
        <div className="space-y-2.5">
          <ProfileRow icon={MapPin} label={isBn ? 'ঠিকানা' : 'Address'} value={fullAddress} />
          <ProfileRow icon={Phone} label={isBn ? 'মোবাইল' : 'Mobile'} value={c.mobile || '—'} mono />
          <ProfileRow icon={Mail} label={isBn ? 'ইমেইল' : 'Email'} value={c.email || '—'} />
          <ProfileRow icon={Hash} label={isBn ? 'ট্যাক্স নম্বর' : 'Tax Number'} value={c.tax_number || '—'} mono />
          <ProfileRow icon={Users} label={isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group'} value={c.customer_group_name || '—'} />
          <ProfileRow
            icon={Shield}
            label="Credit Limit"
            value={c.credit_limit ? formatBDT(Number(c.credit_limit)) : 'No Limit'}
            mono
          />
          <ProfileRow
            icon={Wallet}
            label={isBn ? 'অ্যাডভান্স ব্যালেন্স' : 'Advance Balance'}
            value={formatBDT(Number(c.advance_balance || 0))}
            mono
          />
        </div>
      </div>

      <div className="xl:col-span-8 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold">
              {isBn ? 'অ্যাকাউন্ট লেজার স্টেটমেন্ট (Running Balance)' : 'Account Ledger Statement'}
            </h2>
            <p className="text-[11px] opacity-55">
              {isBn
                ? 'ফাইনাল ইনভয়েস, রিটার্ন ও পেমেন্টের ধারাবাহিক হিসাব'
                : 'Chronological statement of finalized invoices, returns & payments'}
            </p>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-slate-500/10 text-[11px] font-semibold ss-num">
            {ledgerStatement.length} {isBn ? 'এন্ট্রি' : 'entries'}
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ' : 'Date'}</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'বিবরণ' : 'Particulars'}</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স' : 'Ref'}</th>
                <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ডেবিট (+)' : 'Debit'}</th>
                <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ক্রেডিট (-)' : 'Credit'}</th>
                <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ব্যালেন্স' : 'Balance'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {ledgerStatement.map((row) => {
                const dt = row.date ? formatBDDateTime(row.date) : null;
                return (
                  <tr key={row.key} className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors">
                    <td className="py-2.5 px-3.5 whitespace-nowrap ss-num">
                      {dt ? (
                        <>
                          <div className="font-semibold">{dt.date}</div>
                          <div className="text-[11px] opacity-55">{dt.time}</div>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 px-3.5 font-medium">{row.particulars}</td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px]">{row.ref}</code>
                    </td>
                    <td className="py-2.5 px-3.5 text-right ss-num whitespace-nowrap">
                      {row.debit > 0 ? formatBDT(row.debit) : '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-right ss-num whitespace-nowrap text-emerald-600 font-semibold">
                      {row.credit > 0 ? formatBDT(row.credit) : '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-right ss-num whitespace-nowrap font-bold">
                      {formatBDT(row.balance)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
