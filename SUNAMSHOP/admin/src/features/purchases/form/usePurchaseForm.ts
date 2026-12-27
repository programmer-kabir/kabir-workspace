import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api';
import { toLocalDateTimeInput } from '../../../lib/formatters';
import type { SearchProductItem } from '../../../components/ui/ProductSearchBox';
import type {
  PurchaseCatalogCategory,
  PurchaseCatalogProduct,
  PurchaseLine,
  PurchaseLocation,
  PurchaseSupplier,
} from './purchaseFormTypes';

function parseDocsField(rawDoc: unknown): string[] {
  if (typeof rawDoc === 'string' && rawDoc.trim() !== '') {
    try {
      const parsed = JSON.parse(rawDoc);
      return Array.isArray(parsed) ? parsed.map(String) : [rawDoc];
    } catch {
      return [rawDoc];
    }
  }
  return Array.isArray(rawDoc) ? rawDoc.map(String) : [];
}

export function usePurchaseForm(id?: string) {
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: metaRes } = useQuery({
    queryKey: ['admin-purchase-meta'],
    queryFn: () =>
      apiRequest<{
        meta: { locations: PurchaseLocation[]; suppliers: PurchaseSupplier[] };
      }>('/purchases/list'),
  });

  const { data: catalogRes } = useQuery({
    queryKey: ['admin-products-for-purchase'],
    queryFn: () =>
      apiRequest<{
        products: PurchaseCatalogProduct[];
        meta: { categories: PurchaseCatalogCategory[] };
      }>('/products/list'),
  });

  const { data: editRes } = useQuery({
    queryKey: ['admin-purchase-detail', id],
    queryFn: () =>
      apiRequest<{ purchase: Record<string, unknown>; lines: Record<string, unknown>[] }>(
        `/purchases/show?id=${id}`
      ),
    enabled: isEdit,
  });

  const [locationId, setLocationId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [status, setStatus] = useState('received');
  const [refNo, setRefNo] = useState('');
  const [txDate, setTxDate] = useState(() => toLocalDateTimeInput());
  const [lines, setLines] = useState<PurchaseLine[]>([]);
  const [note, setNote] = useState('');
  const [discType, setDiscType] = useState<'fixed' | 'percentage'>('fixed');
  const [discValue, setDiscValue] = useState('0');
  const [addCharges, setAddCharges] = useState('0');
  const [paidAmount, setPaidAmount] = useState('0');
  const [paidOn, setPaidOn] = useState(() => toLocalDateTimeInput());
  const [payMethod, setPayMethod] = useState('cash');
  const [accountId, setAccountId] = useState('');
  const [payNote, setPayNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [supModal, setSupModal] = useState(false);
  const [newSupName, setNewSupName] = useState('');
  const [newSupMobile, setNewSupMobile] = useState('');
  const [prodModal, setProdModal] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdPp, setNewProdPp] = useState('0');
  const [newProdSp, setNewProdSp] = useState('0');
  const [bulkCatId, setBulkCatId] = useState('all');
  const [onlyZeroStock, setOnlyZeroStock] = useState(false);
  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [existingDocs, setExistingDocs] = useState<string[]>([]);
  const [useReturnCredit, setUseReturnCredit] = useState(false);

  useEffect(() => {
    if (!editRes?.purchase) return;
    const p = editRes.purchase;
    setLocationId(String(p.location_id ?? ''));
    setSupplierId(String(p.contact_id ?? ''));
    setStatus(String(p.status ?? 'received'));
    setRefNo(String(p.ref_no ?? ''));
    setTxDate(p.transaction_date ? toLocalDateTimeInput(String(p.transaction_date)) : toLocalDateTimeInput());
    setNote(String(p.additional_notes ?? ''));
    setExistingDocs(parseDocsField(p.document));
    const dtype = p.discount_type === 'percentage' ? 'percentage' : 'fixed';
    setDiscType(dtype);
    const sub = Number(p.total_before_tax || 0);
    const damt = Number(p.discount_amount || 0);
    setDiscValue(dtype === 'percentage' && sub > 0 ? String(Number(((damt / sub) * 100).toFixed(2))) : String(damt));
    setAddCharges(String(p.additional_expense_amount ?? '0'));
    setLines(
      (editRes.lines ?? []).map((l) => ({
        product_id: Number(l.product_id),
        variation_id: Number(l.variation_id),
        name: String(l.product_name ?? ''),
        sku: String(l.sub_sku ?? l.sku ?? ''),
        quantity: Number(l.quantity ?? 1),
        purchase_price: Number(l.purchase_price ?? 0),
        discount_percent: 0,
        sell_price: Number(l.sell_price_inc_tax ?? l.default_sell_price ?? l.purchase_price ?? 0),
        lot_number: String(l.lot_number ?? ''),
      }))
    );
  }, [editRes]);

  useEffect(() => {
    if (!isEdit && metaRes?.meta?.locations?.length && !locationId) {
      setLocationId(String(metaRes.meta.locations[0].id));
    }
    if (!isEdit && metaRes?.meta?.suppliers?.length && !supplierId) {
      setSupplierId(String(metaRes.meta.suppliers[0].id));
    }
  }, [isEdit, metaRes, locationId, supplierId]);

  const addItem = (item: SearchProductItem) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.variation_id === item.variation_id);
      if (existing) {
        return prev.map((l) =>
          l.variation_id === item.variation_id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          product_id: item.product_id,
          variation_id: item.variation_id,
          name: item.product_name,
          sku: item.sub_sku,
          quantity: 1,
          purchase_price: Number(item.default_purchase_price || 0),
          discount_percent: 0,
          sell_price: Number(item.default_sell_price || 0),
        },
      ];
    });
  };

  const subTotal = lines.reduce(
    (sum, l) => sum + l.quantity * (l.purchase_price * (1 - l.discount_percent / 100)),
    0
  );
  const discAmt = discType === 'percentage' ? (subTotal * Number(discValue || 0)) / 100 : Number(discValue || 0);
  const totalBill = Math.max(0, subTotal - discAmt + Number(addCharges || 0));
  const selectedSup = (metaRes?.meta?.suppliers ?? []).find((s) => String(s.id) === supplierId);
  const activeReturnCredit = Number(selectedSup?.return_credit ?? 0);
  const appliedCredit = !isEdit && useReturnCredit ? Math.min(activeReturnCredit, totalBill) : 0;
  const dueAmount = Math.max(0, totalBill - appliedCredit - Number(paidAmount || 0));
  const totalQty = lines.reduce((sum, l) => sum + Number(l.quantity || 0), 0);

  const submitPurchase = async (mode: 'paid' | 'due') => {
    const activeLines = lines.filter((l) => Number(l.quantity) > 0);
    if (activeLines.length === 0) {
      setError('At least one product with quantity > 0 is required.');
      return;
    }
    if (!isEdit && mode === 'due' && Number(paidAmount || 0) > 0) {
      setError(
        `আপনি পরিশোধের ঘরে ${paidAmount} লিখেছেন। আংশিক/পূর্ণ পরিশোধসহ সেভ করতে ডানপাশের "Save" বাটনে ক্লিক করুন, অথবা পুরো বাকি রাখতে Paid ঘরে 0 লিখুন।`
      );
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const payloadObj = {
        location_id: Number(locationId),
        contact_id: Number(supplierId),
        status,
        ref_no: refNo,
        transaction_date: txDate,
        items: activeLines,
        additional_notes: note,
        discount_type: discType,
        discount_amount: Number(discValue || 0),
        additional_expense_amount: Number(addCharges || 0),
        ...(isEdit
          ? { existing_documents: existingDocs }
          : {
              paid_amount: mode === 'due' ? 0 : Number(paidAmount || 0),
              use_credit_amount: appliedCredit,
              paid_on: paidOn,
              payment_method: payMethod,
              account_id: accountId ? Number(accountId) : null,
              payment_note: payNote,
              save_mode: mode,
            }),
      };

      if (docFiles.length > 0) {
        const fd = new FormData();
        fd.append('payload', JSON.stringify(payloadObj));
        docFiles.forEach((f) => fd.append('documents[]', f));
        await apiRequest(isEdit ? `/purchases/update?id=${id}` : '/purchases/create', {
          method: 'POST',
          body: fd,
        });
      } else {
        await apiRequest(isEdit ? `/purchases/update?id=${id}` : '/purchases/create', {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(payloadObj),
        });
      }
      await qc.invalidateQueries({ queryKey: ['admin-purchases'] });
      await qc.invalidateQueries({ queryKey: ['admin-purchases-list'] });
      navigate('/purchases');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save purchase.');
    } finally {
      setSaving(false);
    }
  };

  const createQuickSupplier = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSupMobile.trim()) {
      setError('সাপ্লায়ারের মোবাইল নম্বর দিন।');
      return;
    }
    try {
      const res = await apiRequest<{ id: number }>('/contacts/create', {
        method: 'POST',
        body: JSON.stringify({ type: 'supplier', first_name: newSupName.trim(), mobile: newSupMobile.trim() }),
      });
      setSupModal(false);
      setNewSupName('');
      setNewSupMobile('');
      await qc.invalidateQueries({ queryKey: ['admin-purchase-meta'] });
      setSupplierId(String(res.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'সাপ্লায়ার যোগ করা যায়নি।');
    }
  };

  const createQuickProduct = async (e: FormEvent) => {
    e.preventDefault();
    await apiRequest('/products/create', {
      method: 'POST',
      body: JSON.stringify({
        name: newProdName,
        unit_id: 1,
        default_purchase_price: Number(newProdPp || 0),
        default_sell_price: Number(newProdSp || 0),
        enable_stock: 1,
        opening_stock: 0,
        location_ids: locationId ? [Number(locationId)] : [1],
      }),
    });
    const srch = await apiRequest<{ items: SearchProductItem[] }>(
      `/products/search?q=${encodeURIComponent(newProdName)}&location_id=${Number(locationId || 1)}`
    );
    if (srch.items?.[0]) addItem(srch.items[0]);
    setProdModal(false);
    setNewProdName('');
    setNewProdPp('0');
    setNewProdSp('0');
  };

  return {
    isEdit, navigate, metaRes, catalogRes,
    locationId, setLocationId, supplierId, setSupplierId, status, setStatus,
    refNo, setRefNo, txDate, setTxDate, lines, setLines, note, setNote,
    discType, setDiscType, discValue, setDiscValue, addCharges, setAddCharges,
    paidAmount, setPaidAmount, paidOn, setPaidOn, payMethod, setPayMethod, accountId, setAccountId,
    payNote, setPayNote, error, saving, supModal, setSupModal, newSupName,
    setNewSupName, newSupMobile, setNewSupMobile, prodModal, setProdModal,
    newProdName, setNewProdName, newProdPp, setNewProdPp, newProdSp, setNewProdSp,
    bulkCatId, setBulkCatId, onlyZeroStock, setOnlyZeroStock, docFiles, setDocFiles,
    existingDocs, setExistingDocs, useReturnCredit, setUseReturnCredit,
    selectedSup, activeReturnCredit, subTotal, discAmt, totalBill, dueAmount,
    totalQty, addItem, submitPurchase, createQuickSupplier, createQuickProduct,
  };
}
