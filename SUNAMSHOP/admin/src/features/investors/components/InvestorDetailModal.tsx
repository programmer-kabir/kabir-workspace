import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api';
import { formatBDDateTime } from '../../../lib/formatters';
import { Modal } from '../../../components/ui/Modal';
import type { AuditLogItem, InvestorRow, NoteItem } from '../types';
import { InvestorDetailNotesSection } from './InvestorDetailNotesSection';
import { AuthDocImage, InfoCard } from './InvestorMedia';

interface InvestorDetailModalProps {
  detailRow: InvestorRow | null;
  isBn: boolean;
  onClose: () => void;
  onError: (msg: string) => void;
}

export function InvestorDetailModal({
  detailRow,
  isBn,
  onClose,
  onError,
}: InvestorDetailModalProps) {
  const { data: notesRes, isLoading: notesLoading } = useQuery({
    queryKey: ['admin-investor-notes', detailRow?.id],
    queryFn: () =>
      apiRequest<{
        investor: InvestorRow;
        notes: NoteItem[];
        audit_logs?: AuditLogItem[];
      }>(`/investors/notes?investor_id=${detailRow?.id}`),
    enabled: Boolean(detailRow?.id),
  });

  return (
    <Modal
      open={Boolean(detailRow)}
      onClose={onClose}
      title={
        detailRow
          ? `${detailRow.slot_code ? `[${detailRow.slot_code}] ` : ''}${detailRow.full_name}`
          : ''
      }
      maxWidth="max-w-3xl"
    >
      {detailRow && (
        <div className="space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <InfoCard label={isBn ? 'মোবাইল' : 'Phone'} value={detailRow.phone} />
            <InfoCard
              label={isBn ? 'পিতা/স্বামী' : 'Guardian'}
              value={detailRow.guardian_name || '—'}
            />
            <InfoCard label="NID" value={detailRow.nid_number || '—'} />
            <InfoCard
              label={isBn ? 'নমিনি' : 'Nominee'}
              value={
                detailRow.nominee_name
                  ? `${detailRow.nominee_name} (${detailRow.nominee_relation})`
                  : '—'
              }
            />
            <InfoCard
              label={isBn ? 'পেমেন্ট ও TX' : 'Payment'}
              value={
                detailRow.transaction_id || detailRow.payment_method
                  ? `${detailRow.payment_method ?? ''}${detailRow.payment_bank_name ? ` (${detailRow.payment_bank_name})` : ''} · ${detailRow.transaction_id ?? ''}`
                  : '—'
              }
            />
            <InfoCard
              label={isBn ? 'অ্যাপ্রুভাল তারিখ' : 'Approved At'}
              value={detailRow.approved_at ? formatBDDateTime(detailRow.approved_at).full : '—'}
            />
            <div className="sm:col-span-3">
              <InfoCard label={isBn ? 'ঠিকানা' : 'Address'} value={detailRow.address} />
            </div>
          </div>

          {(detailRow.has_investor_photo ||
            detailRow.has_nid_front ||
            detailRow.has_nid_back ||
            detailRow.has_slip ||
            detailRow.has_signature) && (
            <div className="space-y-2 pt-3 border-t border-slate-500/15">
              <div className="font-bold text-slate-800">
                {isBn ? 'সংযুক্ত ডকুমেন্ট ও ছবি' : 'Uploaded KYC Documents & Photo'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {detailRow.has_investor_photo && (
                  <AuthDocImage
                    investorId={detailRow.id}
                    docType="investor_photo"
                    label={isBn ? 'ইনভেস্টরের ছবি' : 'Investor Photo'}
                  />
                )}
                {detailRow.has_nid_front && (
                  <AuthDocImage investorId={detailRow.id} docType="nid_front" label="NID Front" />
                )}
                {detailRow.has_nid_back && (
                  <AuthDocImage investorId={detailRow.id} docType="nid_back" label="NID Back" />
                )}
                {detailRow.has_slip && (
                  <AuthDocImage
                    investorId={detailRow.id}
                    docType="slip"
                    label={isBn ? 'পেমেন্ট স্লিপ' : 'Payment Slip'}
                  />
                )}
                {detailRow.has_signature && (
                  <AuthDocImage
                    investorId={detailRow.id}
                    docType="signature"
                    label={isBn ? 'স্বাক্ষর' : 'Digital Signature'}
                  />
                )}
              </div>
            </div>
          )}

          <InvestorDetailNotesSection
            investorId={detailRow.id}
            notesCount={notesRes?.notes?.length ?? detailRow.notes_count}
            notes={notesRes?.notes ?? []}
            notesLoading={notesLoading}
            isBn={isBn}
            onError={onError}
          />

          <div className="space-y-2 pt-3 border-t border-slate-500/15">
            <div className="font-bold text-slate-800">
              {isBn ? 'এডিট ও অ্যাক্টিভিটি হিস্ট্রি (Audit History)' : 'Edit & Audit History'}
            </div>
            <div className="max-h-52 overflow-y-auto space-y-2">
              {(notesRes?.audit_logs ?? []).length === 0 ? (
                <div className="text-center py-3 text-slate-400">
                  {isBn ? 'কোনো এডিট হিস্ট্রি নেই।' : 'No audit history yet.'}
                </div>
              ) : (
                (notesRes?.audit_logs ?? []).map((log) => {
                  const changes = log.parsed_details?.changes ?? {};
                  const entries = Object.entries(changes);
                  return (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-800">
                          {log.action.replace(/_/g, ' ').toUpperCase()} — {log.admin_name}
                        </span>
                        <span>{formatBDDateTime(log.created_at).full}</span>
                      </div>
                      {entries.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1 border-t border-slate-200/70">
                          {entries.map(([field, diff]) => (
                            <div key={field} className="text-[11px]">
                              <span className="font-semibold text-slate-700">{field}:</span>{' '}
                              <span className="text-rose-600 line-through">{diff.old}</span>{' '}
                              <span className="text-slate-400">→</span>{' '}
                              <span className="font-semibold text-emerald-700">{diff.new}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
