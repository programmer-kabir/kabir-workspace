import { Building2, KeyRound, MapPin } from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';
import { Field, Section, type LocationOption } from './UserFormPrimitives';

interface UserFormBasicAndRoleSectionsProps {
  isBn: boolean;
  isEdit: boolean;
  prefix: string;
  setPrefix: (v: string) => void;
  firstName: string;
  setFirstName: (v: string) => void;
  lastName: string;
  setLastName: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  isActive: boolean;
  setIsActive: (v: boolean) => void;
  allowLogin: boolean;
  setAllowLogin: (v: boolean) => void;
  username: string;
  setUsername: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  confirmPassword: string;
  setConfirmPassword: (v: string) => void;
  roleId: string;
  setRoleId: (v: string) => void;
  roleOptions: { value: string; label: string }[];
  locations: LocationOption[];
  locationIds: number[];
  toggleLocation: (id: number) => void;
  toggleAllLocations: () => void;
}

export function UserFormBasicAndRoleSections({
  isBn,
  isEdit,
  prefix,
  setPrefix,
  firstName,
  setFirstName,
  lastName,
  setLastName,
  email,
  setEmail,
  isActive,
  setIsActive,
  allowLogin,
  setAllowLogin,
  username,
  setUsername,
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  roleId,
  setRoleId,
  roleOptions,
  locations,
  locationIds,
  toggleLocation,
  toggleAllLocations,
}: UserFormBasicAndRoleSectionsProps) {
  const allLocSelected = locations.length > 0 && locations.every((l) => locationIds.includes(l.id));
  return (
    <>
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
          <Field label={isBn ? 'শেষ নাম' : 'Last Name'} value={lastName} onChange={setLastName} />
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

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-1">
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
                  ? 'পাসওয়ার্ড (পরিবর্তন করতে চাইলে)'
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
          <Field
            label={isBn ? 'কনফার্ম পাসওয়ার্ড' : 'Confirm Password'}
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            required={(!isEdit && allowLogin) || password !== ''}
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
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <MapPin className="w-3.5 h-3.5" />
              <span>{isBn ? 'অনুমোদিত শাখাসমূহ (Access locations)' : 'Access locations'}</span>
            </div>
            {locations.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allLocSelected}
                  onChange={toggleAllLocations}
                  className="rounded border-slate-300 accent-sky-600"
                />
                <span>{isBn ? 'সব শাখা (All Locations)' : 'All Locations'}</span>
              </label>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {locations.map((loc) => {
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
    </>
  );
}
