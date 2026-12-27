import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Loader2, UserPlus } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { StaffUser } from './UsersListPage';
import type { LocationOption, RoleOption } from './userForm/UserFormPrimitives';
import { UserFormBasicAndRoleSections } from './userForm/UserFormBasicAndRoleSections';
import { UserFormSalesAndHrmSections } from './userForm/UserFormSalesAndHrmSections';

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
  const [confirmPassword, setConfirmPassword] = useState('');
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

  const toggleAllLocations = () => {
    const allIds = (meta?.locations ?? []).map((l) => l.id);
    if (allIds.length > 0 && allIds.every((lid) => locationIds.includes(lid))) {
      setLocationIds([]);
    } else {
      setLocationIds(allIds);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== '' && password !== confirmPassword) {
      setError(isBn ? 'পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মেলেনি।' : 'Password and Confirm Password do not match.');
      return;
    }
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
          confirm_password: confirmPassword,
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
      if (isEdit && id) {
        await queryClient.invalidateQueries({ queryKey: ['admin-user-detail', id] });
      }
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
          <UserFormBasicAndRoleSections
            isBn={isBn}
            isEdit={isEdit}
            prefix={prefix}
            setPrefix={setPrefix}
            firstName={firstName}
            setFirstName={setFirstName}
            lastName={lastName}
            setLastName={setLastName}
            email={email}
            setEmail={setEmail}
            isActive={isActive}
            setIsActive={setIsActive}
            allowLogin={allowLogin}
            setAllowLogin={setAllowLogin}
            username={username}
            setUsername={setUsername}
            password={password}
            setPassword={setPassword}
            confirmPassword={confirmPassword}
            setConfirmPassword={setConfirmPassword}
            roleId={roleId}
            setRoleId={setRoleId}
            roleOptions={roleOptions}
            locations={meta?.locations ?? []}
            locationIds={locationIds}
            toggleLocation={toggleLocation}
            toggleAllLocations={toggleAllLocations}
          />

          <UserFormSalesAndHrmSections
            isBn={isBn}
            isEdit={isEdit}
            cmmsnPercent={cmmsnPercent}
            setCmmsnPercent={setCmmsnPercent}
            maxDiscountPercent={maxDiscountPercent}
            setMaxDiscountPercent={setMaxDiscountPercent}
            selectedContacts={selectedContacts}
            setSelectedContacts={setSelectedContacts}
            hrmDetails={hrmDetails}
            setHrmDetails={setHrmDetails}
            moreInfo={moreInfo}
            setMoreInfo={setMoreInfo}
            bankDetails={bankDetails}
            setBankDetails={setBankDetails}
            submitting={submitting}
            onCancel={() => navigate('/users')}
          />
        </>
      )}
    </form>
  );
}
