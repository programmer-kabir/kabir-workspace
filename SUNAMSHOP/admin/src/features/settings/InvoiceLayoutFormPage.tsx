import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { SelectField } from '../../components/ui/SelectField';
import { DESIGN_LABELS, type LayoutRow } from './invoice/invoiceSettingsTypes';
import { InvoiceLayoutFormSections } from './invoice/InvoiceLayoutFormSections';

export function InvoiceLayoutFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const isEdit = Boolean(id);

  const [name, setName] = useState('');
  const [design, setDesign] = useState<LayoutRow['design']>('classic');
  const [headerText, setHeaderText] = useState('');
  const [footerText, setFooterText] = useState('');
  const [showLogo, setShowLogo] = useState(false);
  const [showBusinessName, setShowBusinessName] = useState(false);
  const [showLocationName, setShowLocationName] = useState(true);
  const [showCustomer, setShowCustomer] = useState(true);
  const [showPaymentInfo, setShowPaymentInfo] = useState(true);
  const [showQrCode, setShowQrCode] = useState(false);
  const [isDefault, setIsDefault] = useState(false);
  const [extra, setExtra] = useState<Record<string, unknown>>({
    sub_heading_1: '',
    sub_heading_2: '',
    sub_heading_3: '',
    sub_heading_4: '',
    sub_heading_5: '',
    show_sku: true,
    show_hsn: true,
    show_mobile: true,
    show_tax_1: true,
    show_landmark: true,
    show_city: true,
    show_state: true,
    show_zip: true,
    show_country: true,
    zatca_qr: false,
    date_format: 'YYYY-MM-DD',
    word_format: 'international',
    invoice_heading: 'INVOICE',
    proforma_heading: 'Proforma Invoice',
    sales_order_heading: 'Sales Order',
    credit_note_heading: 'Credit Note',
    quotation_heading: 'Quotation',
    table_product_label: 'Product',
    table_qty_label: 'Qty',
    table_price_label: 'Unit',
    table_subtotal_label: 'Total',
    qr_fields: ['business_name', 'invoice_no', 'date', 'total'],
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [existingLogo, setExistingLogo] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [letterheadFile, setLetterheadFile] = useState<File | null>(null);
  const [watermarkFile, setWatermarkFile] = useState<File | null>(null);
  const [removeLetterhead, setRemoveLetterhead] = useState(false);
  const [removeWatermark, setRemoveWatermark] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-invoice-layout', id],
    queryFn: () =>
      apiRequest<{ layout: Record<string, unknown> }>(`/settings/invoice-layouts?id=${id}`),
    enabled: isEdit,
  });

  useEffect(() => {
    const l = data?.layout;
    if (l) {
      setName(String(l.name ?? ''));
      setDesign((l.design as LayoutRow['design']) ?? 'classic');
      setHeaderText(String(l.header_text ?? ''));
      setFooterText(String(l.footer_text ?? ''));
      setShowLogo(Boolean(l.show_logo));
      setShowBusinessName(Boolean(l.show_business_name));
      setShowLocationName(l.show_location_name !== 0);
      setShowCustomer(l.show_customer !== 0);
      setShowPaymentInfo(l.show_payment_info !== 0);
      setShowQrCode(Boolean(l.show_qr_code));
      setIsDefault(Boolean(l.is_default));
      setExistingLogo(typeof l.logo === 'string' && l.logo.trim() !== '' ? l.logo : null);
      setRemoveLogo(false);
      if (l.settings && typeof l.settings === 'object') {
        setExtra((prev) => ({ ...prev, ...(l.settings as Record<string, unknown>) }));
      }
    }
  }, [data]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const payload = JSON.stringify({
        id: isEdit ? Number(id) : undefined,
        name,
        design,
        header_text: headerText,
        footer_text: footerText,
        show_logo: showLogo,
        show_business_name: showBusinessName,
        show_location_name: showLocationName,
        show_customer: showCustomer,
        show_payment_info: showPaymentInfo,
        show_qr_code: showQrCode,
        is_default: isDefault,
        remove_logo: removeLogo ? 1 : 0,
        remove_letterhead: removeLetterhead ? 1 : 0,
        remove_watermark: removeWatermark ? 1 : 0,
        settings: extra,
      });

      if (logoFile || letterheadFile || watermarkFile) {
        const fd = new FormData();
        fd.append('payload', payload);
        if (logoFile) fd.append('logo', logoFile);
        if (letterheadFile) fd.append('letterhead', letterheadFile);
        if (watermarkFile) fd.append('watermark', watermarkFile);
        await apiRequest(`/settings/invoice-layouts${isEdit ? `?id=${id}` : ''}`, {
          method: 'POST',
          body: fd,
        });
      } else {
        await apiRequest(`/settings/invoice-layouts${isEdit ? `?id=${id}` : ''}`, {
          method: isEdit ? 'PUT' : 'POST',
          body: payload,
        });
      }
      await qc.invalidateQueries({ queryKey: ['admin-invoice-layouts'] });
      if (isEdit && id) {
        await qc.invalidateQueries({ queryKey: ['admin-invoice-layout', id] });
      }
      navigate('/invoice-schemes');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save invoice layout.');
    } finally {
      setSaving(false);
    }
  };

  const visibilityToggles = [
    { key: 'show_logo', label: isBn ? 'লোগো দেখান (Show Logo)' : 'Show Logo', checked: showLogo, onChange: setShowLogo },
    { key: 'show_business_name', label: isBn ? 'ব্যবসার নাম দেখান (Business Name)' : 'Show Business Name', checked: showBusinessName, onChange: setShowBusinessName },
    { key: 'show_location_name', label: isBn ? 'শাখার নাম দেখান (Location Name)' : 'Show Location Name', checked: showLocationName, onChange: setShowLocationName },
    { key: 'show_customer', label: isBn ? 'কাস্টমারের তথ্য দেখান (Customer Info)' : 'Show Customer Info', checked: showCustomer, onChange: setShowCustomer },
    { key: 'show_payment_info', label: isBn ? 'পেমেন্ট তথ্য দেখান (Payment Info)' : 'Show Payment Info', checked: showPaymentInfo, onChange: setShowPaymentInfo },
    { key: 'show_sku', label: isBn ? 'SKU দেখান (Show SKU)' : 'Show SKU', checked: Boolean(extra.show_sku), onChange: (next: boolean) => setExtra((p) => ({ ...p, show_sku: next })) },
    { key: 'show_hsn', label: isBn ? 'HSN / ক্যাটাগরি কোড দেখান' : 'Show HSN / Category Code', checked: Boolean(extra.show_hsn), onChange: (next: boolean) => setExtra((p) => ({ ...p, show_hsn: next })) },
    { key: 'show_mobile', label: isBn ? 'মোবাইল নম্বর দেখান (Mobile)' : 'Show Mobile Number', checked: Boolean(extra.show_mobile ?? true), onChange: (next: boolean) => setExtra((p) => ({ ...p, show_mobile: next })) },
    { key: 'show_tax_1', label: isBn ? 'ট্যাক্স বিবরণ দেখান (Tax Info)' : 'Show Tax Info', checked: Boolean(extra.show_tax_1 ?? true), onChange: (next: boolean) => setExtra((p) => ({ ...p, show_tax_1: next })) },
    { key: 'show_landmark', label: isBn ? 'ঠিকানা / ল্যান্ডমার্ক দেখান' : 'Show Landmark', checked: extra.show_landmark !== false, onChange: (next: boolean) => setExtra((p) => ({ ...p, show_landmark: next })) },
    { key: 'show_city', label: isBn ? 'শহর (City)' : 'Show City', checked: extra.show_city !== false, onChange: (next: boolean) => setExtra((p) => ({ ...p, show_city: next })) },
    { key: 'show_state', label: isBn ? 'জেলা (State)' : 'Show State', checked: extra.show_state !== false, onChange: (next: boolean) => setExtra((p) => ({ ...p, show_state: next })) },
    { key: 'show_zip', label: isBn ? 'পোস্ট কোড (Zip)' : 'Show Zip', checked: extra.show_zip !== false, onChange: (next: boolean) => setExtra((p) => ({ ...p, show_zip: next })) },
    { key: 'show_country', label: isBn ? 'দেশ (Country)' : 'Show Country', checked: extra.show_country !== false, onChange: (next: boolean) => setExtra((p) => ({ ...p, show_country: next })) },
    { key: 'show_qr_code', label: isBn ? 'QR কোড দেখান (Show QR Code)' : 'Show QR Code', checked: showQrCode, onChange: setShowQrCode },
    { key: 'zatca_qr', label: 'ZATCA (Fatoora) QR', checked: Boolean(extra.zatca_qr), onChange: (next: boolean) => setExtra((p) => ({ ...p, zatca_qr: next })) },
    { key: 'is_default', label: isBn ? 'ডিফল্ট হিসেবে সেট করুন' : 'Set as default', checked: isDefault, onChange: setIsDefault },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)', color: 'var(--ss-accent)' }}>
            <LayoutTemplate className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isEdit ? (isBn ? 'ইনভয়েস লেআউট এডিট করুন' : 'Edit Invoice Layout') : isBn ? 'নতুন ইনভয়েস লেআউট তৈরি করুন' : 'Add New Invoice Layout'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn ? 'রসিদের ডিজাইন, হেডার-ফুটার টেক্সট এবং প্রিন্ট ফিল্ড কাস্টমাইজ করুন' : 'Customize receipt print design, header/footer text, logo, and displayed fields'}
            </p>
          </div>
        </div>

        <button type="button" onClick={() => navigate('/invoice-schemes')} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer">
          <ArrowLeft className="w-3.5 h-3.5" />
          {isBn ? 'ফিরে যান' : 'Back'}
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isEdit && isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-500/15 p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{isBn ? 'লেআউট লোড হচ্ছে...' : 'Loading invoice layout...'}</span>
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
              <Layers className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>{isBn ? 'সাধারণ তথ্য ও ডিজাইন' : 'General & Print Design'}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">{isBn ? 'লেআউটের নাম *' : 'Layout Name *'}</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Thermal 80mm / A4 Classic" className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">{isBn ? 'প্রিন্ট ডিজাইন *' : 'Design *'}</label>
                <SelectField value={design} onChange={(v) => setDesign(v as LayoutRow['design'])} searchable={false} options={DESIGN_LABELS.map(([k, label]) => ({ value: k, label }))} />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Invoice Logo (Max 2 MB)</label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-500/30 bg-slate-500/4 hover:bg-slate-500/8 text-slate-700 cursor-pointer transition truncate">
                    {logoFile ? <ImageIcon className="w-3.5 h-3.5 text-sky-600 shrink-0" /> : <Upload className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                    <span className="truncate">{logoFile ? logoFile.name : existingLogo && !removeLogo ? (isBn ? 'লোগো যুক্ত আছে' : 'Logo uploaded') : isBn ? 'লোগো ছবি বাছাই করুন' : 'Choose image file'}</span>
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => { setLogoFile(e.target.files?.[0] ?? null); setRemoveLogo(false); }} />
                  </label>
                  {(logoFile || (existingLogo && !removeLogo)) && (
                    <button type="button" onClick={() => { setLogoFile(null); setRemoveLogo(true); }} title="Remove logo" className="p-2 rounded-xl border border-slate-500/20 text-rose-600 hover:bg-rose-50 cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isBn ? 'লেটারহেড ইমেজ (Letterhead, Max 2 MB)' : 'Letterhead Image (Max 2 MB)'}
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-500/30 bg-slate-500/4 hover:bg-slate-500/8 text-slate-700 cursor-pointer transition truncate">
                    <Upload className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{letterheadFile ? letterheadFile.name : Boolean(extra.letterhead_path) && !removeLetterhead ? (isBn ? 'লেটারহেড যুক্ত আছে' : 'Letterhead uploaded') : isBn ? 'লেটারহেড বাছাই করুন' : 'Choose letterhead'}</span>
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => { setLetterheadFile(e.target.files?.[0] ?? null); setRemoveLetterhead(false); }} />
                  </label>
                  {(letterheadFile || (Boolean(extra.letterhead_path) && !removeLetterhead)) && (
                    <button type="button" onClick={() => { setLetterheadFile(null); setRemoveLetterhead(true); }} className="p-2 rounded-xl border border-slate-500/20 text-rose-600 cursor-pointer" title="Remove letterhead">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isBn ? 'ওয়াটারমার্ক ইমেজ (Watermark, Max 2 MB)' : 'Watermark Image (Max 2 MB)'}
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-500/30 bg-slate-500/4 hover:bg-slate-500/8 text-slate-700 cursor-pointer transition truncate">
                    <Upload className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{watermarkFile ? watermarkFile.name : Boolean(extra.watermark_path) && !removeWatermark ? (isBn ? 'ওয়াটারমার্ক যুক্ত আছে' : 'Watermark uploaded') : isBn ? 'ওয়াটারমার্ক বাছাই করুন' : 'Choose watermark'}</span>
                    <input type="file" accept="image/*" className="sr-only" onChange={(e) => { setWatermarkFile(e.target.files?.[0] ?? null); setRemoveWatermark(false); }} />
                  </label>
                  {(watermarkFile || (Boolean(extra.watermark_path) && !removeWatermark)) && (
                    <button type="button" onClick={() => { setWatermarkFile(null); setRemoveWatermark(true); }} className="p-2 rounded-xl border border-slate-500/20 text-rose-600 cursor-pointer" title="Remove watermark">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <InvoiceLayoutFormSections
            isBn={isBn}
            isEdit={isEdit}
            saving={saving}
            headerText={headerText}
            setHeaderText={setHeaderText}
            footerText={footerText}
            setFooterText={setFooterText}
            extra={extra}
            setExtra={setExtra}
            visibilityToggles={visibilityToggles}
            onCancel={() => navigate('/invoice-schemes')}
          />
        </div>
      )}
    </form>
  );
}
