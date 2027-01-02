import { Link } from 'react-router-dom';
import { UserCheck } from 'lucide-react';
import { Can } from '../../../lib/permissions';
import { Modal } from '../../../components/ui/Modal';
import type { StaffUser } from './usersListTypes';

interface UserViewModalProps {
  isBn: boolean;
  viewingUser: StaffUser | null;
  onClose: () => void;
}

export function UserViewModal({ isBn, viewingUser, onClose }: UserViewModalProps) {
  return (
    <Modal
      open={Boolean(viewingUser)}
      title={isBn ? 'ব্যবহারকারীর বিস্তারিত তথ্য' : 'User Profile Details'}
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      {viewingUser && (
        <div className="space-y-4 text-xs">
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-500/6 border border-slate-500/15">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--ss-accent) 14%, transparent)',
                color: 'var(--ss-accent)',
              }}
            >
              {(viewingUser.first_name || viewingUser.username || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-sm text-slate-900 truncate">
                {[viewingUser.prefix, viewingUser.first_name, viewingUser.last_name]
                  .filter(Boolean)
                  .join(' ') || viewingUser.username}
              </div>
              <div className="text-slate-500 truncate">@{viewingUser.username}</div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                viewingUser.is_active
                  ? 'bg-emerald-500/12 text-emerald-700'
                  : 'bg-slate-500/12 text-slate-600'
              }`}
            >
              {viewingUser.is_active ? 'Active' : 'Inactive'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Detail
              label={isBn ? 'নাম' : 'Full Name'}
              value={
                [viewingUser.prefix, viewingUser.first_name, viewingUser.last_name]
                  .filter(Boolean)
                  .join(' ') || '—'
              }
            />
            <Detail label={isBn ? 'ইউজারনেম' : 'Username'} value={viewingUser.username} />
            <Detail label={isBn ? 'ইমেইল' : 'Email'} value={viewingUser.email ?? '—'} />
            <Detail
              label={isBn ? 'ভূমিকা' : 'Role'}
              value={viewingUser.role_display_name ?? viewingUser.role_name ?? '—'}
            />
            <Detail
              label="Sales Commission %"
              value={`${viewingUser.cmmsn_percent ?? '0.00'}%`}
            />
            <Detail
              label="Max Discount %"
              value={viewingUser.max_sales_discount_percent || 'No limit'}
            />
            <Detail label="Department" value={viewingUser.hrm_details_json?.department || '—'} />
            <Detail label="Designation" value={viewingUser.hrm_details_json?.designation || '—'} />
            <Detail label="Basic Salary" value={viewingUser.hrm_details_json?.basic_salary || '—'} />
            <Detail label="Bank Name" value={viewingUser.bank_details_json?.bank_name || '—'} />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <Can permission="user.update">
              <Link
                to={`/users/${viewingUser.id}/edit`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold text-white"
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
              >
                <UserCheck className="w-3.5 h-3.5" />
                {isBn ? 'প্রোফাইল এডিট করুন' : 'Edit Profile'}
              </Link>
            </Can>
          </div>
        </div>
      )}
    </Modal>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2.5 rounded-xl bg-slate-500/5 border border-slate-500/12">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="font-semibold text-slate-800 mt-0.5 break-all">{value}</div>
    </div>
  );
}
