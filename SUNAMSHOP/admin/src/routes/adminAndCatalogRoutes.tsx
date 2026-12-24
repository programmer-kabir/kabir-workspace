import { Route, useSearchParams } from 'react-router-dom';
import { lazyPage, RequirePermission } from './routeGuards';

const UsersListPage = lazyPage(() => import('../features/settings/UsersListPage'), 'UsersListPage');
const UserFormPage = lazyPage(() => import('../features/settings/UserFormPage'), 'UserFormPage');
const RolesListPage = lazyPage(() => import('../features/settings/RolesListPage'), 'RolesListPage');
const RoleFormPage = lazyPage(() => import('../features/settings/RoleFormPage'), 'RoleFormPage');
const LocationsListPage = lazyPage(() => import('../features/settings/LocationsListPage'), 'LocationsListPage');
const LocationSettingsPage = lazyPage(() => import('../features/settings/LocationSettingsPage'), 'LocationSettingsPage');
const TaxRatesPage = lazyPage(() => import('../features/settings/TaxRatesPage'), 'TaxRatesPage');
const ContactsListPage = lazyPage(() => import('../features/contacts/ContactsListPage'), 'ContactsListPage');
const ContactViewPage = lazyPage(() => import('../features/contacts/ContactViewPage'), 'ContactViewPage');
const CustomerGroupsPage = lazyPage(() => import('../features/contacts/CustomerGroupsPage'), 'CustomerGroupsPage');
const ImportContactsPage = lazyPage(() => import('../features/contacts/ImportContactsPage'), 'ImportContactsPage');
const ProductsListPage = lazyPage(() => import('../features/products/ProductsListPage'), 'ProductsListPage');
const ProductFormPage = lazyPage(() => import('../features/products/ProductFormPage'), 'ProductFormPage');
const PrintLabelsPage = lazyPage(() => import('../features/products/PrintLabelsPage'), 'PrintLabelsPage');
const BrandsPage = lazyPage(() => import('../features/products/BrandsPage'), 'BrandsPage');
const CategoriesPage = lazyPage(() => import('../features/products/CategoriesPage'), 'CategoriesPage');
const SellingPriceGroupsPage = lazyPage(() => import('../features/products/SellingPriceGroupsPage'), 'SellingPriceGroupsPage');
const UnitsPage = lazyPage(() => import('../features/products/UnitsPage'), 'UnitsPage');
const VariationsPage = lazyPage(() => import('../features/products/VariationsPage'), 'VariationsPage');
const WarrantiesPage = lazyPage(() => import('../features/products/WarrantiesPage'), 'WarrantiesPage');
const ImportOpeningStockPage = lazyPage(() => import('../features/products/ProductImportsPages'), 'ImportOpeningStockPage');
const ImportProductsPage = lazyPage(() => import('../features/products/ProductImportsPages'), 'ImportProductsPage');

function ContactsSubRoute({ defaultType }: { defaultType: 'customer' | 'supplier' }) {
  const [searchParams] = useSearchParams();
  if (searchParams.get('details')) {
    return <ContactViewPage />;
  }
  return <ContactsListPage defaultType={defaultType} />;
}

export function renderAdminAndCatalogRoutes() {
  return (
    <>
      <Route path="users" element={<RequirePermission permission="user.view"><UsersListPage /></RequirePermission>} />
      <Route path="users/create" element={<RequirePermission permission="user.create"><UserFormPage /></RequirePermission>} />
      <Route path="users/:id/edit" element={<RequirePermission permission="user.update"><UserFormPage /></RequirePermission>} />
      <Route path="roles" element={<RequirePermission permission="role.view"><RolesListPage /></RequirePermission>} />
      <Route path="roles/create" element={<RequirePermission permission="role.create"><RoleFormPage /></RequirePermission>} />
      <Route path="roles/:id/edit" element={<RequirePermission permission="role.update"><RoleFormPage /></RequirePermission>} />
      <Route path="business-location" element={<RequirePermission permission="settings.manage"><LocationsListPage /></RequirePermission>} />
      <Route path="business-location/:id/settings" element={<RequirePermission permission="settings.manage"><LocationSettingsPage /></RequirePermission>} />

      <Route path="contacts" element={<RequirePermission permission={['customer.view', 'supplier.view']}><ContactsListPage /></RequirePermission>} />
      <Route path="contacts/customers" element={<RequirePermission permission={['customer.view', 'supplier.view']}><ContactsSubRoute defaultType="customer" /></RequirePermission>} />
      <Route path="contacts/suppliers" element={<RequirePermission permission={['customer.view', 'supplier.view']}><ContactsSubRoute defaultType="supplier" /></RequirePermission>} />
      <Route path="contact/customers" element={<RequirePermission permission={['customer.view', 'supplier.view']}><ContactsSubRoute defaultType="customer" /></RequirePermission>} />
      <Route path="contact/suppliers" element={<RequirePermission permission={['customer.view', 'supplier.view']}><ContactsSubRoute defaultType="supplier" /></RequirePermission>} />
      <Route path="contacts/:id" element={<RequirePermission permission={['customer.view', 'supplier.view']}><ContactViewPage /></RequirePermission>} />
      <Route path="customers/:id" element={<RequirePermission permission={['customer.view', 'supplier.view']}><ContactViewPage /></RequirePermission>} />
      <Route path="suppliers/:id" element={<RequirePermission permission={['customer.view', 'supplier.view']}><ContactViewPage /></RequirePermission>} />
      <Route path="customer-group" element={<RequirePermission permission="customer.view"><CustomerGroupsPage /></RequirePermission>} />
      <Route path="contacts/import" element={<RequirePermission permission="customer.create"><ImportContactsPage /></RequirePermission>} />

      <Route path="products" element={<RequirePermission permission="product.view"><ProductsListPage /></RequirePermission>} />
      <Route path="products/create" element={<RequirePermission permission="product.create"><ProductFormPage /></RequirePermission>} />
      <Route path="products/:id/edit" element={<RequirePermission permission="product.update"><ProductFormPage /></RequirePermission>} />
      <Route path="labels/show" element={<RequirePermission permission="product.view"><PrintLabelsPage /></RequirePermission>} />
      <Route path="variation-templates" element={<RequirePermission permission="product.view"><VariationsPage /></RequirePermission>} />
      <Route path="import-products" element={<RequirePermission permission="product.create"><ImportProductsPage /></RequirePermission>} />
      <Route path="import-opening-stock" element={<RequirePermission permission="product.create"><ImportOpeningStockPage /></RequirePermission>} />
      <Route path="selling-price-group" element={<RequirePermission permission="selling_price_group.view"><SellingPriceGroupsPage /></RequirePermission>} />
      <Route path="units" element={<RequirePermission permission="unit.manage"><UnitsPage /></RequirePermission>} />
      <Route path="taxonomies" element={<RequirePermission permission="category.manage"><CategoriesPage /></RequirePermission>} />
      <Route path="brands" element={<RequirePermission permission="brand.manage"><BrandsPage /></RequirePermission>} />
      <Route path="warranties" element={<RequirePermission permission="product.view"><WarrantiesPage /></RequirePermission>} />
      <Route path="tax-rates" element={<RequirePermission permission="tax_rate.manage"><TaxRatesPage /></RequirePermission>} />
    </>
  );
}
