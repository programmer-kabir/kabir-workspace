import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Mail, Save, XCircle } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { EmailLogRow, EmailSettingsData } from './email/emailSettingsTypes';
import { EmailTestCard } from './email/EmailTestCard';
import { EmailLogsTable } from './email/EmailLogsTable';

export function EmailSettingsPage() {
  const qc = useQueryClient();
  const [isEnabled, setIsEnabled] = useState(true);
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState('465');
  const [encryption, setEncryption] = useState<'ssl' | 'tls' | 'none'>('ssl');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [fromName, setFromName] = useState('');
  const [fromEmail, setFromEmail] = useState('');
  const [portalUrl, setPortalUrl] = useState('http://localhost:5174');
  const [testEmail, setTestEmail] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-email-settings'],
    queryFn: () =>
      apiRequest<{ settings: EmailSettingsData; logs: EmailLogRow[] }>('/settings/email.php'),
  });

  useEffect(() => {
    const s = data?.settings;
    if (!s) return;
    setIsEnabled(s.is_enabled);
    setSmtpHost(s.smtp_host);
    setSmtpPort(String(s.smtp_port));
    setEncryption(s.smtp_encryption);
    setSmtpUser(s.smtp_user);
    setFromName(s.from_name);
    setFromEmail(s.from_email);
    setPortalUrl(s.portal_url);
    if (!testEmail && s.smtp_user) {
      setTestEmail(s.smtp_user);
    }
  }, [data?.settings]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ message: string }>('/settings/email.php', {
        method: 'POST',
        body: JSON.stringify({
          action: 'save',
          is_enabled: isEnabled,
          smtp_host: smtpHost,
          smtp_port: Number(smtpPort || 465),
          smtp_encryption: encryption,
          smtp_user: smtpUser,
          smtp_pass: smtpPass,
          from_name: fromName,
          from_email: fromEmail,
          portal_url: portalUrl,
        }),
      }),
    onSuccess: (res) => {
      setSmtpPass('');
      setFeedback({ type: 'ok', text: res.message });
      qc.invalidateQueries({ queryKey: ['admin-email-settings'] });
    },
    onError: (err) => {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Save failed.' });
    },
  });

  const testMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ message: string }>('/settings/email.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'test', test_email: testEmail }),
      }),
    onSuccess: (res) => {
      setFeedback({ type: 'ok', text: res.message });
      qc.invalidateQueries({ queryKey: ['admin-email-settings'] });
    },
    onError: (err) => {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Test send failed.' });
      qc.invalidateQueries({ queryKey: ['admin-email-settings'] });
    },
  });

  if (isLoading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">Loading Email / SMTP settings...</div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Email & Gmail SMTP Settings</h1>
            <p className="text-xs text-slate-500">
              Waitlist, পেমেন্ট কনফার্মেশন, কাস্টমার অ্যাকাউন্ট ও ইনভয়েস রসিদ অটোমেটিক ইমেইলে পাঠানোর সেটিংস।
            </p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800">
          <input
            type="checkbox"
            checked={isEnabled}
            onChange={(e) => setIsEnabled(e.target.checked)}
            className="h-4 w-4 accent-indigo-600"
          />
          {isEnabled ? 'Auto Email Enabled' : 'Auto Email Disabled'}
        </label>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-slate-700">SMTP Host</label>
              <input
                type="text"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Port</label>
              <input
                type="number"
                value={smtpPort}
                onChange={(e) => setSmtpPort(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Encryption</label>
              <select
                value={encryption}
                onChange={(e) => setEncryption(e.target.value as 'ssl' | 'tls' | 'none')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <option value="ssl">SSL (Port 465)</option>
                <option value="tls">TLS (Port 587)</option>
                <option value="none">None</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">From Name</label>
              <input
                type="text"
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Gmail / SMTP Username</label>
              <input
                type="email"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                App Password{' '}
                {data?.settings.has_password && (
                  <span className="font-mono text-[10px] font-normal text-emerald-700">
                    (Saved: {data.settings.password_masked})
                  </span>
                )}
              </label>
              <input
                type="password"
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
                placeholder="Leave blank to keep existing"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">From Email</label>
              <input
                type="email"
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                User Portal URL (for email buttons)
              </label>
              <input
                type="text"
                value={portalUrl}
                onChange={(e) => setPortalUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saveMutation.isPending ? 'Saving...' : 'Save Email Settings'}
            </button>
          </div>
        </div>

        <EmailTestCard
          testEmail={testEmail}
          setTestEmail={setTestEmail}
          isPending={testMutation.isPending}
          onSendTest={() => testMutation.mutate()}
        />
      </div>

      <EmailLogsTable logs={data?.logs ?? []} />
    </div>
  );
}
