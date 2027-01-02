import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { usePermission } from '../../lib/permissions';
import { DashboardAlertTables } from './components/DashboardAlertTables';
import { DashboardAlertTabsBar } from './components/DashboardAlertTabsBar';
import { DashboardHeaderBar } from './components/DashboardHeaderBar';
import { DashboardKpiAndChart } from './components/DashboardKpiAndChart';
import { DashboardQuickLinksCard } from './components/DashboardQuickLinksCard';
import type {
  AlertTabKey,
  ChartPoint,
  DashboardTotals,
  PurchaseDueItem,
  QuotationItem,
  SalesDueItem,
  StockAlertItem,
  StockExpiryItem,
} from './components/dashboardTypes';

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { business, locations } = useAuth();
  const canHomeOrReport = usePermission(['home.view', 'report.view']);
  const canPurchaseDues = usePermission(['home.view', 'purchase.view', 'report.view']);
  const canSellDues = usePermission(['home.view', 'sell.view', 'report.view']);
  const canStockAlert = usePermission(['home.view', 'report.view', 'product.view']);
  const canQuotations = usePermission(['home.view', 'quotation.view', 'sell.view']);
  const canPosCreate = usePermission('pos.create');
  const canPosView = usePermission('pos.view');

  const [datePreset, setDatePreset] = useState('today');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [locationId, setLocationId] = useState<string>('');
  const [activeAlertTab, setActiveAlertTab] = useState<AlertTabKey>('stock_alert');

  const qs = new URLSearchParams();
  if (datePreset !== 'custom') {
    qs.set('preset', datePreset);
  } else {
    if (customStart) qs.set('start_date', customStart);
    if (customEnd) qs.set('end_date', customEnd);
  }
  if (locationId) qs.set('location_id', locationId);
  const locParam = locationId ? `?location_id=${locationId}` : '';

  const { data: totals } = useQuery({
    queryKey: ['admin-dashboard-totals', datePreset, customStart, customEnd, locationId],
    queryFn: () => apiRequest<DashboardTotals>(`/dashboard/totals?${qs.toString()}`),
    enabled: canHomeOrReport,
  });

  const { data: chartRes } = useQuery({
    queryKey: ['admin-dashboard-chart', locationId],
    queryFn: () => apiRequest<{ points: ChartPoint[] }>(`/dashboard/sales-chart${locParam}`),
    enabled: canHomeOrReport,
  });

  const { data: stockAlerts } = useQuery({
    queryKey: ['admin-dash-stock-alert', locationId],
    queryFn: () => apiRequest<{ items: StockAlertItem[] }>(`/dashboard/stock-alert${locParam}`),
    enabled: canStockAlert,
  });

  const { data: purchaseDues } = useQuery({
    queryKey: ['admin-dash-pur-dues', locationId],
    queryFn: () => apiRequest<{ dues: PurchaseDueItem[] }>(`/dashboard/purchase-dues${locParam}`),
    enabled: canPurchaseDues,
  });

  const { data: salesDues } = useQuery({
    queryKey: ['admin-dash-sell-dues', locationId],
    queryFn: () => apiRequest<{ dues: SalesDueItem[] }>(`/dashboard/sales-dues${locParam}`),
    enabled: canSellDues,
  });

  const { data: stockExpiry } = useQuery({
    queryKey: ['admin-dash-expiry', locationId],
    queryFn: () => apiRequest<{ items: StockExpiryItem[] }>(`/dashboard/stock-expiry${locParam}`),
    enabled: canHomeOrReport,
  });

  const { data: quotations } = useQuery({
    queryKey: ['admin-dash-quotations', locationId],
    queryFn: () => apiRequest<{ quotations: QuotationItem[] }>(`/dashboard/quotations${locParam}`),
    enabled: canQuotations,
  });

  if (!canHomeOrReport && (canPosCreate || canPosView)) {
    return <Navigate to={canPosCreate ? '/pos/create' : '/pos'} replace />;
  }

  return (
    <div className="space-y-5">
      <DashboardHeaderBar
        isBn={isBn}
        business={business}
        locations={locations}
        locationId={locationId}
        setLocationId={setLocationId}
        datePreset={datePreset}
        setDatePreset={setDatePreset}
        customStart={customStart}
        setCustomStart={setCustomStart}
        customEnd={customEnd}
        setCustomEnd={setCustomEnd}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <DashboardKpiAndChart
          isBn={isBn}
          t={t}
          businessName={business?.name}
          activeLocId={locations[0]?.location_id}
          totals={totals}
          points={chartRes?.points ?? []}
        />
        <DashboardQuickLinksCard isBn={isBn} t={t} />
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <DashboardAlertTabsBar
          isBn={isBn}
          activeAlertTab={activeAlertTab}
          setActiveAlertTab={setActiveAlertTab}
          counts={{
            stockAlert: (stockAlerts?.items ?? []).length,
            purchaseDues: (purchaseDues?.dues ?? []).length,
            salesDues: (salesDues?.dues ?? []).length,
            stockExpiry: (stockExpiry?.items ?? []).length,
            quotations: (quotations?.quotations ?? []).length,
          }}
        />
        <DashboardAlertTables
          isBn={isBn}
          activeAlertTab={activeAlertTab}
          stockAlertItems={stockAlerts?.items ?? []}
          purchaseDues={purchaseDues?.dues ?? []}
          salesDues={salesDues?.dues ?? []}
          stockExpiryItems={stockExpiry?.items ?? []}
          quotations={quotations?.quotations ?? []}
        />
      </div>
    </div>
  );
}
