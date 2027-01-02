export interface AgentRow {
  id: number;
  prefix: string | null;
  first_name: string;
  last_name: string | null;
  name: string;
  email: string | null;
  contact_no: string;
  address: string;
  cmmsn_percent: number;
}

export function getAgentColumns(isBn: boolean) {
  return [
    { key: 'name', label: isBn ? 'নাম' : 'Agent Name' },
    { key: 'email', label: isBn ? 'ইমেইল' : 'Email' },
    { key: 'contact', label: isBn ? 'যোগাযোগ নম্বর' : 'Contact Number' },
    { key: 'address', label: isBn ? 'ঠিকানা' : 'Address' },
    { key: 'commission', label: isBn ? 'বিক্রয় কমিশন (%)' : 'Commission (%)' },
  ];
}

export function getAgentExportConfig(filteredRows: AgentRow[]) {
  return {
    filename: 'sales-commission-agents',
    title: 'Sales Commission Agents',
    headers: ['Name', 'Email', 'Contact Number', 'Address', 'Commission (%)'],
    rows: filteredRows.map((a) => [
      a.name,
      a.email ?? '-',
      a.contact_no || '-',
      a.address || '-',
      `${a.cmmsn_percent}%`,
    ]),
  };
}
