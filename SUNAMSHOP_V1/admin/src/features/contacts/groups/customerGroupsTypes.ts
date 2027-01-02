export interface GroupRow {
  id: number;
  name: string;
  amount: string;
  price_calculation_type: 'percentage' | 'selling_price_group';
  selling_price_group_id: number | null;
  selling_price_group_name: string | null;
}

export function getCustomerGroupColumns(isBn: boolean) {
  return [
    { key: 'name', label: isBn ? 'গ্রুপের নাম' : 'Group Name' },
    { key: 'type', label: isBn ? 'মূল্য নির্ধারণের ধরন' : 'Calculation Type' },
    { key: 'rate', label: isBn ? 'হিসাবের হার (%)' : 'Calculation Rate (%)' },
    { key: 'spg', label: isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group' },
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
  ];
}

export function getCustomerGroupExportConfig(isBn: boolean, filteredGroups: GroupRow[]) {
  return {
    filename: 'customer-groups',
    title: isBn ? 'ক্রেতার গ্রুপসমূহ' : 'Customer Groups',
    headers: [
      isBn ? 'গ্রুপের নাম' : 'Group Name',
      isBn ? 'মূল্য নির্ধারণের ধরন' : 'Calculation Type',
      isBn ? 'হিসাবের হার (%)' : 'Calculation Rate (%)',
      isBn ? 'বিক্রয় মূল্যের গ্রুপ' : 'Selling Price Group',
    ],
    rows: filteredGroups.map((g) => [
      g.name,
      g.price_calculation_type === 'percentage' ? 'Percentage' : 'Selling Price Group',
      g.price_calculation_type === 'percentage' ? `${Number(g.amount).toFixed(2)}%` : '—',
      g.selling_price_group_name || '—',
    ]),
  };
}
