import React from 'react';
import { formatBDT } from '../../../lib/formatters';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';
import {
  buildContactsExportConfig,
  getContactColumns,
  type ContactRow,
} from './contactsListTypes';
import { ContactTableRow } from './ContactTableRow';

interface ContactsTableSectionProps {
  isBn: boolean;
  isLoading: boolean;
  contactType: 'customer' | 'supplier';
  isSupplier: boolean;
  permPrefix: 'customer' | 'supplier';
  contacts: ContactRow[];
  pagedContacts: ContactRow[];
  summary: { totalOpening: number; totalDue: number };
  search: string;
  onSearchChange: (val: string) => void;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  page: number;
  onPageChange: (p: number) => void;
  hiddenCols: string[];
  toggleColumn: (key: string) => void;
  isColVisible: (key: string) => boolean;
  selectedIds: number[];
  setSelectedIds: React.Dispatch<React.SetStateAction<number[]>>;
  onToggleSelect: (id: number) => void;
  onPay: (c: ContactRow) => void;
  onToggleActive: (c: ContactRow) => void;
  onEdit: (c: ContactRow) => void;
  onDelete: (id: number) => void;
}

export function ContactsTableSection({
  isBn,
  isLoading,
  contactType,
  isSupplier,
  permPrefix,
  contacts,
  pagedContacts,
  summary,
  search,
  onSearchChange,
  pageSize,
  onPageSizeChange,
  page,
  onPageChange,
  hiddenCols,
  toggleColumn,
  isColVisible,
  selectedIds,
  setSelectedIds,
  onToggleSelect,
  onPay,
  onToggleActive,
  onEdit,
  onDelete,
}: ContactsTableSectionProps) {
  const contactColumns = getContactColumns(isSupplier, isBn);
  const visibleColCount = 1 + contactColumns.filter((col) => isColVisible(col.key)).length;
  const footerLeadSpan =
    1 + ['contact', 'mobile', ...(!isSupplier ? ['group', 'credit_limit'] : [])].filter(isColVisible).length;
  const footerTailSpan = Math.max(
    0,
    visibleColCount - footerLeadSpan - (isColVisible('opening') ? 1 : 0) - (isColVisible('due') ? 1 : 0)
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={contactColumns}
        hiddenColumns={hiddenCols}
        onToggleColumn={toggleColumn}
        searchPlaceholder={
          isBn ? 'যোগাযোগ আইডি, নাম বা মোবাইল খুঁজুন...' : 'Search ID, name or mobile...'
        }
        exportConfig={buildContactsExportConfig(contactType, isSupplier, isBn, contacts)}
      />

      <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
            <tr>
              <th className="py-3.5 px-3 w-9 no-print">
                <input
                  type="checkbox"
                  checked={contacts.length > 0 && selectedIds.length === contacts.length}
                  onChange={(e) => setSelectedIds(e.target.checked ? contacts.map((c) => c.id) : [])}
                />
              </th>
              {isColVisible('contact') && (
                <th className="py-3.5 px-4 font-bold">
                  {isSupplier ? (isBn ? 'সাপ্লায়ার' : 'Supplier') : isBn ? 'কাস্টমার' : 'Customer'}
                </th>
              )}
              {isColVisible('mobile') && (
                <th className="py-3.5 px-3.5 font-bold">{isBn ? 'যোগাযোগ তথ্য' : 'Contact Info'}</th>
              )}
              {!isSupplier && isColVisible('group') && (
                <th className="py-3.5 px-3.5 font-bold">{isBn ? 'গ্রুপ' : 'Group'}</th>
              )}
              {!isSupplier && isColVisible('credit_limit') && (
                <th className="py-3.5 px-3.5 font-bold">{isBn ? 'ক্রেডিট ও ব্যবহার' : 'Credit & Usage'}</th>
              )}
              {isColVisible('opening') && (
                <th className="py-3.5 px-3.5 font-bold text-right">
                  {isBn ? 'ওপেনিং / অ্যাডভান্স' : 'Opening / Adv.'}
                </th>
              )}
              {isColVisible('due') && (
                <th className="py-3.5 px-3.5 font-bold text-right">
                  {isSupplier
                    ? isBn
                      ? 'অবস্থা ও বাকি'
                      : 'Status & Payable'
                    : isBn
                      ? 'অবস্থা ও বাকি'
                      : 'Status & Due'}
                </th>
              )}
              {isColVisible('tax_number') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'ট্যাক্স নম্বর' : 'Tax No.'}</th>}
              {isColVisible('pay_term') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'পে টার্ম' : 'Pay Term'}</th>}
              {isColVisible('added_on') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'যুক্ত তারিখ' : 'Added On'}</th>}
              {isColVisible('return_due') && <th className="py-3.5 px-3.5 font-bold text-right">{isBn ? 'রিটার্ন বাকি' : 'Return Due'}</th>}
              {Array.from({ length: 10 }, (_, i) => i + 1).map((num) =>
                isColVisible(`cf_${num}`) ? (
                  <th key={num} className="py-3.5 px-3.5 font-bold">CF {num}</th>
                ) : null
              )}
              {isColVisible('actions') && (
                <th className="py-3.5 px-4 font-bold text-right no-print">
                  {isBn ? 'অ্যাকশন' : 'Actions'}
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={visibleColCount} className="py-12 text-center opacity-55">
                  {isBn ? 'তালিকা লোড হচ্ছে...' : 'Loading contacts...'}
                </td>
              </tr>
            ) : pagedContacts.length === 0 ? (
              <tr>
                <td colSpan={visibleColCount} className="py-12 text-center opacity-55">
                  {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No contacts found.'}
                </td>
              </tr>
            ) : (
              pagedContacts.map((c) => (
                <ContactTableRow
                  key={c.id}
                  contact={c}
                  isBn={isBn}
                  isSupplier={isSupplier}
                  permPrefix={permPrefix}
                  selected={selectedIds.includes(c.id)}
                  onToggleSelect={onToggleSelect}
                  isColVisible={isColVisible}
                  onPay={onPay}
                  onToggleActive={onToggleActive}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))
            )}
          </tbody>

          {contacts.length > 0 && (
            <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
              <tr>
                {footerLeadSpan > 0 && (
                  <td colSpan={footerLeadSpan} className="py-3 px-4 text-right opacity-75">
                    {isBn ? 'সর্বমোট (ফিল্টারকৃত):' : 'Total (Filtered):'}
                  </td>
                )}
                {isColVisible('opening') && (
                  <td className="py-3 px-3.5 text-right ss-num">
                    {formatBDT(summary.totalOpening)}
                  </td>
                )}
                {isColVisible('due') && (
                  <td className="py-3 px-3.5 text-right ss-num text-rose-600">
                    {formatBDT(summary.totalDue)}
                  </td>
                )}
                {footerTailSpan > 0 && <td colSpan={footerTailSpan} />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <DataTablePagination
        total={contacts.length}
        page={page}
        pageSize={pageSize}
        onPageChange={onPageChange}
      />
    </div>
  );
}
