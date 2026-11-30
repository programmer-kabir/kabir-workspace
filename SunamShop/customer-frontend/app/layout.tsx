import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import Providers from '@/components/Providers';
import Navbar from '@/components/Navbar';
import { fetchApi } from '@/lib/api';
import { Category } from '@/types';
import { ShoppingBag, Phone } from 'lucide-react';

export const metadata: Metadata = {
  title: 'সুনাম শপ (SUNAM SHOP) — Grocery & Fresh Market | Sunamganj Sadar',
  description:
    'সুনামগঞ্জ সদরের সবচেয়ে বিশ্বস্ত অনলাইন সুপারশপ ও তাজা বাজার। তাজা মাছ, শাকসবজি, মাংস ও নিত্যপ্রয়োজনীয় গ্রোসারি হোম ডেলিভারি।',
  openGraph: {
    title: 'সুনাম শপ (SUNAM SHOP) — গ্রোসারি ও তাজা বাজার',
    description:
      'আপনার বাজার, এখন আপনার হাতেই। সুনামগঞ্জ সদর পৌর এলাকা ও উপ-শহরে দ্রুততম হোম ডেলিভারি।',
    locale: 'bn_BD',
    type: 'website',
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const catRes = await fetchApi<Category[]>('/categories');
  const categories = Array.isArray(catRes.data) ? catRes.data : [];

  return (
    <html lang="bn" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-[#F9FBFA] text-gray-900 font-bangla antialiased selection:bg-emerald-100 selection:text-emerald-900">
        <Providers>
          <Navbar categories={categories} />

          {/* Main Content Area */}
          <main className="flex-1 w-full">{children}</main>

          {/* Footer */}
          <footer className="bg-store-dark text-gray-400 text-xs mt-20 border-t border-white/10 w-full">
            <div className="max-w-[1720px] mx-auto px-4 sm:px-8 py-16 grid grid-cols-1 md:grid-cols-4 gap-12">
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-store-primary text-white flex items-center justify-center">
                    <ShoppingBag size={22} />
                  </div>
                  <div>
                    <span className="text-white font-black text-lg font-sans block leading-tight">
                      SUNAM SHOP
                    </span>
                    <span className="text-[10px] text-emerald-400 font-sans tracking-widest uppercase font-bold">
                      সুনাম শপ — গ্রোসারি ও তাজা বাজার
                    </span>
                  </div>
                </div>
                <p className="text-gray-400 text-xs leading-relaxed mb-4">
                  &ldquo;আপনার বাজার, এখন আপনার হাতেই।&rdquo; সুনামগঞ্জ পৌর শহরের প্রতিটি ঘরে সকাল-সন্ধ্যা টাটকা মাছ, মাংস ও খাঁটি মুদি পণ্য নির্ভরযোগ্যভাবে পৌঁছে দেওয়ার স্থানীয় অনলাইন প্ল্যাটফর্ম।
                </p>
                <div className="flex items-center gap-2 text-white text-xs font-bold">
                  <Phone size={14} className="text-emerald-400" />
                  <span>হেল্পলাইন: 01700-000000 (সকাল ৭টা - রাত ৯টা)</span>
                </div>
              </div>

              <div>
                <h4 className="text-white font-bold text-sm mb-4">ডেলিভারি এলাকা (Delivery Coverage)</h4>
                <ul className="space-y-2 text-xs">
                  <li>• হাসন নগর ও নতুনপাড়া (Hasason Nagar & Notunpara)</li>
                  <li>• পুরাতন জেল রোড ও ষোলঘর (Puraton Jail Road & Shologhor)</li>
                  <li>• আরপিন নগর ও উকিলপাড়া (Arpin Nagar & Ukilpara)</li>
                  <li>• জগন্নাথবাড়ি রোড ও হাসন রাজা গলি (Jagannathbari Rd)</li>
                  <li>• ওয়েজখালী ও মল্লিকপুর (Oyezkhali & Mollikpur)</li>
                </ul>
              </div>

              <div>
                <h4 className="text-white font-bold text-sm mb-4">নীতিমালা ও লিংক (Quick Links)</h4>
                <ul className="space-y-2 text-xs">
                  <li><Link href="/about" className="hover:text-white transition">আমাদের সম্পর্কে (About Us)</Link></li>
                  <li><Link href="/delivery-policy" className="hover:text-white transition">ডেলিভারি পলিসি ও চার্জ (Delivery Policy)</Link></li>
                  <li><Link href="/return-policy" className="hover:text-white transition">রিটার্ন ও রিফান্ড পলিসি (Refund Policy)</Link></li>
                  <li><Link href="/terms" className="hover:text-white transition">ব্যবহারের শর্তাবলী (Terms & Conditions)</Link></li>
                  <li><Link href="/privacy" className="hover:text-white transition">গোপনীয়তা নীতি (Privacy Policy)</Link></li>
                  <li><Link href="/contact" className="hover:text-white transition">যোগাযোগ (Contact Us)</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="text-white font-bold text-sm mb-4">সেন্ট্রাল হাব ও সেবাসমূহ (Hub & Hours)</h4>
                <p className="text-xs mb-2 leading-relaxed">
                  সুনামগঞ্জ সদর, সুনামগঞ্জ-৩০০০, সিলেট বিভাগ, বাংলাদেশ।
                </p>
                <p className="text-xs text-emerald-400 font-semibold mb-3">
                  🕒 প্রতিদিন সকাল ৭:০০ টা হতে রাত ৯:০০ টা পর্যন্ত অর্ডার গ্রহণ ও ডেলিভারি।
                </p>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-gray-300 text-[11px] leading-relaxed">
                  💵 <strong className="text-white">Cash on Delivery (ক্যাশ অন ডেলিভারি):</strong> পণ্য হাতে পেয়ে চেক করে সম্পূর্ণ নিরাপদ মূল্য পরিশোধের সুবিধা।
                </div>
              </div>
            </div>

            <div className="border-t border-white/5 py-6 text-xs text-gray-500 max-w-[1720px] mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p>© 2026 SUNAM SHOP. All Rights Reserved. Built with precision for Sunamganj Sadar.</p>
              <p className="text-gray-400 font-sans">Local E-Commerce & Home Delivery System</p>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
