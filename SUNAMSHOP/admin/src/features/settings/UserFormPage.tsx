import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  BadgePercent,
  Building2,
  KeyRound,
  Landmark,
  Loader2,
  MapPin,
  Save,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { SelectField } from '../../components/ui/SelectField';
import type { StaffUser } from './UsersListPage';

interface RoleOption {
  id: number;
  name: string;
  display_name: string;
}

interface LocationOption {
  id: number;
  location_id: string;
  name: string;
}

export function UserFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const { data: meta } = useQuery({
    queryKey: ['admin-users-meta'],
    queryFn: () =>
      apiRequest<{ roles: RoleOption[]; locations: LocationOption[] }>('/settings/users'),
  });

  const { data: userDetail, isLoading } = useQuery({
    queryKey: ['admin-user-detail', id],
    queryFn: () => apiRequest<{ user: StaffUser }>(`/settings/users?id=${id}`),
    enabled: isEdit,
  });

  const [prefix, setPrefix] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [allowLogin, setAllowLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState<string>('');
  const [locationIds, setLocationIds] = useState<number[]>([]);
  const [cmmsnPercent, setCmmsnPercent] = useState('0.00');
  const [maxDiscountPercent, setMaxDiscountPercent] = useState('');
  const [selectedContacts, setSelectedContacts] = useState(false);

  const [moreInfo, setMoreInfo] = useState<Record<string, string>>({});
  const [bankDetails, setBankDetails] = useState<Record<string, string>>({});
  const [hrmDetails, setHrmDetails] = useState<Record<string, string>>({});

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEdit && meta?.roles?.length && !roleId) {
      setRoleId(String(meta.roles[0].id));
    }
    if (!isEdit && meta?.locations?.length && locationIds.length === 0) {
      setLocationIds([meta.locations[0].id]);
    }
  }, [isEdit, meta, roleId, locationIds.length]);

  useEffect(() => {
    const u = userDetail?.user;
    if (!u) return;
    setPrefix(u.prefix ?? '');
    setFirstName(u.first_name ?? '');
    setLastName(u.last_name ?? '');
    setEmail(u.email ?? '');
    setIsActive(Boolean(u.is_active));
    setAllowLogin(Boolean(u.allow_login));
    setUsername(u.username ?? '');
    setRoleId(u.role_id ? String(u.role_id) : '');
    setLocationIds(Array.isArray(u.location_ids_json) ? u.location_ids_json : []);
    setCmmsnPercent(String(u.cmmsn_percent ?? '0.00'));
    setMaxDiscountPercent(u.max_sales_discount_percent ?? '');
    setSelectedContacts(Boolean(u.selected_contacts));
    setMoreInfo(u.more_info_json ?? {});
    setBankDetails(u.bank_details_json ?? {});
    setHrmDetails(u.hrm_details_json ?? {});
  }, [userDetail]);

  const toggleLocation = (locId: number) => {
    setLocationIds((prev) =>
      prev.includes(locId) ? prev.filter((x) => x !== locId) : [...prev, locId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await apiRequest(isEdit ? `/settings/users?id=${id}` : '/settings/users', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          prefix,
          first_name: firstName,
          last_name: lastName,
          email,
          is_active: isActive ? 1 : 0,
          allow_login: allowLogin ? 1 : 0,
          username,
          password,
          role_id: roleId ? Number(roleId) : null,
          location_ids: locationIds,
          cmmsn_percent: Number(cmmsnPercent || 0),
          max_sales_discount_percent: maxDiscountPercent,
          selected_contacts: selectedContacts ? 1 : 0,
          more_info: moreInfo,
          bank_details: bankDetails,
          hrm_details: hrmDetails,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      navigate('/users');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save user.');
    } finally {
      setSubmitting(false);
    }
  };

  const roleOptions = (meta?.roles ?? []).map((r) => ({
    value: String(r.id),
    label: `${r.display_name} (${r.name})`,
  }));

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isEdit
                ? isBn
                  ? 'ব্যবহারকারীর তথ্য এডিট করুন'
                  : 'Edit User'
                : isBn
                  ? 'নতুন ব্যবহারকারী যোগ করুন'
                  : 'Add User'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'স্টাফের সাধারণ তথ্য, লগইন রোল, শাখা ও ব্যাংক বিবরণ পূরণ করুন'
                : 'Configure personal details, role permissions, branch access, and payroll info'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/users')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {isBn ? 'ফিরে যান' : 'Back to Users'}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isEdit && isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-500/15 p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{isBn ? 'ব্যবহারকারীর তথ্য লোড হচ্ছে...' : 'Loading user profile...'}</span>
        </div>
      ) : (
        <>
          {/* Basic Info */}
          <Section
            icon={Building2}
            title={isBn ? 'সাধারণ তথ্য (Basic Information)' : 'Basic Information'}
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Field label="Prefix" value={prefix} onChange={setPrefix} placeholder="Mr. / Ms." />
              <Field
                label={isBn ? 'প্রথম নাম *' : 'First Name *'}
                value={firstName}
                onChange={setFirstName}
                required
              />
              <Field
                label={isBn ? 'শেষ নাম' : 'Last Name'}
                value={lastName}
                onChange={setLastName}
              />
              <Field
                label={isBn ? 'ইমেইল *' : 'Email *'}
                type="email"
                value={email}
                onChange={setEmail}
                required
              />
            </div>

            <div className="pt-1">
              <label
                className={`inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs cursor-pointer transition ${
                  isActive
                    ? 'border-emerald-500/40 bg-emerald-500/8 text-slate-900 font-semibold'
                    : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-slate-300 accent-emerald-600"
                />
                <span>{isBn ? 'অ্যাকাউন্ট সক্রিয়? (Is active)' : 'Is active ?'}</span>
              </label>
            </div>
          </Section>

          {/* Roles and Permissions */}
          <Section
            icon={KeyRound}
            title={isBn ? 'রোল, লগইন ও শাখার অনুমতি' : 'Roles, Credentials & Locations'}
          >
            <div>
              <label
                className={`inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs cursor-pointer transition ${
                  allowLogin
                    ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                    : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
                }`}
              >
                <input
                  type="checkbox"
                  checked={allowLogin}
                  onChange={(e) => setAllowLogin(e.target.checked)}
                  className="rounded border-slate-300 accent-sky-600"
                />
                <span>{isBn ? 'সিস্টেমে লগইন অনুমোদিত (Allow login)' : 'Allow login'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <Field
                label={isBn ? 'ইউজারনেম' : 'Username'}
                value={username}
                onChange={setUsername}
                placeholder="Leave blank to use email"
              />
              <Field
                label={
                  isEdit
                    ? isBn
                      ? 'পাসওয়ার্ড (পরিবর্তন করতে চাইলে লিখুন)'
                      : 'Password (leave blank to keep)'
                    : isBn
                      ? 'পাসওয়ার্ড *'
                      : 'Password *'
                }
                type="password"
                value={password}
                onChange={setPassword}
                required={!isEdit && allowLogin}
              />
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isBn ? 'ভূমিকা *' : 'Role *'}
                </label>
                <SelectField
                  value={roleId}
                  onChange={setRoleId}
                  searchable={false}
                  options={roleOptions}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-500/12">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 mb-2">
                <MapPin className="w-3.5 h-3.5" />
                <span>{isBn ? 'অনুমোদিত শাখাসমূহ (Access locations)' : 'Access locations'}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {(meta?.locations ?? []).map((loc) => {
                  const checked = locationIds.includes(loc.id);
                  return (
                    <label
                      key={loc.id}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition ${
                        checked
                          ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                          : 'border-slate-500/15 bg-slate-500/4 text-slate-600 hover:bg-slate-500/8'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleLocation(loc.id)}
                        className="rounded border-slate-300 accent-sky-600"
                      />
                      <span>
                        {loc.name} ({loc.location_id})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </Section>

          {/* Sales */}
          <Section icon={BadgePercent} title={isBn ? 'বিক্রয় ও কমিশন (Sales)' : 'Sales Settings'}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <Field
                label={isBn ? 'সেলস কমিশনের হার (%)' : 'Sales Commission Percentage (%)'}
                type="number"
                value={cmmsnPercent}
                onChange={setCmmsnPercent}
              />
              <Field
                label="Max sales discount percent"
                type="number"
                value={maxDiscountPercent}
                onChange={setMaxDiscountPercent}
                placeholder="No limit"
              />
              <div>
                <label
                  className={`inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs cursor-pointer transition ${
                    selectedContacts
                      ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                      : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedContacts}
                    onChange={(e) => setSelectedContacts(e.target.checked)}
                    className="rounded border-slate-300 accent-sky-600"
                  />
                  <span>Allow Selected Contacts</span>
                </label>
              </div>
            </div>
          </Section>

          {/* HRM & Payroll + Bank */}
          <Section
            icon={Landmark}
            title={
              isBn
                ? 'এইচআরএম, বেতন ও ব্যাংক তথ্য (HRM & Bank Details)'
                : 'HRM Details, Payroll & Bank Details'
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Field
                label="Department"
                value={hrmDetails.department ?? ''}
                onChange={(v) => setHrmDetails((p) => ({ ...p, department: v }))}
              />
              <Field
                label="Designation"
                value={hrmDetails.designation ?? ''}
                onChange={(v) => setHrmDetails((p) => ({ ...p, designation: v }))}
              />
              <Field
                label="Basic salary"
                value={hrmDetails.basic_salary ?? ''}
                onChange={(v) => setHrmDetails((p) => ({ ...p, basic_salary: v }))}
              />
              <Field
                label="Pay Components"
                value={hrmDetails.pay_components ?? ''}
                onChange={(v) => setHrmDetails((p) => ({ ...p, pay_components: v }))}
              />
              <Field
                label={isBn ? 'মোবাইল নম্বর' : 'Contact Number'}
                value={moreInfo.contact_number ?? ''}
                onChange={(v) => setMoreInfo((p) => ({ ...p, contact_number: v }))}
              />
              <Field
                label="Account Holder's Name"
                value={bankDetails.account_holder_name ?? ''}
                onChange={(v) => setBankDetails((p) => ({ ...p, account_holder_name: v }))}
              />
              <Field
                label={isBn ? 'হিসাব নম্বর' : 'Account Number'}
                value={bankDetails.account_number ?? ''}
                onChange={(v) => setBankDetails((p) => ({ ...p, account_number: v }))}
              />
              <Field
                label="Bank Name"
                value={bankDetails.bank_name ?? ''}
                onChange={(v) => setBankDetails((p) => ({ ...p, bank_name: v }))}
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-500/15">
              <button
                type="button"
                onClick={() => navigate('/users')}
                className="px-4 py-2.5 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {submitting
                  ? isBn
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : isEdit
                    ? isBn
                      ? 'আপডেট করুন'
                      : 'Update User'
                    : isBn
                      ? 'সেভ করুন'
                      : 'Save User'}
              </button>
            </div>
          </Section>
        </>
      )}
    </form>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
      <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
        <Icon className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
        <span>{title}</span>
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] font-semibold text-slate-600 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
      />
    </div>
  );
}
