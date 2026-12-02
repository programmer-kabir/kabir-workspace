import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Edit2, Trash2, X, Loader2 } from 'lucide-react';
import { adminFetch, formatBDT } from '../services/api';

export const ProductsPage: React.FC<{ refreshSignal: number }> = ({ refreshSignal }) => {
  const [subTab, setSubTab] = useState<'products' | 'categories'>('products');
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  // Product Modal
  const [editingProd, setEditingProd] = useState<any | null>(null);
  const [showProdModal, setShowProdModal] = useState(false);

  // Category Form
  const [catNameBn, setCatNameBn] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catImage, setCatImage] = useState('🛍️');
  const [catOrder, setCatOrder] = useState('10');

  const loadData = useCallback(() => {
    setLoading(true);
    Promise.all([adminFetch('/admin/products'), adminFetch('/admin/categories')])
      .then(([prodRes, catRes]) => {
        if (prodRes.success && Array.isArray(prodRes.data)) setProducts(prodRes.data);
        if (catRes.success && Array.isArray(catRes.data)) setCategories(catRes.data);
      })
      .finally(() => setLoading(false));
  }, [refreshSignal]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNewProduct = () => {
    setEditingProd({
      category_id: categories[0]?.id || 1,
      name_bn: '',
      name_en: '',
      sku: '',
      unit: 'KG',
      cost_price: '',
      selling_price: '',
      discount_price: '',
      stock_quantity: '20',
      sourcing_type: 'OWN_STOCK',
      is_variable_weight: false,
      weight_tolerance_percentage: '10',
      image_url: '',
      description_bn: '',
      is_featured: true,
    });
    setShowProdModal(true);
  };

  const openEditProduct = (p: any) => {
    setEditingProd({
      ...p,
      image_url: p.primary_image || '',
      discount_price: p.discount_price || '',
      is_variable_weight: Boolean(Number(p.is_variable_weight)),
      is_featured: Boolean(Number(p.is_featured)),
    });
    setShowProdModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProd) return;
    const isEdit = Boolean(editingProd.id);
    const endpoint = isEdit ? `/admin/products/${editingProd.id}` : '/admin/products';
    const method = isEdit ? 'PUT' : 'POST';

    const res = await adminFetch(endpoint, {
      method,
      body: JSON.stringify({
        ...editingProd,
        category_id: Number(editingProd.category_id),
        cost_price: Number(editingProd.cost_price || 0),
        selling_price: Number(editingProd.selling_price),
        discount_price: editingProd.discount_price !== '' ? Number(editingProd.discount_price) : null,
        stock_quantity: Number(editingProd.stock_quantity || 0),
        weight_tolerance_percentage: Number(editingProd.weight_tolerance_percentage || 10),
      }),
    });

    if (res.success) {
      setShowProdModal(false);
      setMsg(res.message);
      loadData();
    } else {
      alert(res.message);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!confirm('আপনি কি নিশ্চিতভাবে এই পণ্যটি মুছে ফেলতে চান?')) return;
    const res = await adminFetch(`/admin/products/${id}`, { method: 'DELETE' });
    if (res.success) {
      setMsg(res.message);
      loadData();
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminFetch('/admin/categories', {
      method: 'POST',
      body: JSON.stringify({
        name_bn: catNameBn,
        name_en: catNameEn,
        image: catImage,
        display_order: Number(catOrder || 0),
      }),
    });
    if (res.success) {
      setCatNameBn('');
      setCatNameEn('');
      setMsg(res.message);
      loadData();
    } else {
      alert(res.message);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-gray-200">
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'products' ? 'bg-emerald-600 text-white' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            পণ্য ক্যাটালগ ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('categories')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'categories' ? 'bg-emerald-600 text-white' : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            ক্যাটাগরি ({categories.length})
          </button>
        </div>

        {subTab === 'products' && (
          <button
            type="button"
            onClick={openNewProduct}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus size={15} /> নতুন পণ্য যোগ করুন
          </button>
        )}
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="p-12 flex justify-center text-emerald-600">
          <Loader2 size={28} className="animate-spin" />
        </div>
      ) : subTab === 'products' ? (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-bold">
              <tr>
                <th className="p-4">পণ্য</th>
                <th className="p-4">ক্যাটাগরি</th>
                <th className="p-4">ক্রয়মূল্য (Cost)</th>
                <th className="p-4">বিক্রয় / অফার</th>
                <th className="p-4">সোর্সিং ও স্টক</th>
                <th className="p-4 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50/70">
                  <td className="p-4">
                    <strong className="text-gray-900 block">{p.name_bn}</strong>
                    <span className="text-gray-400 font-sans text-[11px]">
                      {p.name_en} • {p.sku}
                    </span>
                  </td>
                  <td className="p-4 text-gray-700">{p.category_name_bn}</td>
                  <td className="p-4 font-sans font-semibold text-gray-700">
                    {formatBDT(p.cost_price)}
                  </td>
                  <td className="p-4 font-sans">
                    <strong className="text-emerald-700 block">
                      {formatBDT(p.discount_price || p.selling_price)}
                    </strong>
                    {p.discount_price && (
                      <span className="text-[10px] text-gray-400 line-through">
                        {formatBDT(p.selling_price)}
                      </span>
                    )}
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-sans ${
                        p.sourcing_type === 'LOCAL_MARKET'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {p.sourcing_type}
                    </span>
                    <span className="block text-[11px] text-gray-500 mt-1 font-sans">
                      Stock: {p.stock_quantity} {p.unit}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => openEditProduct(p)}
                      className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition"
                      title="এডিট"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(p.id)}
                      className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition"
                      title="মুছুন"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-3">
            <h3 className="font-bold text-sm text-gray-900 border-b border-gray-100 pb-2">
              ক্যাটাগরি তালিকা
            </h3>
            {categories.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-gray-50 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{c.image || '📦'}</span>
                  <div>
                    <strong className="text-gray-900 block">{c.name_bn}</strong>
                    <span className="text-gray-400 font-sans">{c.name_en}</span>
                  </div>
                </div>
                <span className="font-sans text-gray-500 font-bold">Order: {c.display_order}</span>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateCategory}
            className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4 h-fit text-xs"
          >
            <h3 className="font-bold text-sm text-gray-900 border-b border-gray-100 pb-2">
              নতুন ক্যাটাগরি তৈরি করুন
            </h3>
            <input
              type="text"
              required
              value={catNameBn}
              onChange={(e) => setCatNameBn(e.target.value)}
              placeholder="বাংলা নাম (যেমন: শুঁটকি মাছ)"
              className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none"
            />
            <input
              type="text"
              required
              value={catNameEn}
              onChange={(e) => setCatNameEn(e.target.value)}
              placeholder="English Name (e.g. Dry Fish)"
              className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none font-sans"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={catImage}
                onChange={(e) => setCatImage(e.target.value)}
                placeholder="Emoji (🐟)"
                className="px-3 py-2 border border-gray-200 rounded-xl outline-none"
              />
              <input
                type="number"
                value={catOrder}
                onChange={(e) => setCatOrder(e.target.value)}
                placeholder="Display Order"
                className="px-3 py-2 border border-gray-200 rounded-xl outline-none font-sans"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
            >
              ক্যাটাগরি সেভ করুন
            </button>
          </form>
        </div>
      )}

      {/* Product Add/Edit Modal */}
      {showProdModal && editingProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-lg font-black text-gray-900">
                {editingProd.id ? 'পণ্য এডিট করুন' : 'নতুন পণ্য যোগ করুন'}
              </h3>
              <button type="button" onClick={() => setShowProdModal(false)} className="p-1 text-gray-400">
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="font-bold block mb-1">ক্যাটাগরি *</label>
                <select
                  value={editingProd.category_id}
                  onChange={(e) => setEditingProd({ ...editingProd, category_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_bn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">সোর্সিং টাইপ *</label>
                <select
                  value={editingProd.sourcing_type}
                  onChange={(e) => setEditingProd({ ...editingProd, sourcing_type: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                >
                  <option value="OWN_STOCK">OWN_STOCK (নিজস্ব মজুদ)</option>
                  <option value="LOCAL_MARKET">LOCAL_MARKET (সকালের বাজার)</option>
                  <option value="BOTH">BOTH (মিশ্র)</option>
                </select>
              </div>

              <div>
                <label className="font-bold block mb-1">পণ্যের বাংলা নাম *</label>
                <input
                  type="text"
                  required
                  value={editingProd.name_bn}
                  onChange={(e) => setEditingProd({ ...editingProd, name_bn: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">English Name *</label>
                <input
                  type="text"
                  required
                  value={editingProd.name_en}
                  onChange={(e) => setEditingProd({ ...editingProd, name_en: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                />
              </div>

              <div>
                <label className="font-bold block mb-1">ক্রয়মূল্য (Cost Price ৳)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editingProd.cost_price}
                  onChange={(e) => setEditingProd({ ...editingProd, cost_price: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                />
              </div>
              <div>
                <label className="font-bold block mb-1">নিয়মিত বিক্রয়মূল্য (Selling ৳) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editingProd.selling_price}
                  onChange={(e) => setEditingProd({ ...editingProd, selling_price: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                />
              </div>

              <div>
                <label className="font-bold block mb-1">অফার মূল্য (Discount Price ৳)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editingProd.discount_price}
                  onChange={(e) => setEditingProd({ ...editingProd, discount_price: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold block mb-1">ইউনিট</label>
                  <select
                    value={editingProd.unit}
                    onChange={(e) => setEditingProd({ ...editingProd, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                  >
                    <option value="KG">KG</option>
                    <option value="GRAM">GRAM</option>
                    <option value="LITER">LITER</option>
                    <option value="PIECE">PIECE</option>
                    <option value="PACKET">PACKET</option>
                    <option value="DOZEN">DOZEN</option>
                  </select>
                </div>
                {!editingProd.id && (
                  <div>
                    <label className="font-bold block mb-1">প্রাথমিক স্টক</label>
                    <input
                      type="number"
                      value={editingProd.stock_quantity}
                      onChange={(e) => setEditingProd({ ...editingProd, stock_quantity: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
                    />
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="font-bold block mb-1">ছবির URL (Image URL)</label>
              <input
                type="url"
                value={editingProd.image_url}
                onChange={(e) => setEditingProd({ ...editingProd, image_url: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 border border-gray-200 rounded-xl font-sans"
              />
            </div>

            <div>
              <label className="font-bold block mb-1">বাংলা বিবরণ</label>
              <textarea
                rows={2}
                value={editingProd.description_bn || ''}
                onChange={(e) => setEditingProd({ ...editingProd, description_bn: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl"
              />
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingProd.is_variable_weight}
                  onChange={(e) =>
                    setEditingProd({ ...editingProd, is_variable_weight: e.target.checked })
                  }
                />
                <span>পরিবর্তনশীল ওজনের পণ্য (মাছ/মাংস ±১০%)</span>
              </label>

              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingProd.is_featured}
                  onChange={(e) => setEditingProd({ ...editingProd, is_featured: e.target.checked })}
                />
                <span>হোমপেজে ফিচার করুন</span>
              </label>
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md"
            >
              পণ্য সংরক্ষণ করুন
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
