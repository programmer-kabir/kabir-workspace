import type { EmailLogRow } from './emailSettingsTypes';

export function EmailLogsTable({ logs }: { logs: EmailLogRow[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="border-b border-slate-100 px-5 py-3 text-sm font-bold text-slate-800">
        Recent Email Logs ({logs.length})
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[10px] uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Time</th>
              <th className="px-4 py-2.5">Recipient</th>
              <th className="px-4 py-2.5">Event</th>
              <th className="px-4 py-2.5">Subject</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.length ? (
              logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">{l.created_at}</td>
                  <td className="px-4 py-2.5 font-medium">{l.recipient_email}</td>
                  <td className="px-4 py-2.5 font-mono text-[10px] text-slate-600">{l.event_type}</td>
                  <td className="px-4 py-2.5">
                    <div>{l.subject}</div>
                    {l.error_message && (
                      <div className="text-[10px] text-rose-600">{l.error_message}</div>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        l.status === 'sent'
                          ? 'bg-emerald-100 text-emerald-700'
                          : l.status === 'failed'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {l.status}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                  No emails sent yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
