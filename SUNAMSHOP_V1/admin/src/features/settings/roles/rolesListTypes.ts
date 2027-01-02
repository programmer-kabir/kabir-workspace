export interface RoleRow {
  id: number;
  name: string;
  display_name: string;
  is_system: number;
  permissions_count: number;
}

export function getRolesColumns(isBn: boolean) {
  return [
    { key: 'name', label: isBn ? 'ভূমিকাসমূহ' : 'Role Name' },
    { key: 'slug', label: 'Slug' },
    { key: 'permissions', label: 'Assigned Permissions' },
    { key: 'type', label: isBn ? 'ধরন' : 'Role Type' },
  ];
}

export function getRolesExportConfig(filteredRoles: RoleRow[]) {
  return {
    filename: 'roles',
    title: 'Manage Roles',
    headers: ['Role Name', 'Slug', 'Assigned Permissions', 'Type'],
    rows: filteredRoles.map((r) => [
      r.display_name,
      r.name,
      `${r.permissions_count} permissions`,
      r.is_system ? 'System Admin' : 'Custom',
    ]),
  };
}
