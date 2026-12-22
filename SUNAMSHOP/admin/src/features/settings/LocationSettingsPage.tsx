import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Hash,
  Loader2,
  Printer,
  Save,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { SelectField } from '../../components/ui/SelectField';

interface SelectOption {
  id: number;
  name: string;
}

export function LocationSettingsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const { data, isLoading } = useQuery({
    queryKey: ['admin-location-settings', id],
    queryFn: () =>
      apiRequest<{
        location: {
          id: number;
          location_id: string;
          name: string;
          receipt_settings_json: {
            auto_print?: number;
            printer_type?: string;
            invoice_layout_id?: number;
            invoice_scheme_id?: number;
          };
        };
        invoice_schemes: SelectOption[];
        invoice_layouts: SelectOption[];
      }>(`/settings/location-settings?id=${id}`),
  });

  const [autoPrint, setAutoPrint] = useState('1');
  const [printerType, setPrinterType] = useState('browser');
  const [layoutId, setLayoutId] = useState('1');
  const [schemeId, setSchemeId] = useState('1');
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const rs = data?.location?.receipt_settings_json;
    if (!rs) return;
    setAutoPrint(String(rs.auto_print ?? 1));
    setPrinterType(rs.printer_type ?? 'browser');
    setLayoutId(String(rs.invoice_layout_id ?? 1));
    setSchemeId(String(rs.invoice_scheme_id ?? 1));
  }, [data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErrMsg(null);
    setSaving(true);
    try {
      await apiRequest(`/settings/location-settings?id=${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          auto_print: autoPrint === '1' ? 1 : 0,
          printer_type: printerType,
          invoice_layout_id: Number(layoutId),
          invoice_scheme_id: Number(schemeId),
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-location-settings', id] });
      setMsg(
        isBn
          ? 'রসিদ প্রিন্টিং সেটিংস সফলভাবে আপডেট হয়েছে।'
          : 'Receipt settings updated successfully.'
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to update receipt settings.');
    } finally {
      setSaving(false);
    }
  };

  const layoutOptions = (data?.invoice_layouts ?? []).map((o) => ({
    value: String(o.id),
    label: o.name,
  }));

  const schemeOptions = (data?.invoice_schemes ?? []).map((o) => ({
    value: String(o.id),
    label: o.name,
  }));

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">
                {isBn ? 'শাখার রসিদ সেটিংস' : 'Location Receipt Settings'}
              </h1>
              {data?.location?.name && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-500/10 text-slate-700 text-xs font-semibold">
                  {data.location.name}
                  {data.location.location_id ? ` (${data.location.location_id})` : ''}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'এই শাখার অটো-প্রিন্ট, প্রিন্টারের ধরন, ইনভয়েস লেআউট ও নম্বর স্কিম নির্ধারণ করুন'
                : 'Configure auto-printing, printer mode, default invoice layout, and invoice scheme'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/business-location')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {isBn ? 'ফিরে যান' : 'Back to Locations'}
        </button>
      </div>

      {/* Form Card */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-5"
      >
        {msg && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{msg}</span>
          </div>
        )}

        {errMsg && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errMsg}</span>
          </div>
        )}

        {isLoading ? (
          <div className="py-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{isBn ? 'সেটিংস লোড হচ্ছে...' : 'Loading receipt settings...'}</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-500/15 bg-slate-500/4 p-4 space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                {isBn
                  ? 'বিক্রয় সম্পন্ন হলে অটো প্রিন্ট হবে কিনা'
                  : 'Auto print invoice after finalizing'}
              </label>
              <SelectField
                value={autoPrint}
                onChange={setAutoPrint}
                searchable={false}
                options={[
                  { value: '1', label: isBn ? 'হ্যাঁ (Yes)' : 'Yes' },
                  { value: '0', label: isBn ? 'না (No)' : 'No' },
                ]}
              />
              <p className="text-[11px] text-slate-500">
                {isBn
                  ? 'POS-এ বিল সম্পন্ন করার সাথে সাথে প্রিন্ট ডায়ালগ খুলবে।'
                  : 'Automatically opens print dialog right after finalizing POS checkout.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-500/15 bg-slate-500/4 p-4 space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                {isBn ? 'রসিদ প্রিন্টারের ধরন *' : 'Receipt Printer Type *'}
              </label>
              <SelectField
                value={printerType}
                onChange={setPrinterType}
                searchable={false}
                icon={Printer}
                options={[
                  {
                    value: 'browser',
                    label: isBn ? 'ব্রাউজার ভিত্তিক প্রিন্টিং' : 'Browser Based Printing',
                  },
                  {
                    value: 'printer',
                    label: isBn ? 'কনফিগার করা রসিদ প্রিন্টার' : 'Configured Receipt Printer',
                  },
                ]}
              />
              <p className="text-[11px] text-slate-500">
                {isBn
                  ? 'বেশিরভাগ থার্মাল ও লেজার প্রিন্টারের জন্য Browser Based Printing উপযোগী।'
                  : 'Browser Based Printing works directly with system thermal & A4 printers.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-500/15 bg-slate-500/4 p-4 space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                {isBn ? 'ইনভয়েস লেআউট *' : 'Invoice layout *'}
              </label>
              <SelectField
                value={layoutId}
                onChange={setLayoutId}
                searchable={layoutOptions.length > 5}
                icon={FileText}
                options={layoutOptions}
              />
              <p className="text-[11px] text-slate-500">
                {isBn
                  ? 'এই শাখার ডিফল্ট প্রিন্ট রসিদ টেমপ্লেট।'
                  : 'Default receipt template used for invoices at this location.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-500/15 bg-slate-500/4 p-4 space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                {isBn ? 'ইনভয়েস স্কিম *' : 'Invoice scheme *'}
              </label>
              <SelectField
                value={schemeId}
                onChange={setSchemeId}
                searchable={schemeOptions.length > 5}
                icon={Hash}
                options={schemeOptions}
              />
              <p className="text-[11px] text-slate-500">
                {isBn
                  ? 'এই শাখার ইনভয়েস নম্বর প্রিফিক্স ও ফরম্যাট।'
                  : 'Numbering prefix and sequence format for this branch.'}
              </p>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-slate-500/15">
          <button
            type="submit"
            disabled={saving || isLoading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? (isBn ? 'আপডেট হচ্ছে...' : 'Updating...') : isBn ? 'সেটিংস আপডেট করুন' : 'Update Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
