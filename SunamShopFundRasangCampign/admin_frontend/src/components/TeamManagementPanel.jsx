import { useCallback, useEffect, useState } from 'react';
import { Users, UserPlus, Loader2, CheckCircle2, AlertCircle, Power } from 'lucide-react';
import { apiFetch } from '../utils/api';

export default function TeamManagementPanel({ onTeamChanged }) {
  const [teams, setTeams] = useState([]);
  const [globalTarget, setGlobalTarget] = useState(10);
  const [targetEdits, setTargetEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    name: '',
    designation: 'Field Coordinator',
    role: 'normal_admin',
    email: '',
    password: '',
    daily_target: '',
  });

  const loadTeams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/team.php');
      const list = res.teams || [];
      setTeams(list);
      setGlobalTarget(res.global_daily_target || 10);
      const map = {};
      list.forEach((m) => {
        map[m.id] = m.daily_target !== null && m.daily_target !== undefined ? String(m.daily_target) : '';
      });
      setTargetEdits(map);
    } catch (error) {
      setErr(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeams();
  }, [loadTeams]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setCreating(true);
    try {
      const res = await apiFetch('/api/admin/team.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create', ...form }),
      });
      setMsg(res.message);
      setForm({
        name: '',
        designation: 'Field Coordinator',
        role: 'normal_admin',
        email: '',
        password: '',
        daily_target: '',
      });
      await loadTeams();
      if (onTeamChanged) onTeamChanged();
    } catch (error) {
      setErr(error.message);
    } finally {
      setCreating(false);
    }
  };

  const handleSaveTarget = async (member) => {
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch('/api/admin/team.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'set_target',
          admin_id: member.id,
          daily_target: targetEdits[member.id] ?? '',
        }),
      });
      setMsg(res.message);
      await loadTeams();
      if (onTeamChanged) onTeamChanged();
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleToggle = async (member) => {
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch('/api/admin/team.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_active', admin_id: member.id }),
      });
      setMsg(res.message);
      await loadTeams();
      if (onTeamChanged) onTeamChanged();
    } catch (error) {
      setErr(error.message);
    }
  };

  const inputCls =
    'w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5 mb-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <UserPlus className="h-5 w-5" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">নতুন অ্যাডমিন তৈরি করুন</h3>
        </div>
        <p className="text-xs text-slate-500 mb-5">
          রোল অনুযায়ী নতুন <strong className="text-slate-700">Normal Admin</strong> অথবা{' '}
          <strong className="text-slate-700">Super Admin</strong> তৈরি করুন। আপনি এখান থেকে প্রতিটি অ্যাডমিনের পারফরম্যান্স দেখতে পারবেন।
        </p>

        {err && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{err}</span>
          </div>
        )}
        {msg && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{msg}</span>
          </div>
        )}

        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">নাম *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="যেমন: মো: করিম মিয়া"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">রোল *</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className={inputCls}
            >
              <option value="normal_admin">normal_admin (Normal Admin)</option>
              <option value="super_admin">super_admin (Super Admin)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">পদবি *</label>
            <input
              type="text"
              required
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
              placeholder="যেমন: Managing Director / Field Coordinator"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">লগইন ইমেইল *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="staff@sunamshop.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">পাসওয়ার্ড (৬+ অক্ষর) *</label>
            <input
              type="text"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              দৈনিক টার্গেট (ডিফল্ট {globalTarget})
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={form.daily_target}
              onChange={(e) => setForm({ ...form, daily_target: e.target.value })}
              placeholder={String(globalTarget)}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-60"
            >
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {form.role === 'super_admin' ? 'সুপার অ্যাডমিন তৈরি করুন' : 'নরমাল অ্যাডমিন তৈরি করুন'}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Users className="h-5 w-5 text-emerald-700" />
          <h3 className="text-base font-bold text-slate-900">টিম পারফরম্যান্স ও অ্যাডমিন তালিকা</h3>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500">লোড হচ্ছে...</p>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="space-y-3 lg:hidden">
              {teams.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{m.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {m.designation} • {m.email}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        m.role === 'super_admin'
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {m.role === 'super_admin' ? 'Super Admin' : 'Normal Admin'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl border border-slate-200 bg-white p-2">
                      <p className="text-[10px] text-slate-500">মোট অ্যাড</p>
                      <p className="font-mono font-bold text-slate-900">{m.total_added}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-2">
                      <p className="text-[10px] text-slate-500">Lead</p>
                      <p className="font-mono font-bold text-amber-700">{m.lead_count}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-2">
                      <p className="text-[10px] text-slate-500">Confirmed</p>
                      <p className="font-mono font-bold text-emerald-700">{m.approved_count}</p>
                    </div>
                  </div>

                  {m.role === 'normal_admin' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-amber-800">
                          আজ: {m.today_added ?? 0}/{m.effective_daily_target ?? globalTarget}
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={500}
                          placeholder={String(globalTarget)}
                          value={targetEdits[m.id] ?? ''}
                          onChange={(e) =>
                            setTargetEdits((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                          className="w-14 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-mono text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveTarget(m)}
                          className="rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-white"
                        >
                          Save
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggle(m)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                          Number(m.is_active) === 1
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-rose-200 bg-rose-50 text-rose-800'
                        }`}
                      >
                        <Power className="h-3 w-3" />
                        {Number(m.is_active) === 1 ? 'Active' : 'Disabled'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-3 font-semibold">নাম ও পদবি</th>
                    <th className="pb-3 font-semibold">রোল</th>
                    <th className="pb-3 font-semibold">আজকের লিড / বেস টার্গেট</th>
                    <th className="pb-3 font-semibold">মোট অ্যাড</th>
                    <th className="pb-3 font-semibold">Lead (অপেক্ষমাণ)</th>
                    <th className="pb-3 font-semibold">Confirmed</th>
                    <th className="pb-3 font-semibold text-right">স্ট্যাটাস</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teams.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="py-3">
                        <p className="font-bold text-slate-900">{m.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {m.designation} • {m.email}
                        </p>
                      </td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            m.role === 'super_admin'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {m.role === 'super_admin' ? 'Super Admin' : 'Normal Admin'}
                        </span>
                      </td>
                      <td className="py-3">
                        {m.role === 'normal_admin' ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-amber-800 mr-1">
                              {m.today_added ?? 0} / {m.effective_daily_target ?? globalTarget}
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={500}
                              placeholder={String(globalTarget)}
                              value={targetEdits[m.id] ?? ''}
                              onChange={(e) =>
                                setTargetEdits((prev) => ({ ...prev, [m.id]: e.target.value }))
                              }
                              className="w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-mono text-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTarget(m)}
                              className="rounded-lg bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-slate-800"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">N/A</span>
                        )}
                      </td>
                      <td className="py-3 font-mono font-bold text-slate-900">{m.total_added}</td>
                      <td className="py-3 font-mono font-semibold text-amber-700">{m.lead_count}</td>
                      <td className="py-3 font-mono font-bold text-emerald-700">{m.approved_count}</td>
                      <td className="py-3 text-right">
                        {m.role === 'normal_admin' ? (
                          <button
                            type="button"
                            onClick={() => handleToggle(m)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                              Number(m.is_active) === 1
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-rose-50 text-rose-800 border-rose-200'
                            }`}
                          >
                            <Power className="h-3 w-3" />
                            {Number(m.is_active) === 1 ? 'Active' : 'Disabled'}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">Always Active</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
