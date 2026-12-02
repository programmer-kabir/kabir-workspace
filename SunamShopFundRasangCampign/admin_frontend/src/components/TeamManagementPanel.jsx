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
      setForm({ name: '', designation: 'Field Coordinator', email: '', password: '', daily_target: '' });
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

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
        <div className="flex items-center gap-2.5 mb-2">
          <UserPlus className="h-5 w-5 text-indigo-400" />
          <h3 className="text-lg font-bold text-white">নতুন নরমাল অ্যাডমিন তৈরি করুন</h3>
        </div>
        <p className="text-xs text-slate-400 mb-5">
          নরমাল অ্যাডমিনরা নিজস্ব অ্যাকাউন্ট দিয়ে লগইন করে নতুন আগ্রহী ব্যক্তি অ্যাড করতে পারবেন। আপনি এখান থেকে দেখতে পারবেন কে কয়জন অ্যাড করেছেন।
        </p>

        {err && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{err}</span>
          </div>
        )}
        {msg && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{msg}</span>
          </div>
        )}

        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">নাম *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="যেমন: মো: করিম মিয়া"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">পদবি *</label>
            <input
              type="text"
              required
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">লগইন ইমেইল *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="staff@sunamshop.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">পাসওয়ার্ড (৬+ অক্ষর) *</label>
            <input
              type="text"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              দৈনিক বেস টার্গেট (খালি রাখলে ডিফল্ট {globalTarget})
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={form.daily_target}
              onChange={(e) => setForm({ ...form, daily_target: e.target.value })}
              placeholder={String(globalTarget)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              নরমাল অ্যাডমিন তৈরি করুন
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Users className="h-5 w-5 text-emerald-400" />
          <h3 className="text-base font-bold text-white">টিম পারফরম্যান্স ও অ্যাডমিন তালিকা</h3>
        </div>

        {loading ? (
          <p className="text-xs text-slate-400">লোড হচ্ছে...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-3 font-semibold">নাম ও পদবি</th>
                  <th className="pb-3 font-semibold">রোল</th>
                  <th className="pb-3 font-semibold">আজকের লিড / বেস টার্গেট</th>
                  <th className="pb-3 font-semibold">মোট অ্যাড</th>
                  <th className="pb-3 font-semibold">Lead (অপেক্ষমাণ)</th>
                  <th className="pb-3 font-semibold">Confirmed</th>
                  <th className="pb-3 font-semibold text-right">স্ট্যাটাস</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {teams.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3">
                      <p className="font-bold text-white">{m.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {m.designation} • {m.email}
                      </p>
                    </td>
                    <td className="py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          m.role === 'super_admin'
                            ? 'bg-indigo-500/20 text-indigo-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {m.role === 'super_admin' ? 'Super Admin' : 'Normal Admin'}
                      </span>
                    </td>
                    <td className="py-3">
                      {m.role === 'normal_admin' ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-amber-300 mr-1">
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
                            className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-mono text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveTarget(m)}
                            className="rounded-lg bg-indigo-600/80 px-2 py-1 text-[10px] font-semibold text-white hover:bg-indigo-500"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500">N/A</span>
                      )}
                    </td>
                    <td className="py-3 font-mono font-bold text-white">{m.total_added}</td>
                    <td className="py-3 font-mono text-amber-300">{m.lead_count}</td>
                    <td className="py-3 font-mono font-bold text-emerald-400">{m.approved_count}</td>
                    <td className="py-3 text-right">
                      {m.role === 'normal_admin' ? (
                        <button
                          type="button"
                          onClick={() => handleToggle(m)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            Number(m.is_active) === 1
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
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
        )}
      </div>
    </div>
  );
}
