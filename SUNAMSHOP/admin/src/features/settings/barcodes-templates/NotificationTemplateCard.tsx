import { useState } from 'react';
import { Mail, MessageCircle, MessageSquare, Tag, Truck, Users } from 'lucide-react';
import type { NotificationTemplateItem } from './barcodesTemplatesTypes';

interface NotificationTemplateCardProps {
  isBn: boolean;
  variant: 'customer' | 'supplier';
  title: string;
  subtitle: string;
  tabList: readonly (readonly [string, string, readonly string[]])[];
  activeKey: string;
  setActiveKey: (k: string) => void;
  templates: Record<string, NotificationTemplateItem>;
  onUpdate: (key: string, patch: Partial<NotificationTemplateItem>) => void;
}

type ChannelKey = 'sms' | 'email' | 'whatsapp';

export function NotificationTemplateCard({
  isBn,
  variant,
  title,
  subtitle,
  tabList,
  activeKey,
  setActiveKey,
  templates,
  onUpdate,
}: NotificationTemplateCardProps) {
  const [channel, setChannel] = useState<ChannelKey>('sms');
  const activeMeta = tabList.find(([k]) => k === activeKey) ?? tabList[0];
  const current = templates[activeKey] ?? {
    template_for: activeKey,
    sms_body: '',
    auto_send_sms: 0,
    auto_send_authority: 0,
    authority_numbers: '',
    email_subject: '',
    email_body: '',
    cc: '',
    bcc: '',
    auto_send_email: 0,
    whatsapp_body: '',
    auto_send_whatsapp: 0,
  };
  const Icon = variant === 'customer' ? Users : Truck;

  const insertTag = (tag: string) => {
    if (channel === 'email') {
      onUpdate(activeKey, { email_body: `${current.email_body ?? ''} ${tag}`.trim() });
    } else if (channel === 'whatsapp') {
      onUpdate(activeKey, { whatsapp_body: `${current.whatsapp_body ?? ''} ${tag}`.trim() });
    } else {
      onUpdate(activeKey, { sms_body: `${current.sms_body} ${tag}`.trim() });
    }
  };

  const activeTextLen =
    channel === 'email'
      ? (current.email_body ?? '').length
      : channel === 'whatsapp'
        ? (current.whatsapp_body ?? '').length
        : current.sms_body.length;

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Icon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">{title}</h2>
            <p className="text-[11px] text-slate-500">{subtitle}</p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-slate-500/8 text-slate-600 text-[11px] font-medium">
          {activeTextLen} {isBn ? 'অক্ষর' : 'chars'}
        </span>
      </div>

      {/* Template Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-500/8 p-1">
        {tabList.map(([k, label]) => {
          const active = activeKey === k;
          const hasAuto = Boolean(
            templates[k]?.auto_send_sms ||
              templates[k]?.auto_send_email ||
              templates[k]?.auto_send_whatsapp
          );
          return (
            <button
              key={k}
              type="button"
              onClick={() => setActiveKey(k)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                active ? 'shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              style={
                active
                  ? {
                      backgroundColor: 'var(--ss-accent)',
                      color: 'var(--ss-sidebar-active-text)',
                    }
                  : undefined
              }
            >
              {hasAuto && (
                <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-white' : 'bg-emerald-500'}`} />
              )}
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Channel Switcher: SMS / Email / WhatsApp */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['sms', 'SMS', MessageSquare, Boolean(current.auto_send_sms)],
            ['email', 'Email', Mail, Boolean(current.auto_send_email)],
            ['whatsapp', 'WhatsApp', MessageCircle, Boolean(current.auto_send_whatsapp)],
          ] as const
        ).map(([ck, label, CIcon, autoOn]) => {
          const active = channel === ck;
          return (
            <button
              key={ck}
              type="button"
              onClick={() => setChannel(ck)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                active
                  ? 'border-sky-600 bg-sky-50 text-sky-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <CIcon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {autoOn && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
            </button>
          );
        })}
      </div>

      {/* Tag Insertion Strip */}
      <div className="rounded-xl bg-slate-500/5 border border-slate-500/12 px-3 py-2.5 flex flex-wrap gap-1.5 items-center">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 mr-1">
          <Tag className="w-3 h-3" />
          {isBn ? 'ট্যাগ যোগ করুন:' : 'Available Tags:'}
        </span>
        {activeMeta[2].map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => insertTag(tag)}
            className="px-2 py-0.5 rounded-md bg-white text-sky-700 border border-sky-500/25 hover:bg-sky-500/10 font-mono text-[11px] font-medium transition cursor-pointer"
          >
            + {tag}
          </button>
        ))}
      </div>

      {channel === 'sms' && (
        <>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">SMS Body</label>
            <textarea
              rows={3}
              value={current.sms_body}
              onChange={(e) => onUpdate(activeKey, { sms_body: e.target.value })}
              placeholder={isBn ? 'এখানে অটোমেটিক SMS বার্তা লিখুন...' : 'Write your automated SMS message...'}
              className="w-full px-3.5 py-2.5 border border-slate-500/20 rounded-xl bg-white text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div className="flex flex-wrap gap-3 items-center pt-1">
            <label
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 cursor-pointer transition ${
                current.auto_send_sms
                  ? 'border-emerald-500/40 bg-emerald-500/8 text-slate-900 font-semibold'
                  : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
              }`}
            >
              <input
                type="checkbox"
                checked={Boolean(current.auto_send_sms)}
                onChange={(e) => onUpdate(activeKey, { auto_send_sms: e.target.checked ? 1 : 0 })}
                className="rounded border-slate-300 accent-emerald-600"
              />
              <span>Auto SMS to {variant === 'customer' ? 'customer' : 'supplier'}</span>
            </label>

            <label
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 cursor-pointer transition ${
                current.auto_send_authority
                  ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                  : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
              }`}
            >
              <input
                type="checkbox"
                checked={Boolean(current.auto_send_authority)}
                onChange={(e) => onUpdate(activeKey, { auto_send_authority: e.target.checked ? 1 : 0 })}
                className="rounded border-slate-300 accent-sky-600"
              />
              <span>Auto SMS to authority numbers</span>
            </label>

            {Boolean(current.auto_send_authority) && (
              <input
                placeholder="017..., 018... (comma separated)"
                value={current.authority_numbers}
                onChange={(e) => onUpdate(activeKey, { authority_numbers: e.target.value })}
                className="px-3 py-2 border border-slate-500/20 rounded-xl bg-white min-w-[260px] focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            )}
          </div>
        </>
      )}

      {channel === 'email' && (
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Email Subject</label>
            <input
              value={current.email_subject ?? ''}
              onChange={(e) => onUpdate(activeKey, { email_subject: e.target.value })}
              placeholder={isBn ? 'ইমেইলের বিষয় লিখুন...' : 'Invoice #{invoice_number} from {business_name}'}
              className="w-full px-3.5 py-2 border border-slate-500/20 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">CC</label>
              <input
                value={current.cc ?? ''}
                onChange={(e) => onUpdate(activeKey, { cc: e.target.value })}
                placeholder="cc@example.com (comma separated)"
                className="w-full px-3.5 py-2 border border-slate-500/20 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">BCC</label>
              <input
                value={current.bcc ?? ''}
                onChange={(e) => onUpdate(activeKey, { bcc: e.target.value })}
                placeholder="bcc@example.com (comma separated)"
                className="w-full px-3.5 py-2 border border-slate-500/20 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Email Body</label>
            <textarea
              rows={4}
              value={current.email_body ?? ''}
              onChange={(e) => onUpdate(activeKey, { email_body: e.target.value })}
              placeholder={isBn ? 'এখানে ইমেইল বার্তা লিখুন...' : 'Write your automated email body...'}
              className="w-full px-3.5 py-2.5 border border-slate-500/20 rounded-xl bg-white text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <label
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 cursor-pointer transition ${
              current.auto_send_email
                ? 'border-emerald-500/40 bg-emerald-500/8 text-slate-900 font-semibold'
                : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(current.auto_send_email)}
              onChange={(e) => onUpdate(activeKey, { auto_send_email: e.target.checked ? 1 : 0 })}
              className="rounded border-slate-300 accent-emerald-600"
            />
            <span>Auto Email to {variant === 'customer' ? 'customer' : 'supplier'}</span>
          </label>
        </div>
      )}

      {channel === 'whatsapp' && (
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">WhatsApp Message Body</label>
            <textarea
              rows={3}
              value={current.whatsapp_body ?? ''}
              onChange={(e) => onUpdate(activeKey, { whatsapp_body: e.target.value })}
              placeholder={isBn ? 'এখানে WhatsApp বার্তা লিখুন...' : 'Write your automated WhatsApp message...'}
              className="w-full px-3.5 py-2.5 border border-slate-500/20 rounded-xl bg-white text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <label
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 cursor-pointer transition ${
              current.auto_send_whatsapp
                ? 'border-emerald-500/40 bg-emerald-500/8 text-slate-900 font-semibold'
                : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(current.auto_send_whatsapp)}
              onChange={(e) => onUpdate(activeKey, { auto_send_whatsapp: e.target.checked ? 1 : 0 })}
              className="rounded border-slate-300 accent-emerald-600"
            />
            <span>Auto WhatsApp to {variant === 'customer' ? 'customer' : 'supplier'}</span>
          </label>
        </div>
      )}
    </div>
  );
}
