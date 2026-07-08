import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { productApi } from '../api/endpoints';

const emptyForm = { name: '', sku: '', category: '', price: '', stock_quantity: 0, low_stock_limit: 5, status: 'active' };

export default function Products() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [lowStock, setLowStock] = useState(searchParams.get('lowStock') === 'true');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [stockModal, setStockModal] = useState(null); // product being adjusted
  const [stockForm, setStockForm] = useState({ changeType: 'add', quantity: '', reason: '' });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await productApi.list({
        search, category, status, lowStock: lowStock ? 'true' : '', sortBy, sortOrder, page, limit: 8,
      });
      setProducts(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category, status, lowStock, sortBy, sortOrder, page]);

  useEffect(() => {
    productApi.categories().then((res) => setCategories(res.data.data));
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    setSearchParams(lowStock ? { lowStock: 'true' } : {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lowStock]);

  const openCreate = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (product) => {
    setEditingProduct(product);
    setForm({
      name: product.name, sku: product.sku, category: product.category, price: product.price,
      stock_quantity: product.stock_quantity, low_stock_limit: product.low_stock_limit, status: product.status,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingProduct) {
        await productApi.update(editingProduct.id, form);
        toast.success('Product updated successfully.');
      } else {
        await productApi.create(form);
        toast.success('Product created successfully.');
      }
      setFormOpen(false);
      fetchProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await productApi.remove(deleteTarget.id);
      toast.success('Product deleted.');
      setDeleteTarget(null);
      fetchProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not delete product.');
    } finally {
      setDeleting(false);
    }
  };

  const openStockModal = (product) => {
    setStockForm({ changeType: 'add', quantity: '', reason: '' });
    setStockModal(product);
  };

  const handleStockSubmit = async (e) => {
    e.preventDefault();
    try {
      await productApi.adjustStock(stockModal.id, stockForm);
      toast.success('Stock updated successfully.');
      setStockModal(null);
      fetchProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update stock.');
    }
  };

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const SortHeader = ({ field, children }) => (
    <th
      className="text-left text-xs font-semibold text-ink-500 uppercase tracking-wide px-4 py-3 cursor-pointer select-none hover:text-ink-800"
      onClick={() => toggleSort(field)}
    >
      <span className="inline-flex items-center gap-1">
        {children}
        {sortBy === field && <span className="text-brand-600">{sortOrder === 'asc' ? '↑' : '↓'}</span>}
      </span>
    </th>
  );

  return (
    <Layout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Products</h1>
          <p className="text-ink-500 text-sm mt-1">Manage your product catalog and stock levels.</p>
        </div>
        {isAdmin && (
          <button className="btn-primary" onClick={openCreate}>
            <PlusIcon /> Add Product
          </button>
        )}
      </div>

      <div className="card p-4 mb-4 flex flex-wrap gap-3 items-center">
        <input
          className="input max-w-xs"
          placeholder="Search name or SKU..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
        <select className="input max-w-[160px]" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input max-w-[140px]" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-ink-600 cursor-pointer">
          <input type="checkbox" checked={lowStock} onChange={(e) => { setLowStock(e.target.checked); setPage(1); }} className="rounded border-ink-300" />
          Low stock only
        </label>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-ink-50 border-b border-ink-100">
              <tr>
                <SortHeader field="name">Product</SortHeader>
                <SortHeader field="sku">SKU</SortHeader>
                <SortHeader field="category">Category</SortHeader>
                <SortHeader field="price">Price</SortHeader>
                <SortHeader field="stock_quantity">Stock</SortHeader>
                <th className="text-left text-xs font-semibold text-ink-500 uppercase tracking-wide px-4 py-3">Status</th>
                <th className="text-right text-xs font-semibold text-ink-500 uppercase tracking-wide px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {loading ? (
                <tr><td colSpan={7} className="text-center py-10 text-ink-400">Loading products...</td></tr>
              ) : products.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-10 text-ink-400">No products found.</td></tr>
              ) : (
                products.map((p) => {
                  const isLow = p.stock_quantity <= p.low_stock_limit;
                  return (
                    <tr key={p.id} className="hover:bg-ink-50/60">
                      <td className="px-4 py-3 text-sm font-medium text-ink-800">{p.name}</td>
                      <td className="px-4 py-3 text-sm text-ink-500 font-mono">{p.sku}</td>
                      <td className="px-4 py-3 text-sm text-ink-600">{p.category}</td>
                      <td className="px-4 py-3 text-sm text-ink-800">₹{Number(p.price).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3 text-sm">
                        <span className={isLow ? 'text-red-600 font-semibold' : 'text-ink-700'}>{p.stock_quantity}</span>
                        {isLow && <span className="ml-1.5 badge bg-red-50 text-red-700 ring-1 ring-red-200">Low</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`badge ${p.status === 'active' ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-ink-100 text-ink-600 ring-1 ring-ink-200'}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          {isAdmin && (
                            <>
                              <button className="btn-ghost px-2.5 py-1.5 text-xs" onClick={() => openStockModal(p)}>Adjust Stock</button>
                              <button className="btn-ghost px-2.5 py-1.5 text-xs" onClick={() => openEdit(p)}>Edit</button>
                              <button className="btn-ghost px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50" onClick={() => setDeleteTarget(p)}>Delete</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} limit={8} onPageChange={setPage} />
      </div>

      {/* Create/Edit Modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editingProduct ? 'Edit Product' : 'Add Product'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Product Name</label>
            <input required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">SKU</label>
              <input required className="input" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
            </div>
            <div>
              <label className="label">Category</label>
              <input required className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} list="category-list" />
              <datalist id="category-list">{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="label">Price (₹)</label>
              <input required type="number" min="0" step="0.01" className="input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </div>
            {!editingProduct && (
              <div>
                <label className="label">Opening Stock</label>
                <input type="number" min="0" className="input" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} />
              </div>
            )}
            <div>
              <label className="label">Low Stock Limit</label>
              <input required type="number" min="0" className="input" value={form.low_stock_limit} onChange={(e) => setForm({ ...form, low_stock_limit: e.target.value })} />
            </div>
            <div>
              <label className="label">Status</label>
              <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          {editingProduct && (
            <p className="text-xs text-ink-400">To change stock quantity, use the "Adjust Stock" action instead — it's tracked in the audit log.</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Product'}</button>
          </div>
        </form>
      </Modal>

      {/* Stock Adjustment Modal */}
      <Modal open={!!stockModal} onClose={() => setStockModal(null)} title={`Adjust Stock — ${stockModal?.name || ''}`} size="sm">
        <form onSubmit={handleStockSubmit} className="space-y-4">
          <p className="text-sm text-ink-500">Current stock: <span className="font-semibold text-ink-800">{stockModal?.stock_quantity}</span></p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className={`btn ${stockForm.changeType === 'add' ? 'bg-emerald-600 text-white' : 'btn-secondary'}`} onClick={() => setStockForm({ ...stockForm, changeType: 'add' })}>
              + Add Stock
            </button>
            <button type="button" className={`btn ${stockForm.changeType === 'reduce' ? 'bg-red-600 text-white' : 'btn-secondary'}`} onClick={() => setStockForm({ ...stockForm, changeType: 'reduce' })}>
              − Reduce Stock
            </button>
          </div>
          <div>
            <label className="label">Quantity</label>
            <input required type="number" min="1" className="input" value={stockForm.quantity} onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })} />
          </div>
          <div>
            <label className="label">Reason (optional)</label>
            <input className="input" placeholder="e.g. New shipment received" value={stockForm.reason} onChange={(e) => setStockForm({ ...stockForm, reason: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setStockModal(null)}>Cancel</button>
            <button type="submit" className="btn-primary">Update Stock</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This cannot be undone.`}
        confirmLabel="Delete"
        danger
        loading={deleting}
      />
    </Layout>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
