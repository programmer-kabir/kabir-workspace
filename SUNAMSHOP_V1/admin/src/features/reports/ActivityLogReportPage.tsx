import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Activity, Loader2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDDateTime } from '../../lib/formatters';
import {
  DataTablePagination,
  DataTableToolbar,
  exportRowsToCsv,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { SelectField } from '../../components/ui/SelectField';
import { ReportShell } from './ReportLayout';

export function ActivityLogReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [subjectType, setSubjectType] = useState('');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const qs = new URLSearchParams();
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (subjectType) qs.set('subject_type', subjectType);

  const { data, isLoading } = useQuery({
    queryKey: ['report-activity-log', startDate, endDate, subjectType],
    queryFn: () =>
      apiRequest<{
        logs: { id: number; created_at: string; subject_type: string; action: string; user_name: string; description: string }[];
      }>(`/reports/activity-log?${qs.toString()}`),
  });

  const allRows = useMemo(() => data?.logs ?? [], [data]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allRows;
    return allRows.filter(
      (r) =>
        r.action.toLowerCase().includes(q) ||
        r.user_name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.subject_type.toLowerCase().includes(q)
    );
  }, [allRows, search]);

  const pagedRows = paginateRows(filteredRows);

  const columns = [
    { key: 'date', label: isBn ? 'তারিখ ও সময়' : 'Date & Time' },
    { key: 'subject', label: 'Subject Type' },
    { key: 'action', label: isBn ? 'অ্যাকশন' : 'Action' },
    { key: 'user', label: isBn ? 'ব্যবহারকারী' : 'Performed By' },
    { key: 'note', label: isBn ? 'বিবরণ' : 'Description' },
  ];

  return (
    <ReportShell
      title={isBn ? 'অ্যাক্টিভিটি লগ (Activity Log)' : 'Activity Log'}
      subtitle={
        isBn
          ? 'সিস্টেমের সব ইউজার অ্যাকশন ও অডিট ট্রেইল'
          : 'Complete audit log of user actions & system events'
      }
      hideLocation
      startDate={startDate}
      onStartDateChange={(v) => {
        setStartDate(v);
        setPage(1);
      }}
      endDate={endDate}
      onEndDateChange={(v) => {
        setEndDate(v);
        setPage(1);
      }}
      extraFilters={
        <div className="min-w-[180px]">
          <label className="block font-semibold opacity-75 mb-1.5">Subject Type</label>
          <SelectField
            size="sm"
            value={subjectType}
            onChange={(val) => {
              setSubjectType(val);
              setPage(1);
            }}
            searchable={false}
            placeholder={isBn ? 'সব ধরন' : 'All'}
            options={[
              { value: '', label: isBn ? 'সব ধরন' : 'All Subjects' },
              { value: 'App\\User', label: 'User' },
              { value: 'App\\Transaction', label: 'Transaction' },
              { value: 'App\\CashRegister', label: 'CashRegister' },
              { value: 'App\\Product', label: 'Product' },
              { value: 'App\\Business', label: 'Business' },
              { value: 'App\\Contact', label: 'Contact' },
            ]}
          />
        </div>
      }
      onExportCsv={() =>
        exportRowsToCsv(
          'activity-log.csv',
          ['Date', 'Subject Type', 'Action', 'By', 'Note'],
          filteredRows.map((r) => [r.created_at, r.subject_type, r.action, r.user_name, r.description])
        )
      }
    >
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4 text-xs">
        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={isBn ? 'অ্যাকশন, ইউজার বা বিবরণ খুঁজুন...' : 'Search action, user or note...'}
          exportConfig={{
            filename: 'activity-log',
            title: isBn ? 'অ্যাক্টিভিটি লগ' : 'Activity Log',
            headers: ['Date', 'Subject Type', 'Action', 'By', 'Description'],
            rows: filteredRows.map((r) => [
              formatBDDateTime(r.created_at).full,
              r.subject_type,
              r.action,
              r.user_name,
              r.description,
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                {isColVisible('date') && <th className="py-3.5 px-4 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>}
                {isColVisible('subject') && <th className="py-3.5 px-3.5 font-bold">Subject Type</th>}
                {isColVisible('action') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'অ্যাকশন' : 'Action'}</th>}
                {isColVisible('user') && <th className="py-3.5 px-3.5 font-bold">{isBn ? 'ব্যবহারকারী' : 'By'}</th>}
                {isColVisible('note') && <th className="py-3.5 px-4 font-bold">{isBn ? 'বিবরণ' : 'Description'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center opacity-60">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isBn ? 'লোড হচ্ছে...' : 'Loading activity log...'}
                    </span>
                  </td>
                </tr>
              ) : pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো অ্যাক্টিভিটি লগ নেই।' : 'No activity logs found.'}
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => {
                  const dt = formatBDDateTime(r.created_at);
                  return (
                    <tr key={r.id} className="hover:bg-slate-500/5 transition-colors">
                      {isColVisible('date') && (
                        <td className="py-3 px-4 whitespace-nowrap ss-num">
                          <div className="font-semibold">{dt.date}</div>
                          {dt.time && <div className="text-[11px] opacity-55">{dt.time}</div>}
                        </td>
                      )}
                      {isColVisible('subject') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px]">
                            {r.subject_type.replace('App\\', '')}
                          </code>
                        </td>
                      )}
                      {isColVisible('action') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 border border-sky-500/20 text-[10px] font-bold uppercase">
                            <Activity className="w-3 h-3" />
                            {r.action}
                          </span>
                        </td>
                      )}
                      {isColVisible('user') && <td className="py-3 px-3.5 font-semibold whitespace-nowrap">{r.user_name}</td>}
                      {isColVisible('note') && <td className="py-3 px-4">{r.description}</td>}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={filteredRows.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>
    </ReportShell>
  );
}
