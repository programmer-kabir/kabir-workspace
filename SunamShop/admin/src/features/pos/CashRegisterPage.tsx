import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Banknote, Lock } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDT } from '../../lib/formatters';
import { paymentMethodLabel } from '../../lib/sales-constants';
import { Modal } from '../../components/ui/Modal';

export interface OpenRegisterInfo {
  id: number;
  location_id: number;
  location_name: string;
  created_at: string;
  cash_in_hand: number;
  total_sell: number;
  total_refund: number;
  total_expense: number;
  expected_cash: number;
  by_method: Record<string, number>;
}

export function CashRegisterPage() {
  const { locations } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [locationId, setLocationId] = useState<string>(() => String(locations[0]?.id ?? '1'));
  const [cashInHand, setCashInHand] = useState<string>('0');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest<{ has_open_register: boolean }>('/pos/register-status')
      .then((res) => {
        if (res.has_open_register) {
          navigate('/pos/create', { replace: true });
        }
      })
      .catch(() => {});
  }, [navigate]);

  const handleOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/pos/open-register', {
        method: 'POST',
        body: JSON.stringify({
          location_id: Number(locationId),
          cash_in_hand: Number(cashInHand || 0),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-register-status'] });
      navigate('/pos/create', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open cash register');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto mt-8 bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5">
      <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
        <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
          <Banknote className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900">Open Cash Register</h1>
          <p className="text-xs text-slate-500">
            POS মোড চালু করার আগে হাতে থাকা নগদ টাকা (Cash in hand) দিয়ে রেজিস্টার ওপেন করুন।
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg p-3">
          {error}
        </div>
      )}

      <form onSubmit={handleOpen} className="space-y-4">
        <div>
          <label htmlFor="cash_reg_location_id" className="block text-xs font-semibold text-slate-700 mb-1">
            ব্যবসার শাখা (Business Location) *
          </label>
          <select
            id="cash_reg_location_id"
            name="location_id"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            required
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name} ({loc.location_id})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="cash_reg_in_hand" className="block text-xs font-semibold text-slate-700 mb-1">
            Cash in hand: *
          </label>
          <input
            id="cash_reg_in_hand"
            name="cash_in_hand"
            type="number"
            min="0"
            step="0.01"
            required
            value={cashInHand}
            onChange={(e) => setCashInHand(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-lg bg-[#123b57] hover:bg-[#0f3149] text-white text-sm font-semibold disabled:opacity-60"
        >
          {saving ? 'Opening...' : 'Open Register'}
        </button>
      </form>
    </div>
  );
}

export function CloseRegisterModal({
  open,
  onClose,
  register,
  onClosed,
}: {
  open: boolean;
  onClose: () => void;
  register: OpenRegisterInfo | null;
  onClosed: () => void;
}) {
  const [closingAmount, setClosingAmount] = useState('0');
  const [closingNote, setClosingNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (register) {
      setClosingAmount(String(Number(register.expected_cash || 0).toFixed(2)));
    }
  }, [register]);

  if (!register) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/pos/close-register', {
        method: 'POST',
        body: JSON.stringify({
          closing_amount: Number(closingAmount || 0),
          closing_note: closingNote,
        }),
      });
      onClosed();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to close register');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Close Cash Register" maxWidth="max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-lg p-2.5">
            {error}
          </div>
        )}

        <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-600">Branch / Opened:</span>
            <span className="font-medium">
              {register.location_name} ({register.created_at})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Cash in hand (Opening):</span>
            <span className="font-semibold">{formatBDT(register.cash_in_hand)}</span>
          </div>
          <div className="flex justify-between text-emerald-700">
            <span>Total Sales:</span>
            <span className="font-semibold">{formatBDT(register.total_sell)}</span>
          </div>
          <div className="flex justify-between text-amber-700">
            <span>Total Refunds:</span>
            <span>{formatBDT(register.total_refund)}</span>
          </div>
          <div className="flex justify-between text-rose-700">
            <span>Total Expenses:</span>
            <span>{formatBDT(register.total_expense)}</span>
          </div>
          <div className="border-t border-slate-200 pt-1.5 mt-1.5 space-y-1">
            {Object.entries(register.by_method).map(([m, val]) => (
              <div key={m} className="flex justify-between text-slate-600">
                <span>{paymentMethodLabel(m)}</span>
                <span>{formatBDT(Number(val))}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-300 pt-1.5 flex justify-between font-bold text-slate-900">
            <span>Expected Cash in Drawer:</span>
            <span>{formatBDT(register.expected_cash)}</span>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Total Cash / Closing Amount: *
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            required
            value={closingAmount}
            onChange={(e) => setClosingAmount(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">Closing Note:</label>
          <textarea
            rows={2}
            value={closingNote}
            onChange={(e) => setClosingNote(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            placeholder="Optional register closing remarks..."
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            বাতিল
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60"
          >
            <Lock className="w-3.5 h-3.5" />
            {saving ? 'Closing...' : 'Close Register'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
