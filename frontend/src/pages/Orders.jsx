import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import Pagination from '../components/Pagination';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { orderApi } from '../api/endpoints';

const STATUS_FLOW = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

export default function Orders() {
  const { user } = useAuth();
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [detailOrder, setDetailOrder] = useState(null);
  const [updating, setUpdating] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await orderApi.list({ search, status, page, limit: 8, sortBy: 'created_at', sortOrder: 'desc' });
      setOrders(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status, page]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const openDetail = async (order) => {
    try {
      const { data } = await orderApi.get(order.id);
      setDetailOrder(data.data);
    } catch {
      toast.error('Could not load order details.');
    }
  };

  const nextStatus = (current) => {
    const idx = STATUS_FLOW.indexOf(current);
    return idx >= 0 && idx < STATUS_FLOW.length - 1 ? STATUS_FLOW[idx + 1] : null;
  };

  const handleStatusChange = async (order, newStatus) => {
    setUpdating(true);
    try {
      const { data } = await orderApi.updateStatus(order.id, newStatus);
      toast.success(`Order moved to ${newStatus}.`);
      setDetailOrder((prev) => (prev ? { ...prev, status: data.data.status } : prev));
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update order status.');
    } finally {
      setUpdating(false);
    }
  };

  const canCancel = (order) => {
    if (order.status === 'Delivered' || order.status === 'Cancelled') return false;
    if (user.role === 'admin') return true;
    return order.status === 'Pending';
  };

  return (
    <Layout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Orders</h1>
          <p className="text-ink-500 text-sm mt-1">Track and manage customer orders.</p>
        </div>
        <Link to="/orders/new" className="btn-primary">
          <PlusIcon /> New Order
        </Link>
      </div>

      <div className="card p-4 mb-4 flex flex-wrap gap-3 items-center">
        <input
          className="input max-w-xs"
          placeholder="Search order # or customer..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
        <select className="input max-w-[160px]" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Status</option>
          {[...STATUS_FLOW, 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-ink-50 border-b border-ink-100">
              <tr>
                <th className="text-left text-xs font-semibold text-ink-500 uppercase tracking-wide px-4 py-3">Order #</th>
                <th className="text-left text-xs font-semibold text-ink-500 uppercase tracking-wide px-4 py-3">Customer</th>
                <th className="text-left text-xs font-semibold text-ink-500 uppercase tracking-wide px-4 py-3">Total</th>
                <th className="text-left text-xs font-semibold text-ink-500 uppercase tracking-wide px-4 py-3">Status</th>
                <th className="text-left text-xs font-semibold text-ink-500 uppercase tracking-wide px-4 py-3">Created</th>
                <th className="text-right text-xs font-semibold text-ink-500 uppercase tracking-wide px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {loading ? (
                <tr><td colSpan={6} className="text-center py-10 text-ink-400">Loading orders...</td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-10 text-ink-400">No orders found.</td></tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-ink-50/60 cursor-pointer" onClick={() => openDetail(o)}>
                    <td className="px-4 py-3 text-sm font-medium text-brand-700 font-mono">{o.order_number}</td>
                    <td className="px-4 py-3 text-sm text-ink-700">{o.customer_name}</td>
                    <td className="px-4 py-3 text-sm text-ink-800">₹{Number(o.total_amount).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                    <td className="px-4 py-3 text-sm text-ink-500">{new Date(o.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    <td className="px-4 py-3 text-right">
                      <button className="btn-ghost px-2.5 py-1.5 text-xs" onClick={(e) => { e.stopPropagation(); openDetail(o); }}>View</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} limit={8} onPageChange={setPage} />
      </div>

      <Modal open={!!detailOrder} onClose={() => setDetailOrder(null)} title={detailOrder?.order_number || ''} size="lg">
        {detailOrder && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-ink-400 text-xs">Customer</p>
                <p className="font-medium text-ink-800">{detailOrder.customer_name}</p>
              </div>
              <div>
                <p className="text-ink-400 text-xs">Status</p>
                <StatusBadge status={detailOrder.status} />
              </div>
              {detailOrder.customer_phone && (
                <div>
                  <p className="text-ink-400 text-xs">Phone</p>
                  <p className="text-ink-700">{detailOrder.customer_phone}</p>
                </div>
              )}
              {detailOrder.customer_email && (
                <div>
                  <p className="text-ink-400 text-xs">Email</p>
                  <p className="text-ink-700">{detailOrder.customer_email}</p>
                </div>
              )}
              <div>
                <p className="text-ink-400 text-xs">Placed by</p>
                <p className="text-ink-700">{detailOrder.created_by_name}</p>
              </div>
              <div>
                <p className="text-ink-400 text-xs">Date</p>
                <p className="text-ink-700">{new Date(detailOrder.created_at).toLocaleString('en-IN')}</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-ink-500 uppercase mb-2">Items</p>
              <div className="border border-ink-100 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-ink-50">
                    <tr>
                      <th className="text-left px-3 py-2 text-xs text-ink-500 font-medium">Product</th>
                      <th className="text-left px-3 py-2 text-xs text-ink-500 font-medium">SKU</th>
                      <th className="text-right px-3 py-2 text-xs text-ink-500 font-medium">Qty</th>
                      <th className="text-right px-3 py-2 text-xs text-ink-500 font-medium">Unit Price</th>
                      <th className="text-right px-3 py-2 text-xs text-ink-500 font-medium">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {detailOrder.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2 text-ink-800">{item.product_name_snapshot}</td>
                        <td className="px-3 py-2 text-ink-500 font-mono text-xs">{item.sku_snapshot}</td>
                        <td className="px-3 py-2 text-right text-ink-700">{item.quantity}</td>
                        <td className="px-3 py-2 text-right text-ink-700">₹{Number(item.unit_price).toLocaleString('en-IN')}</td>
                        <td className="px-3 py-2 text-right font-medium text-ink-800">₹{Number(item.line_total).toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-ink-50">
                      <td colSpan={4} className="px-3 py-2 text-right font-semibold text-ink-700">Total</td>
                      <td className="px-3 py-2 text-right font-bold text-ink-900">₹{Number(detailOrder.total_amount).toLocaleString('en-IN')}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-ink-100">
              <p className="text-xs text-ink-400">Workflow: {STATUS_FLOW.join(' → ')}</p>
              <div className="flex gap-2">
                {canCancel(detailOrder) && (
                  <button className="btn-danger" disabled={updating} onClick={() => handleStatusChange(detailOrder, 'Cancelled')}>
                    Cancel Order
                  </button>
                )}
                {nextStatus(detailOrder.status) && (
                  <button className="btn-primary" disabled={updating} onClick={() => handleStatusChange(detailOrder, nextStatus(detailOrder.status))}>
                    Mark as {nextStatus(detailOrder.status)}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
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
