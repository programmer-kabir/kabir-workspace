import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LogOut,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Award,
  CreditCard,
  QrCode,
  Upload,
  Loader2,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';
import MembershipCardPreview from '../components/MembershipCardPreview';
import Footer from '../components/Footer';
import { apiFetch, apiUrl, compressImageFile } from '../utils/api';
import { formatBdt, formatFileSize, toBnDigits } from '../utils/formatters';

function formatCountdown(totalSeconds) {
  const sec = Math.max(0, Number(totalSeconds) || 0);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const PAYMENT_STATUS_BADGE = {
  pending_verification: { label: 'যাচাই চলছে', cls: 'bg-amber-100 text-amber-900' },
  verified: { label: 'ভেরিফায়েড', cls: 'bg-emerald-100 text-emerald-900' },
  rejected: { label: 'বাতিল', cls: 'bg-rose-100 text-rose-900' },
  expired: { label: 'মেয়াদোত্তীর্ণ', cls: 'bg-slate-200 text-slate-800' },
  refunded: { label: 'রিফান্ডেড', cls: 'bg-purple-100 text-purple-900' },
};

export default function DashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  // Resubmission form state
  const [paymentMethod, setPaymentMethod] = useState('bkash');
  const [transactionId, setTransactionId] = useState('');
  const [slipFile, setSlipFile] = useState(null);
  const [nidFront, setNidFront] = useState(null);
  const [nidBack, setNidBack] = useState(null);
  const [previews, setPreviews] = useState({ slip: '', front: '', back: '' });
  const [compressing, setCompressing] = useState('');
  const [resubmitting, setResubmitting] = useState(false);
  const [resubmitMsg, setResubmitMsg] = useState('');
  const [resubmitErr, setResubmitErr] = useState('');

  useEffect(() => {
    return () => {
      Object.values(previews).forEach((u) => {
        if (u) URL.revokeObjectURL(u);
      });
    };
  }, [previews]);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/investor/me.php');
      setData(res);
      setSecondsLeft(Number(res.investor?.seconds_remaining || 0));
    } catch (err) {
      if (err.status === 401) {
        navigate('/login');
        return;
      }
      setErrorMsg(err.message || 'ড্যাশবোর্ড লোড করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (data?.investor?.status !== 'pending' || secondsLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          loadProfile();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [data?.investor?.status, secondsLeft, loadProfile]);

  const handleLogout = async () => {
    try {
      await apiFetch('/api/investor/logout.php', { method: 'POST' });
    } finally {
      navigate('/login');
    }
  };

  const handleCompressPick = async (key, rawFile, setter) => {
    if (!rawFile) return;
    setResubmitErr('');
    setCompressing(key);
    try {
      const compressed = await compressImageFile(rawFile);
      const url = URL.createObjectURL(compressed);
      setter(compressed);
      setPreviews((prev) => {
        if (prev[key]) URL.revokeObjectURL(prev[key]);
        return { ...prev, [key]: url };
      });
    } catch (err) {
      setResubmitErr(err.message || 'ছবি প্রসেস করা যায়নি।');
    } finally {
      setCompressing('');
    }
  };

  const handleResubmit = async (e) => {
    e.preventDefault();
    setResubmitErr('');
    setResubmitMsg('');

    if (transactionId.trim().length < 4) {
      setResubmitErr('সঠিক ট্রানজেকশন আইডি লিখুন।');
      return;
    }
    if (!slipFile) {
      setResubmitErr('নতুন পেমেন্ট স্লিপ বা স্ক্রিনশট আপলোড করুন।');
      return;
    }

    setResubmitting(true);
    try {
      const payload = new FormData();
      payload.append('payment_method', paymentMethod);
      payload.append('transaction_id', transactionId.trim());
      payload.append('payment_slip', slipFile);
      if (nidFront) payload.append('nid_front', nidFront);
      if (nidBack) payload.append('nid_back', nidBack);

      const res = await apiFetch('/api/investor/resubmit.php', {
        method: 'POST',
        body: payload,
      });

      setResubmitMsg(res.message);
      setTransactionId('');
      setSlipFile(null);
      setNidFront(null);
      setNidBack(null);
      setPreviews({ slip: '', front: '', back: '' });
      await loadProfile();
    } catch (err) {
      setResubmitErr(err.message || 'পুনরায় সাবমিট করা যায়নি।');
    } finally {
      setResubmitting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-[#354842]">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-700" />
          <span>ইনভেস্টর ড্যাশবোর্ড লোড হচ্ছে...</span>
        </div>
      </div>
    );
  }

  const investor = data?.investor || {};
  const payments = data?.payments || [];
  const summary = data?.summary || {};
  const canResubmit =
    (investor.status === 'rejected' || investor.status === 'expired') &&
    summary.is_booking_open;

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
        <div className="w-full flex items-center justify-between px-4 py-3 sm:px-8 lg:px-14">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 font-serif text-lg font-bold text-brass-light shadow-sm ring-1 ring-brass/40">
              S
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Sunamshop.com</p>
              <p className="text-[11px] text-slate-500">
                ইনভেস্টর ড্যাশবোর্ড • Powered by <span className="font-semibold text-slate-800">Supplylink</span>
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={loadProfile}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D4CFC3] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1915] hover:bg-[#ECE9E0]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              লগআউট
            </button>
          </div>
        </div>
      </header>

      <main className="w-full flex-1 space-y-7 px-4 py-8 sm:px-8 lg:px-14">
        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
            {errorMsg}
          </div>
        )}

        {resubmitMsg && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
            {resubmitMsg}
          </div>
        )}

        {/* Status Banner: Pending */}
        {investor.status === 'pending' && (
          <div className="rounded-3xl border border-amber-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
                  <Clock className="h-6 w-6" />
                </div>
                <div>
                  <span className="inline-block rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-900">
                    পেমেন্ট যাচাই চলছে (PENDING)
                  </span>
                  <h1 className="mt-2 font-serif text-2xl font-bold text-[#0B1915]">
                    আপনার স্লটটি ২৪ ঘণ্টার জন্য সংরক্ষিত আছে
                  </h1>
                  <p className="mt-1 text-sm text-[#4B5E58]">
                    চেয়ারম্যান ও এমডি মহোদয় আপনার পেমেন্ট স্লিপ যাচাই করে অনুমোদন দেওয়ার সাথে সাথেই চুক্তিপত্র ও QR কার্ড আনলক হবে।
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-6 py-3.5 text-center">
                <p className="text-[11px] font-semibold text-amber-900">রিজার্ভেশন সময় বাকি</p>
                <p className="mt-0.5 font-mono text-3xl font-extrabold text-amber-800">
                  {toBnDigits(formatCountdown(secondsLeft))}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Status Banner + Document Vault: Approved */}
        {investor.status === 'approved' && (
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 text-slate-900 shadow-sm sm:p-9">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  VERIFIED FOUNDER INVESTOR
                </span>
                <h1 className="mt-3 font-serif text-2xl font-bold text-slate-900 sm:text-3xl">
                  অভিনন্দন, {investor.full_name}!
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  আপনার ৳ ২০,০০০ বিনিয়োগ অনুমোদিত হয়েছে এবং স্থায়ী ফাউন্ডার স্লট{' '}
                  <strong className="font-mono text-amber-700">{investor.slot_code}</strong> বরাদ্দ হয়েছে।
                  নিচ থেকে আপনার অফিশিয়াল ডকুমেন্টগুলো ডাউনলোড করুন।
                </p>

                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <a
                    href={apiUrl('/api/documents/contract.php?lang=bn&stamp=digital')}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm hover:border-slate-400 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-emerald-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">বাংলা চুক্তিপত্র (PDF)</p>
                        <p className="text-[11px] text-slate-500">ডিজিটাল ৩০০৳ স্ট্যাম্প</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 shrink-0" />
                  </a>

                  <a
                    href={apiUrl('/api/documents/contract.php?lang=bn&stamp=physical')}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm hover:border-slate-400 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-amber-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">স্ট্যাম্প প্রিন্ট কপি (PDF)</p>
                        <p className="text-[11px] text-slate-500">৩.২&quot; টপ মার্জিনসহ</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 shrink-0" />
                  </a>

                  <a
                    href={apiUrl('/api/documents/contract.php?lang=en&stamp=digital')}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm hover:border-slate-400 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-sky-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">English Agreement</p>
                        <p className="text-[11px] text-slate-500">Official PDF copy</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 shrink-0" />
                  </a>

                  <a
                    href={apiUrl('/api/documents/certificate.php')}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm hover:border-slate-400 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Award className="h-5 w-5 text-amber-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">ইনভেস্টমেন্ট সার্টিফিকেট</p>
                        <p className="text-[11px] text-slate-500">সিল ও QR কোডযুক্ত PDF</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 shrink-0" />
                  </a>

                  <a
                    href={apiUrl('/api/documents/card.php?format=png')}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm hover:border-slate-400 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-5 w-5 text-emerald-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">৫% ডিসকাউন্ট কার্ড (PNG)</p>
                        <p className="text-[11px] text-slate-500">মোবাইল ইমেজ</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 shrink-0" />
                  </a>

                  <a
                    href={apiUrl('/api/documents/card.php?format=pdf')}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm hover:border-slate-400 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-5 w-5 text-sky-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">৫% ডিসকাউন্ট কার্ড (PDF)</p>
                        <p className="text-[11px] text-slate-500">প্রিন্টেবল কার্ড</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-500 shrink-0" />
                  </a>
                </div>
              </div>

              {/* Live Digital Membership Card Showcase */}
              <div className="lg:col-span-5 space-y-3">
                <MembershipCardPreview
                  slotCode={investor.slot_code}
                  fullName={investor.full_name}
                  phone={investor.phone}
                />
                <Link
                  to={`/verify?code=${encodeURIComponent(investor.slot_code || '')}&hash=${encodeURIComponent(investor.verification_hash || '')}`}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-sm hover:bg-slate-100 transition-colors"
                >
                  <QrCode className="h-4 w-4" />
                  পাবলিক QR ভেরিফিকেশন পেজ দেখুন
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Status Banner + Resubmit Form: Rejected / Expired */}
        {(investor.status === 'rejected' || investor.status === 'expired') && (
          <div className="rounded-3xl border border-rose-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                {investor.status === 'rejected' ? <XCircle className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
              </div>
              <div>
                <span className="inline-block rounded-full bg-rose-100 px-3 py-0.5 text-xs font-bold text-rose-900 uppercase">
                  {investor.status === 'rejected' ? 'APPLICATION REJECTED' : 'RESERVATION EXPIRED'}
                </span>
                <h1 className="mt-2 font-serif text-xl font-bold text-[#0B1915]">
                  {investor.status === 'rejected'
                    ? 'আপনার আবেদনটি বাতিল করা হয়েছে'
                    : '২৪ ঘণ্টার মধ্যে পেমেন্ট ভেরিফাই না হওয়ায় রিজার্ভেশন মেয়াদ শেষ হয়েছে'}
                </h1>
                {investor.reject_reason && (
                  <p className="mt-2.5 rounded-xl bg-rose-50 border border-rose-100 px-4 py-2.5 text-sm text-rose-900">
                    <strong>কারণ:</strong> {investor.reject_reason}
                  </p>
                )}
              </div>
            </div>

            {canResubmit ? (
              <form onSubmit={handleResubmit} className="mt-6 border-t border-[#ECE9E0] pt-6 space-y-5">
                <h2 className="text-base font-bold text-[#0B1915]">
                  সঠিক পেমেন্ট স্লিপ পুনরায় আপলোড করুন (বাকি স্লট: {toBnDigits(summary.available_slots)}টি)
                </h2>

                {resubmitErr && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900">
                    {resubmitErr}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      পেমেন্ট মেথড *
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm"
                    >
                      <option value="bkash">bKash Merchant</option>
                      <option value="nagad">Nagad Merchant</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="bank_deposit">Bank Cash Deposit</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                      ট্রানজেকশন আইডি *
                    </label>
                    <input
                      type="text"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="নতুন বা বৈধ ট্রানজেকশন আইডি"
                      className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {[
                    { key: 'slip', label: 'নতুন পেমেন্ট স্লিপ *', file: slipFile, setter: setSlipFile },
                    { key: 'front', label: 'NID ফ্রন্ট (ঐচ্ছিক)', file: nidFront, setter: setNidFront },
                    { key: 'back', label: 'NID ব্যাক (ঐচ্ছিক)', file: nidBack, setter: setNidBack },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="cursor-pointer rounded-2xl border-2 border-dashed border-[#C5BFB2] bg-[#FAF9F6] p-4 text-center hover:border-emerald-700 transition-colors"
                    >
                      {previews[item.key] ? (
                        <img
                          src={previews[item.key]}
                          alt={item.label}
                          className="h-24 w-full rounded-xl object-cover border border-[#DFDBD0]"
                        />
                      ) : (
                        <Upload className="mx-auto h-5 w-5 text-emerald-700" />
                      )}
                      <p className="mt-2 text-xs font-bold text-[#0B1915]">{item.label}</p>
                      <p className="mt-0.5 text-[11px] text-[#4B5E58]">
                        {compressing === item.key
                          ? 'কমপ্রেস হচ্ছে...'
                          : item.file
                          ? `${item.file.name} (${formatFileSize(item.file.size)})`
                          : 'JPG / PNG / WEBP'}
                      </p>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => handleCompressPick(item.key, e.target.files?.[0], item.setter)}
                      />
                    </label>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={resubmitting || Boolean(compressing)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {resubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {resubmitting ? 'সাবমিট হচ্ছে...' : 'পুনরায় সাবমিট করুন'}
                </button>
              </form>
            ) : (
              <div className="mt-5 rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs font-medium text-slate-600">
                এই মুহূর্তে কোনো স্লট খালি নেই অথবা রেজিস্ট্রেশন বন্ধ থাকায় পুনরায় সাবমিট করা যাচ্ছে না।
              </div>
            )}
          </div>
        )}

        {/* Investor Profile Ledger & Payment History */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="font-serif text-lg font-bold text-slate-900 mb-4">
              ব্যক্তিগত ও নমিনি তথ্য
            </h3>
            <dl className="divide-y divide-slate-100 text-xs">
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">নাম</dt>
                <dd className="font-bold text-slate-900 text-right">{investor.full_name}</dd>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">পিতা/স্বামী</dt>
                <dd className="font-semibold text-slate-900 text-right">{investor.guardian_name}</dd>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">মোবাইল</dt>
                <dd className="font-mono font-bold text-slate-900">{investor.phone}</dd>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">এনআইডি</dt>
                <dd className="font-mono font-bold text-slate-900">{investor.nid_number}</dd>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">নমিনি</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {investor.nominee_name} ({investor.nominee_relation})
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-2.5">
                <dt className="text-slate-500">নমিনির NID/মোবাইল</dt>
                <dd className="font-mono font-semibold text-slate-900">{investor.nominee_nid_phone}</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="font-serif text-lg font-bold text-slate-900 mb-4">পেমেন্ট হিস্ট্রি</h3>
            {payments.length === 0 ? (
              <p className="text-xs text-slate-500">কোনো পেমেন্ট রেকর্ড পাওয়া যায়নি।</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="pb-2.5 font-semibold">ট্রানজেকশন আইডি</th>
                      <th className="pb-2.5 font-semibold">মেথড</th>
                      <th className="pb-2.5 font-semibold">পরিমাণ</th>
                      <th className="pb-2.5 font-semibold">স্ট্যাটাস</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => {
                      const badge = PAYMENT_STATUS_BADGE[p.payment_status] || {
                        label: p.payment_status,
                        cls: 'bg-slate-100 text-slate-700',
                      };
                      return (
                        <tr key={p.id}>
                          <td className="py-3 font-mono font-bold text-slate-900">
                            {p.transaction_id}
                          </td>
                          <td className="py-3 uppercase text-slate-600">{p.payment_method}</td>
                          <td className="py-3 font-mono font-bold text-slate-900">{formatBdt(p.amount)}</td>
                          <td className="py-3">
                            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
