import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function InfoPageShell({
  badge,
  title,
  subtitle,
  children,
}: {
  badge: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-12 space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-store-primary hover:underline"
      >
        <ArrowLeft size={14} /> হোমপেজে ফিরে যান
      </Link>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 sm:p-12 space-y-6">
        <div className="border-b border-gray-100 pb-6">
          <span className="text-xs font-bold text-store-primary uppercase tracking-wider block mb-1">
            {badge}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">{title}</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">{subtitle}</p>
        </div>

        <div className="space-y-4 text-sm text-gray-700 leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
