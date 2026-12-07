import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ShieldCheck, XCircle, Loader2, ArrowLeft } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { formatBdt } from '../utils/formatters';

export default function VerifyPage() {
  const [params] = useSearchParams();
  const code = params.get('code') || '';
  const hash = params.get('hash') || '';

  const [loading, setLoading] = useState(true);
  const [member, setMember] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function run() {
      setLoading(true);
      setErrorMsg('');
      setMember(null);
      if (!code || !hash) {
        setErrorMsg('Invalid or Inactive Membership');
        setLoading(false);
        return;
      }
      try {
        const res = await apiFetch(
          `/api/public/verify.php?code=${encodeURIComponent(code)}&hash=${encodeURIComponent(hash)}`
        );
        if (active && res.valid) {
          setMember(res.member);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(err.message || 'Invalid or Inactive Membership');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    run();
    return () => {
      active = false;
    };
  }, [code, hash]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-start sm:justify-center px-4 pt-6 pb-12 sm:py-12 text-slate-900">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Sunamshop.com হোমপেজ
        </Link>

        <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_60px_-15px_rgba(15,23,42,0.12)]">
          <div className="bg-[#022c22] px-6 py-4 text-white border-b border-emerald-400/20 flex items-center justify-between">
            <div>
              <p className="font-mono text-xs font-bold tracking-wider">SUNAMSHOP.COM</p>
              <p className="text-[11px] text-brass-light">QR Membership Verification • Powered by Supplylink</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 border border-brass/40 font-serif font-bold text-brass-light">
              S
            </div>
          </div>

          <div className="p-7">
            {loading ? (
              <div className="py-10 flex flex-col items-center gap-3 text-sm text-slate-600">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
                <span>মেম্বারশিপ যাচাই হচ্ছে...</span>
              </div>
            ) : member ? (
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                  <ShieldCheck className="h-4 w-4" />
                  {member.status_label}
                </span>

                <h1 className="mt-4 font-serif text-2xl font-bold text-slate-900">
                  {member.full_name}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  Powered by Supplylink Bangladesh Ltd. — অনুমোদিত ফাউন্ডার সদস্য
                </p>

                <dl className="mt-6 divide-y divide-slate-100 text-sm">
                  <div className="flex justify-between gap-3 py-3">
                    <dt className="text-slate-500">ফাউন্ডার স্লট আইডি</dt>
                    <dd className="font-mono font-bold text-slate-900">{member.slot_code}</dd>
                  </div>
                  <div className="flex justify-between gap-3 py-3">
                    <dt className="text-slate-500">বিনিয়োগের পরিমাণ</dt>
                    <dd className="font-mono font-bold text-slate-900">{formatBdt(member.amount)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 py-3">
                    <dt className="text-slate-500">ডিসকাউন্ট সুবিধা</dt>
                    <dd className="font-bold text-emerald-800 text-right">{member.discount}</dd>
                  </div>
                  <div className="flex justify-between gap-3 py-3">
                    <dt className="text-slate-500">অনুমোদনের সময়</dt>
                    <dd className="font-mono text-xs font-semibold text-slate-700">{member.approved_at}</dd>
                  </div>
                </dl>
              </div>
            ) : (
              <div className="text-center py-6">
                <XCircle className="mx-auto h-12 w-12 text-rose-600" />
                <h1 className="mt-3 font-serif text-xl font-bold text-slate-900">{errorMsg}</h1>
                <p className="mt-1.5 text-xs text-slate-500">
                  এই QR কোড অথবা মেম্বারশিপ লিংকটি সঠিক নয় কিংবা বর্তমানে সক্রিয় নয়।
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
