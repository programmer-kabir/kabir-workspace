import { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '../layouts/AdminLayout';
import { LoginPage } from '../features/auth/LoginPage';
import { lazyPage, RequireAuth, RequirePermission } from './routeGuards';
import { renderAdminAndCatalogRoutes } from './adminAndCatalogRoutes';
import { renderOperationsRoutes } from './operationsRoutes';
import { renderReportsAndSettingsRoutes } from './reportsAndSettingsRoutes';

const ProfilePage = lazyPage(() => import('../features/auth/ProfilePage'), 'ProfilePage');
const DashboardPage = lazyPage(() => import('../features/dashboard/DashboardPage'), 'DashboardPage');
const DownloadAppPage = lazyPage(() => import('../features/support/DownloadAppPage'), 'DownloadAppPage');
const UserGuidesPage = lazyPage(() => import('../features/support/UserGuidesPage'), 'UserGuidesPage');
const InvestorsListPage = lazyPage(() => import('../features/investors/InvestorsListPage'), 'InvestorsListPage');
const ProfitDistributionPage = lazyPage(() => import('../features/investors/ProfitDistributionPage'), 'ProfitDistributionPage');
const CompanyAgreementPage = lazyPage(() => import('../features/investors/CompanyAgreementPage'), 'CompanyAgreementPage');

export function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center text-xs text-slate-500">
          লোড হচ্ছে...
        </div>
      }
    >
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/"
          element={
            <RequireAuth>
              <AdminLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/home" replace />} />
          <Route path="home" element={<DashboardPage />} />
          <Route path="user/profile" element={<ProfilePage />} />
          <Route path="download-app" element={<DownloadAppPage />} />
          <Route path="user-guides" element={<UserGuidesPage />} />
          <Route
            path="investors"
            element={
              <RequirePermission permission="investor.view">
                <InvestorsListPage />
              </RequirePermission>
            }
          />
          <Route
            path="investors/profit-distribution"
            element={
              <RequirePermission permission="investor.view">
                <ProfitDistributionPage />
              </RequirePermission>
            }
          />
          <Route
            path="investors/agreement"
            element={
              <RequirePermission permission={['agreement.view', 'agreement.manage']}>
                <CompanyAgreementPage />
              </RequirePermission>
            }
          />

          {renderAdminAndCatalogRoutes()}
          {renderOperationsRoutes()}
          {renderReportsAndSettingsRoutes()}

          <Route path="*" element={<Navigate to="/home" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
