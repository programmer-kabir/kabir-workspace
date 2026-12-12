import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, X } from 'lucide-react';
import { compressImageFile } from '../utils/api';

/**
 * Shared profile photo selector with client-side JPEG compression and preview.
 */
export default function ProfilePhotoPicker({
  inputId = 'lead-photo-input',
  label = 'প্রোফাইল ছবি (ঐচ্ছিক — সহজে চেনার জন্য)',
  helperText = 'JPG, PNG বা WEBP ছবি আপলোড করলে ড্যাশবোর্ডের তালিকায় ব্যক্তির নামের পাশে ছবিটি দেখাবে।',
  existingUrl = '',
  removed = false,
  file = null,
  onSelectFile,
  onRemove,
  onError,
  onProcessingChange,
}) {
  const [objectUrl, setObjectUrl] = useState('');
  const [processing, setProcessing] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!file) {
      setObjectUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const previewSrc = objectUrl || (!removed ? existingUrl : '');

  const handleChange = async (e) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    if (onError) onError('');
    setProcessing(true);
    if (onProcessingChange) onProcessingChange(true);
    try {
      const compressed = await compressImageFile(rawFile);
      onSelectFile(compressed);
    } catch (error) {
      if (inputRef.current) inputRef.current.value = '';
      if (onError) onError(error.message || 'প্রোফাইল ছবি প্রসেস করা যায়নি।');
    } finally {
      setProcessing(false);
      if (onProcessingChange) onProcessingChange(false);
    }
  };

  const handleRemove = () => {
    if (inputRef.current) inputRef.current.value = '';
    onRemove();
  };

  return (
    <div>
      <label htmlFor={inputId} className="block text-xs font-semibold text-slate-700 mb-1.5">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5">
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm">
          {previewSrc ? (
            <img
              src={previewSrc}
              alt="প্রোফাইল প্রিভিউ"
              className="h-full w-full object-cover"
            />
          ) : (
            <Camera className="h-6 w-6" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={inputId}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-100"
            >
              {processing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5 text-emerald-700" />
              )}
              <span>{previewSrc ? 'ছবি পরিবর্তন করুন' : 'প্রোফাইল ছবি দিন'}</span>
            </label>
            {previewSrc && (
              <button
                type="button"
                onClick={handleRemove}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <X className="h-3.5 w-3.5" />
                <span>সরান</span>
              </button>
            )}
          </div>
          {helperText && <p className="text-[11px] text-slate-500">{helperText}</p>}
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/*"
            onChange={handleChange}
            className="sr-only"
          />
        </div>
      </div>
    </div>
  );
}
