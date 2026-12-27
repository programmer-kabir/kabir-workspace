import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api';
import type { SearchProductItem } from '../../../components/ui/ProductSearchBox';
import type { OpenRegisterInfo } from '../CashRegisterPage';

export interface CartLine {
  product_id: number;
  variation_id: number;
  name: string;
  sku: string;
  unit_short_name: string;
  available_qty: number;
  enable_stock: boolean;
  quantity: number;
  unit_price: number;
  line_discount_type: 'fixed' | 'percentage';
  line_discount_amount: number;
  tax_id: number | null;
  tax_rate: number;
  sell_line_note: string;
}

export interface DiscountRule {
  id: number;
  name: string;
  product_ids: number[];
  brand_id: number | null;
  category_id: number | null;
  location_id: number | null;
  discount_type: 'fixed' | 'percentage';
  discount_amount: string;
}

export interface PaymentLineDraft {
  amount: string;
  method: string;
  account_id?: string;
  note: string;
}

export interface PosCustomerItem {
  id: number;
  name: string;
  mobile: string | null;
  contact_id: string;
  advance_balance?: string | number;
  is_default?: number | boolean;
  is_approved_investor?: boolean;
}

export interface SuspendedSaleRow {
  id: number;
  invoice_no: string;
  customer_name: string;
  final_total: string;
}

export function usePosTerminalData(opts: {
  locationId: number;
  contactId: number;
  setContactId: (id: number) => void;
  priceGroupId: number;
  barcodeQuery: string;
  catFilter: string;
  brandFilter: string;
  onOpenCloseModal: () => void;
}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: regRes, isLoading: regLoading } = useQuery({
    queryKey: ['admin-register-status'],
    queryFn: () =>
      apiRequest<{
        has_open_register: boolean;
        register: OpenRegisterInfo | null;
        suspended_sales: SuspendedSaleRow[];
        active_discounts: DiscountRule[];
      }>('/pos/register-status'),
  });

  useEffect(() => {
    if (!regLoading && regRes && !regRes.has_open_register) {
      navigate('/cash-register/create', { replace: true });
    }
  }, [regLoading, regRes, navigate]);

  const { contactId, setContactId, onOpenCloseModal } = opts;

  useEffect(() => {
    if (searchParams.get('close_register') === '1' && regRes?.has_open_register) {
      onOpenCloseModal();
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, regRes, setSearchParams]);

  const registerOpen = Boolean(regRes?.has_open_register);

  const { data: custRes } = useQuery({
    queryKey: ['admin-pos-customers'],
    queryFn: () => apiRequest<{ contacts: PosCustomerItem[] }>('/contacts/list?type=customer&status=active'),
    enabled: registerOpen,
  });

  useEffect(() => {
    const list = custRes?.contacts ?? [];
    if (list.length > 0 && !list.some((c) => Number(c.id) === Number(contactId))) {
      const def =
        list.find((c) => Boolean(Number(c.is_default ?? 0))) ??
        list.find((c) => /walk[\s-]*in/i.test(String(c.name ?? ''))) ??
        list.find((c) => !c.is_approved_investor);
      setContactId(def ? Number(def.id) : 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [custRes?.contacts, contactId]);

  const { data: catRes } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<{ categories: { id: number; name: string }[] }>('/products/categories'),
    enabled: registerOpen,
  });

  const { data: brandRes } = useQuery({
    queryKey: ['admin-brands'],
    queryFn: () => apiRequest<{ brands: { id: number; name: string }[] }>('/products/brands'),
    enabled: registerOpen,
  });

  const { data: spgRes } = useQuery({
    queryKey: ['admin-price-groups'],
    queryFn: () => apiRequest<{ price_groups: { id: number; name: string }[] }>('/products/price-groups'),
    enabled: registerOpen,
  });

  const { data: taxRes } = useQuery({
    queryKey: ['admin-tax-rates'],
    queryFn: () => apiRequest<{ tax_rates: { id: number; name: string; amount: string }[] }>('/settings/tax-rates'),
    enabled: registerOpen,
  });

  const { data: prodRes } = useQuery({
    queryKey: ['admin-pos-products', opts.barcodeQuery, opts.locationId, opts.catFilter, opts.brandFilter, opts.priceGroupId],
    queryFn: () =>
      apiRequest<{ items: SearchProductItem[] }>(
        `/products/search?sellable_only=1&limit=40&location_id=${opts.locationId}&price_group_id=${opts.priceGroupId}&q=${encodeURIComponent(opts.barcodeQuery)}&category_id=${opts.catFilter}&brand_id=${opts.brandFilter}`
      ),
    enabled: registerOpen,
  });

  return {
    regRes,
    regLoading,
    customers: custRes?.contacts ?? [],
    categories: catRes?.categories ?? [],
    brands: brandRes?.brands ?? [],
    priceGroups: spgRes?.price_groups ?? [],
    taxRates: taxRes?.tax_rates ?? [],
    gridProducts: prodRes?.items ?? [],
    activeDiscounts: regRes?.active_discounts ?? [],
  };
}
