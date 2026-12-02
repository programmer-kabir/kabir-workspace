import { useState } from 'react';
import { X, ZoomIn, ZoomOut, RotateCw, RotateCcw, FileImage } from 'lucide-react';

const DOC_TABS = [
  { key: 'slip', label: 'পেমেন্ট স্লিপ', flag: 'has_slip' },
  { key: 'nid_front', label: 'NID ফ্রন্ট', flag: 'has_nid_front' },
  { key: 'nid_back', label: 'NID ব্যাক', flag: 'has_nid_back' },
  { key: 'signature', label: 'ডিজিটাল স্বাক্ষর', flag: 'has_signature' },
];

export default function DocViewerModal({ investor, onClose }) {
  const firstAvailable =
    DOC_TABS.find((t) => investor?.[t.flag])?.key || 'slip';

  const [docType, setDocType] = useState(firstAvailable);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  if (!investor) return null;

  const activeTab = DOC_TABS.find((t) => t.key === docType);
  const hasDoc = Boolean(investor[activeTab?.flag]);
  const docUrl = `/api/admin/view_doc.php?investor_id=${encodeURIComponent(
    investor.id
  )}&doc_type=${encodeURIComponent(docType)}${
    docType === 'slip' && investor.payment_id
      ? `&payment_id=${encodeURIComponent(investor.payment_id)}`
      : ''
  }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-white">
              KYC ডকুমেন্ট ভিউয়ার — {investor.full_name}
            </h3>
            <p className="text-xs text-slate-400">
              মোবাইল: {investor.phone} | NID: {investor.nid_number} | TX: {investor.transaction_id || '—'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/50 px-5 py-3">
          <div className="flex flex-wrap gap-2">
            {DOC_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setDocType(t.key);
                  setZoom(1);
                  setRotation(0);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  docType === t.key
                    ? 'bg-emerald-600 text-white'
                    : investor[t.flag]
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'bg-slate-900 text-slate-600 border border-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 hover:bg-slate-700"
              title="Zoom Out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="px-2 text-xs font-mono text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 hover:bg-slate-700"
              title="Zoom In"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="ml-1 rounded-lg border border-slate-700 bg-slate-800 p-1.5 hover:bg-slate-700"
              title="Rotate 90°"
            >
              <RotateCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setRotation(0);
              }}
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 hover:bg-slate-700"
              title="Reset"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Image Viewport */}
        <div className="flex-1 overflow-auto bg-slate-950 p-6 flex items-center justify-center min-h-[380px]">
          {hasDoc ? (
            <img
              src={docUrl}
              alt={activeTab?.label}
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                transition: 'transform 150ms ease',
              }}
              className={`max-h-[65vh] rounded-xl shadow-lg ${
                docType === 'signature' ? 'bg-white p-4' : ''
              }`}
            />
          ) : (
            <div className="text-center text-slate-500">
              <FileImage className="mx-auto h-10 w-10 mb-2 opacity-60" />
              <p className="text-sm">এই ডকুমেন্টটি আপলোড করা হয়নি (অফলাইন এন্ট্রি)।</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
