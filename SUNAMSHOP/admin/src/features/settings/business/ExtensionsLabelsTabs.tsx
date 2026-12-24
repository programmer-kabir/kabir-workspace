import { Lock, Unlock } from 'lucide-react';
import {
  MODULE_LIST,
  PREFIX_FIELDS,
  ToggleCard,
  type BusinessSettingsData,
  type GetGroupFieldFn,
  type SetGroupFieldFn,
  type TabKey,
} from './businessSettingsConfig';

interface ExtensionsLabelsTabsProps {
  activeTab: Extract<TabKey, 'prefixes' | 'reward_points' | 'modules' | 'custom_labels'>;
  isBn: boolean;
  data: BusinessSettingsData | undefined;
  getGroupField: GetGroupFieldFn;
  setGroupField: SetGroupFieldFn;
  accessCode: string;
  setAccessCode: (val: string) => void;
  unlockError: string | null;
  onUnlockModules: () => Promise<void>;
}

export function ExtensionsLabelsTabs({
  activeTab,
  isBn,
  data,
  getGroupField,
  setGroupField,
  accessCode,
  setAccessCode,
  unlockError,
  onUnlockModules,
}: ExtensionsLabelsTabsProps) {
  if (activeTab === 'prefixes') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {PREFIX_FIELDS.map(([k, label]) => (
          <div key={k}>
            <label className="block font-semibold opacity-80 mb-1.5">{label}</label>
            <input
              value={getGroupField('prefixes', k, '')}
              onChange={(e) => setGroupField('prefixes', k, e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-500/25 rounded-xl font-mono"
            />
          </div>
        ))}
      </div>
    );
  }

  if (activeTab === 'reward_points') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <ToggleCard
            checked={getGroupField('reward_points', 'enable_rp', false)}
            onChange={(v) => setGroupField('reward_points', 'enable_rp', v)}
            label="Enable Reward Point"
          />
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Reward Point Display Name</label>
            <input
              value={getGroupField('reward_points', 'rp_name', 'Reward Points')}
              onChange={(e) => setGroupField('reward_points', 'rp_name', e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-500/25 rounded-xl"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-500/15 pt-4">
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Amount spend for unit point</label>
            <input
              type="number"
              step="0.01"
              value={String(getGroupField('reward_points', 'amount_for_unit_rp', '1.00'))}
              onChange={(e) => setGroupField('reward_points', 'amount_for_unit_rp', e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Min order total (earn)</label>
            <input
              type="number"
              step="0.01"
              value={String(getGroupField('reward_points', 'min_order_total_for_rp', '1.00'))}
              onChange={(e) => setGroupField('reward_points', 'min_order_total_for_rp', e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Max points per order</label>
            <input
              type="number"
              value={String(getGroupField('reward_points', 'max_rp_per_order', ''))}
              onChange={(e) => setGroupField('reward_points', 'max_rp_per_order', e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Redeem amount per unit point</label>
            <input
              type="number"
              step="0.01"
              value={String(getGroupField('reward_points', 'redeem_amount_per_unit_rp', '1.00'))}
              onChange={(e) => setGroupField('reward_points', 'redeem_amount_per_unit_rp', e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Min redeem point</label>
            <input
              type="number"
              value={String(getGroupField('reward_points', 'min_redeem_point', ''))}
              onChange={(e) => setGroupField('reward_points', 'min_redeem_point', e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Max redeem point per order</label>
            <input
              type="number"
              value={String(getGroupField('reward_points', 'max_redeem_point', ''))}
              onChange={(e) => setGroupField('reward_points', 'max_redeem_point', e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
            />
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'modules') {
    return (
      <div className="space-y-4">
        {!data?.modules_unlocked ? (
          <div className="max-w-md bg-amber-500/10 border border-amber-500/25 rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-amber-800 font-bold">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Verify the module access code to access module settings for 10 minutes.</span>
            </div>
            {unlockError && <div className="text-rose-600 text-xs font-medium">{unlockError}</div>}
            <div className="flex gap-2">
              <input
                type="password"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                placeholder="Module access code (default: 1234)"
                className="flex-1 px-3 py-2 border border-amber-500/30 rounded-xl bg-white"
              />
              <button
                type="button"
                onClick={() => void onUnlockModules()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>Unlock</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 text-emerald-700 bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2 rounded-xl font-semibold">
              <Unlock className="w-3.5 h-3.5" />
              <span>
                {isBn
                  ? 'মডিউল সেটিংস আনলক করা আছে (১০ মিনিটের জন্য সক্রিয়)'
                  : 'Modules unlocked (active for 10 minutes)'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {MODULE_LIST.map(([k, label]) => (
                <ToggleCard
                  key={k}
                  checked={getGroupField('modules', k, true)}
                  onChange={(v) => setGroupField('modules', k, v)}
                  label={label}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {[
        ['Custom Payment', 'custom_payment', 7],
        ['Contact Custom Field', 'contact_cf', 10],
        ['Product Custom Field', 'product_cf', 4],
        ['Location Custom Field', 'location_cf', 4],
        ['User Custom Field', 'user_cf', 4],
        ['Purchase Custom Field', 'purchase_cf', 4],
        ['Sell Custom Field', 'sell_cf', 4],
        ['Sale Shipping Custom Field', 'shipping_cf', 5],
      ].map(([title, prefix, count]) => (
        <div
          key={String(prefix)}
          className="rounded-xl border border-slate-500/15 bg-slate-500/3 p-3.5 space-y-2.5"
        >
          <h3 className="font-bold text-xs opacity-85">{title}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {Array.from({ length: Number(count) }, (_, i) => {
              const fieldKey = `${prefix}_${i + 1}`;
              return (
                <input
                  key={fieldKey}
                  placeholder={`${title} ${i + 1}`}
                  value={getGroupField('custom_labels', fieldKey, '')}
                  onChange={(e) => setGroupField('custom_labels', fieldKey, e.target.value)}
                  className="px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
