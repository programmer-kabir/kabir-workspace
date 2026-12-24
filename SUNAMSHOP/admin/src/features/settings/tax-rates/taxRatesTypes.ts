export interface TaxRow {
  id: number;
  name: string;
  amount: string;
  for_tax_group: number;
  sub_tax_ids: number[];
  sub_tax_names: string[];
}

export function getRateColumns(isBn: boolean) {
  return [
    { key: 'name', label: isBn ? 'নাম' : 'Name' },
    { key: 'rate', label: 'Tax Rate %' },
    { key: 'scope', label: isBn ? 'ব্যবহার' : 'Scope' },
  ];
}

export function getGroupColumns(isBn: boolean) {
  return [
    { key: 'name', label: isBn ? 'নাম' : 'Name' },
    { key: 'rate', label: 'Tax Rate %' },
    { key: 'sub_taxes', label: 'Sub taxes' },
  ];
}

export function buildRateExportConfig(rows: TaxRow[]) {
  return {
    filename: 'tax-rates',
    title: 'Tax Rates',
    headers: ['Name', 'Tax Rate %', 'For Tax Group Only'],
    rows: rows.map((r) => [r.name, `${Number(r.amount)}%`, r.for_tax_group ? 'Yes' : 'No']),
  };
}

export function buildGroupExportConfig(rows: TaxRow[]) {
  return {
    filename: 'tax-groups',
    title: 'Tax Groups',
    headers: ['Name', 'Tax Rate %', 'Sub Taxes'],
    rows: rows.map((g) => [g.name, `${Number(g.amount)}%`, g.sub_tax_names.join(', ') || '-']),
  };
}
