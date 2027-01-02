import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Bell, CheckCircle2, Loader2, MessageSquare, Save, Truck, Users } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { NotificationTemplateCard } from './NotificationTemplateCard';
import {
  CUSTOMER_TABS,
  SUPPLIER_TABS,
  type NotificationTemplateItem,
} from './barcodesTemplatesTypes';

export function NotificationTemplatesPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const [custTab, setCustTab] = useState<string>('new_sale');
  const [supTab, setSupTab] = useState<string>('new_order');
  const [templates, setTemplates] = useState<Record<string, NotificationTemplateItem>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['admin-notification-templates'],
    queryFn: () =>
      apiRequest<{ templates: Record<string, NotificationTemplateItem> }>(
        '/settings/notification-templates'
      ),
  });

  useEffect(() => {
    if (data?.templates) setTemplates(data.templates);
  }, [data]);

  const updateTpl = (key: string, patch: Partial<NotificationTemplateItem>) => {
    setTemplates((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? {
          template_for: key,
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
        }),
        ...patch,
      },
    }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      await apiRequest('/settings/notification-templates', {
        method: 'POST',
        body: JSON.stringify({ templates }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-notification-templates'] });
      setMessage(
        isBn ? 'নোটিফিকেশন টেমপ্লেট সফলভাবে সেভ হয়েছে।' : 'Notification templates saved successfully.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save templates.');
    } finally {
      setSaving(false);
    }
  };

  const autoEnabledCount = [...CUSTOMER_TABS, ...SUPPLIER_TABS].filter(
    ([k]) => Boolean(templates[k]?.auto_send_sms)
  ).length;

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'নোটিফিকেশন টেমপ্লেট (Notification Templates)' : 'Notification Templates'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'কাস্টমার (৫টি) ও সাপ্লায়ার (৫টি) অটোমেটিক SMS, Email ও WhatsApp টেমপ্লেট পরিচালনা করুন'
                : 'Configure automated SMS, Email & WhatsApp templates for customers (5) and suppliers (5)'}
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সব টেমপ্লেট সেভ করুন' : 'Save Templates'}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'কাস্টমার টেমপ্লেট' : 'Customer Templates'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{CUSTOMER_TABS.length}</div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'সাপ্লায়ার টেমপ্লেট' : 'Supplier Templates'}
            </div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">{SUPPLIER_TABS.length}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'অটো SMS চালু' : 'Auto-SMS Enabled'}
            </div>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">
              {autoEnabledCount} / {CUSTOMER_TABS.length + SUPPLIER_TABS.length}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-2xl px-4 py-3">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium rounded-2xl px-4 py-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <NotificationTemplateCard
        isBn={isBn}
        variant="customer"
        title={isBn ? 'কাস্টমার নোটিফিকেশন (৫টি ট্যাব)' : 'Customer Notifications (5 Tabs)'}
        subtitle={
          isBn
            ? 'বিক্রয়, পেমেন্ট রসিদ, বকেয়া রিমাইন্ডার ও কোটেশনের SMS বার্তা'
            : 'SMS messages sent on sales, payments, reminders, bookings, and quotations'
        }
        tabList={CUSTOMER_TABS}
        activeKey={custTab}
        setActiveKey={setCustTab}
        templates={templates}
        onUpdate={updateTpl}
      />

      <NotificationTemplateCard
        isBn={isBn}
        variant="supplier"
        title={isBn ? 'সাপ্লায়ার নোটিফিকেশন (৫টি ট্যাব)' : 'Supplier Notifications (5 Tabs)'}
        subtitle={
          isBn
            ? 'ক্রয় অর্ডার, পেমেন্ট প্রদান ও পণ্য গ্রহণের SMS বার্তা'
            : 'SMS messages sent for purchase orders, payments paid, and stock receipts'
        }
        tabList={SUPPLIER_TABS}
        activeKey={supTab}
        setActiveKey={setSupTab}
        templates={templates}
        onUpdate={updateTpl}
      />
    </form>
  );
}
