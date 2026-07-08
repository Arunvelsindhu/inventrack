import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { useToast } from '../context/ToastContext';
import { productApi, orderApi } from '../api/endpoints';

export default function OrderCreate() {
  const toast = useToast();
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]); // { product, quantity }
  const [customer, setCustomer] = useState({ customer_name: '', customer_phone: '', customer_email: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    productApi.list({ search, status: 'active', limit: 50 }).then((res) => setProducts(res.data.data));
  }, [search]);

  const addToCart = (product) => {
    if (product.stock_quantity <= 0) {
      toast.error('This product is out of stock.');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock_quantity) {
          toast.error('Cannot exceed available stock.');
          return prev;
        }
        return prev.map((c) => (c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQty = (productId, qty) => {
    const item = cart.find((c) => c.product.id === productId);
    if (!item) return;
    if (qty > item.product.stock_quantity) {
      toast.error(`Only ${item.product.stock_quantity} in stock.`);
      qty = item.product.stock_quantity;
    }
    if (qty < 1) {
      setCart((prev) => prev.filter((c) => c.product.id !== productId));
      return;
    }
    setCart((prev) => prev.map((c) => (c.product.id === productId ? { ...c, quantity: qty } : c)));
  };

  const removeFromCart = (productId) => setCart((prev) => prev.filter((c) => c.product.id !== productId));

  const total = cart.reduce((sum, c) => sum + Number(c.product.price) * c.quantity, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Add at least one product to the order.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...customer,
        items: cart.map((c) => ({ product_id: c.product.id, quantity: c.quantity })),
      };
      const { data } = await orderApi.create(payload);
      toast.success(`Order ${data.data.order_number} created successfully!`);
      navigate('/orders');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink-900">Create New Order</h1>
        <p className="text-ink-500 text-sm mt-1">Select products and enter customer details.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="card p-5">
            <input
              className="input"
              placeholder="Search products by name or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {products.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => addToCart(p)}
                  disabled={p.stock_quantity <= 0}
                  className="text-left border border-ink-100 rounded-lg p-3 hover:border-brand-300 hover:bg-brand-50/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <p className="text-sm font-medium text-ink-800">{p.name}</p>
                  <p className="text-xs text-ink-400 font-mono">{p.sku}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm font-semibold text-brand-700">₹{Number(p.price).toLocaleString('en-IN')}</span>
                    <span className={`text-xs ${p.stock_quantity <= p.low_stock_limit ? 'text-red-600' : 'text-ink-500'}`}>
                      {p.stock_quantity > 0 ? `${p.stock_quantity} in stock` : 'Out of stock'}
                    </span>
                  </div>
                </button>
              ))}
              {products.length === 0 && <p className="text-sm text-ink-400 col-span-2 text-center py-6">No active products found.</p>}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="font-semibold text-ink-900 mb-3">Customer Details</h3>
            <div className="space-y-3">
              <div>
                <label className="label">Customer Name *</label>
                <input required className="input" value={customer.customer_name} onChange={(e) => setCustomer({ ...customer, customer_name: e.target.value })} />
              </div>
              <div>
                <label className="label">Phone</label>
                <input className="input" value={customer.customer_phone} onChange={(e) => setCustomer({ ...customer, customer_phone: e.target.value })} />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" className="input" value={customer.customer_email} onChange={(e) => setCustomer({ ...customer, customer_email: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-semibold text-ink-900 mb-3">Order Summary ({cart.length} items)</h3>
            {cart.length === 0 ? (
              <p className="text-sm text-ink-400 py-4 text-center">No products selected yet.</p>
            ) : (
              <ul className="divide-y divide-ink-100 mb-3">
                {cart.map((c) => (
                  <li key={c.product.id} className="py-2.5 flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink-800 truncate">{c.product.name}</p>
                      <p className="text-xs text-ink-400">₹{Number(c.product.price).toLocaleString('en-IN')} each</p>
                    </div>
                    <input
                      type="number"
                      min="1"
                      max={c.product.stock_quantity}
                      className="input w-16 text-center px-1 py-1"
                      value={c.quantity}
                      onChange={(e) => updateQty(c.product.id, Number(e.target.value))}
                    />
                    <button type="button" className="text-ink-400 hover:text-red-600" onClick={() => removeFromCart(c.product.id)}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                        <path d="M18 6L6 18M6 6l12 12" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex items-center justify-between pt-3 border-t border-ink-100">
              <span className="font-semibold text-ink-700">Total</span>
              <span className="text-lg font-bold text-ink-900">₹{total.toLocaleString('en-IN')}</span>
            </div>
            <button className="btn-primary w-full mt-4 py-2.5" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Placing order...' : 'Place Order'}
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
