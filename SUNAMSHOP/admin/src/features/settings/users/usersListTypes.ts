export interface StaffUser {
  id: number;
  prefix: string | null;
  first_name: string;
  last_name: string | null;
  username: string;
  email: string | null;
  role_id: number | null;
  role_name: string | null;
  role_display_name: string | null;
  allow_login: number;
  is_active: number;
  cmmsn_percent: string;
  max_sales_discount_percent: string | null;
  selected_contacts?: number;
  location_ids_json: number[];
  more_info_json: Record<string, string>;
  bank_details_json: Record<string, string>;
  hrm_details_json: Record<string, string>;
}

export function getUsersColumns(isBn: boolean) {
  return [
    { key: 'username', label: isBn ? 'ইউজারনেম' : 'Username' },
    { key: 'name', label: isBn ? 'নাম' : 'Name' },
    { key: 'role', label: isBn ? 'ভূমিকা' : 'Role' },
    { key: 'email', label: isBn ? 'ইমেইল' : 'Email' },
    { key: 'login', label: isBn ? 'লগইন' : 'Login Access' },
    { key: 'status', label: isBn ? 'স্ট্যাটাস' : 'Status' },
  ];
}

export function getUsersExportConfig(filteredUsers: StaffUser[]) {
  return {
    filename: 'users',
    title: 'Users List',
    headers: ['Username', 'Name', 'Role', 'Email', 'Login Access', 'Status'],
    rows: filteredUsers.map((u) => [
      u.username,
      [u.prefix, u.first_name, u.last_name].filter(Boolean).join(' '),
      u.role_display_name ?? u.role_name ?? '',
      u.email ?? '',
      u.allow_login ? 'Allowed' : 'Disabled',
      u.is_active ? 'Active' : 'Inactive',
    ]),
  };
}
