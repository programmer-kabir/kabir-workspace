import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2 } from 'lucide-react';
import { apiRequest } from '../../../lib/api';

interface DemoResetSectionProps {
  isBn: boolean;
  onMessage: (msg: string | null) => void;
  onError: (err: string | null) => void;
}

export function DemoResetSection({ isBn, onMessage, onError }: DemoResetSectionProps) {
  const qc = useQueryClient();
  const [resetModalMode, setResetModalMode] = useState<'keep_investors' | 'clear_all' | null>(null);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);

  const handleDemoReset = async () => {
    if (!resetModalMode || resetConfirmText.trim().toUpperCase() !== 'RESET') return;
    setResetting(true);
    onError(null);
    onMessage(null);
    try {
      const res = await apiRequest<{ message: string }>('/settings/demo-reset', {
        method: 'POST',
        body: JSON.stringify({
          mode: resetModalMode,
          confirm_text: resetConfirmText.trim().toUpperCase(),
        }),
      });
      setResetModalMode(null);
      setResetConfirmText('');
      await qc.invalidateQueries();
      onMessage(
        resetModalMode === 'keep_investors'
          ? isBn
            ? 'ইনভেস্টর বাদে সব ডেমো ডেটা সফলভাবে ক্লিয়ার করা হয়েছে।'
            : res.message
          : isBn
            ? 'ইনভেস্টরসহ সব ডেমো ডেটা সফলভাবে ক্লিয়ার করা হয়েছে।'
            : res.message
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to clear demo data.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <>
      <div className="border-t border-slate-500/15 pt-5">
        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-rose-700 flex items-center gap-1.5">
              <Trash2 className="w-4 h-4" />
              <span>
                {isBn
                  ? 'ডেমো / টেস্ট ডেটা রিসেট (All Clear Data)'
                  : 'Demo / Test Data Reset (Danger Zone)'}
              </span>
            </h3>
            <p className="text-[11px] text-rose-700/80 mt-0.5">
              {isBn
                ? 'ডেভ/টেস্টিং মোডে সব সেলস, পারচেজ, খরচ, প্রোডাক্ট, ক্যাটাগরি ও কন্টাক্ট মুছে একদম ফ্রেশ করতে ব্যবহার করুন। অ্যাডমিন লগইন, বিজনেস সেটিংস ও রোল অক্ষত থাকবে।'
                : 'Clear all transactions, catalog, expenses, and contacts for fresh testing. Admin login, business settings & roles stay intact.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => {
                setResetConfirmText('');
                setResetModalMode('keep_investors');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {isBn ? 'সব ক্লিয়ার (ইনভেস্টর রাখুন)' : 'Clear All Data (Keep Investors)'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setResetConfirmText('');
                setResetModalMode('clear_all');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shadow-sm"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {isBn ? 'সম্পূর্ণ ক্লিয়ার (ইনভেস্টরসহ)' : 'Full Clear (Including Investors)'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {resetModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {resetModalMode === 'keep_investors'
                    ? isBn
                      ? 'সব ডেটা ক্লিয়ার করবেন? (ইনভেস্টর থাকবে)'
                      : 'Clear All Data (Keep Investors)?'
                    : isBn
                      ? 'ইনভেস্টরসহ সম্পূর্ণ ডেটা ক্লিয়ার করবেন?'
                      : 'Full Clear (Including Investors)?'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {resetModalMode === 'keep_investors'
                    ? isBn
                      ? 'সব সেলস, পারচেজ, রিটার্ন, খরচ, প্রোডাক্ট, ক্যাটাগরি, ব্র্যান্ড, সাপ্লায়ার ও সাধারণ কাস্টমার মুছে যাবে। তবে ইনভেস্টর অ্যাকাউন্ট ও তাদের কাস্টমার প্রোফাইল থাকবে (বকেয়া ব্যালেন্স ০ হবে)।'
                      : 'All sales, purchases, returns, expenses, products, categories, brands, suppliers & regular customers will be deleted. Investors and their customer profiles will be kept with 0 balance.'
                    : isBn
                      ? 'ইনভেস্টর ও তাদের KYC/পেমেন্টসহ সব সেলস, পারচেজ, খরচ, প্রোডাক্ট, ক্যাটাগরি ও কন্টাক্ট স্থায়ীভাবে মুছে যাবে। শুধু অ্যাডমিন, সেটিংস ও Walk-In Customer থাকবে।'
                      : 'All investors (including KYC/payments), sales, purchases, expenses, products, categories & contacts will be permanently deleted. Only Admin, settings & Walk-In Customer remain.'}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isBn ? 'নিশ্চিত করতে নিচে RESET লিখুন:' : 'Type RESET to confirm:'}
              </label>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="RESET"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-rose-500/30"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={resetting}
                onClick={() => {
                  setResetModalMode(null);
                  setResetConfirmText('');
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={resetting || resetConfirmText.trim().toUpperCase() !== 'RESET'}
                onClick={handleDemoReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {resetting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>
                  {resetting
                    ? isBn
                      ? 'ক্লিয়ার হচ্ছে...'
                      : 'Clearing...'
                    : isBn
                      ? 'নিশ্চিত ক্লিয়ার করুন'
                      : 'Confirm Clear'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
