import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { dashboardApi } from '../api/endpoints';

const PIE_COLORS = ['#f59e0b', '#0ea5e9', '#8b5cf6', '#6366f1', '#10b981', '#ef4444'];

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi
      .summary()
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64 text-ink-400">Loading dashboard...</div>
      </Layout>
    );
  }

  const cards = [
    { label: 'Total Products', value: data.totalProducts, icon: '📦', accent: 'bg-brand-50 text-brand-700' },
    { label: 'Total Orders', value: data.totalOrders, icon: '🧾', accent: 'bg-violet-50 text-violet-700' },
    {
      label: 'Total Revenue',
      value: `₹${Number(data.totalRevenue).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
      icon: '💰',
      accent: 'bg-emerald-50 text-emerald-700',
    },
    { label: 'Pending Orders', value: data.pendingOrders, icon: '⏳', accent: 'bg-amber-50 text-amber-700' },
    { label: 'Low Stock Items', value: data.lowStockCount, icon: '⚠️', accent: 'bg-red-50 text-red-700' },
  ];

  return (
    <Layout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Dashboard</h1>
          <p className="text-ink-500 text-sm mt-1">Overview of your inventory and order performance.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        {cards.map((c) => (
          <div key={c.label} className="card p-5">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-lg mb-3 ${c.accent}`}>{c.icon}</div>
            <p className="text-2xl font-bold text-ink-900">{c.value}</p>
            <p className="text-xs text-ink-500 mt-1">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="card p-6 lg:col-span-2">
          <h3 className="font-semibold text-ink-900 mb-4">Revenue Trend (last 14 days)</h3>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={data.revenueTrend}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3672f5" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#3672f5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#7e88a0' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#7e88a0' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid #eceef2', fontSize: 12 }}
                formatter={(val) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Revenue']}
              />
              <Area type="monotone" dataKey="revenue" stroke="#3672f5" strokeWidth={2} fill="url(#rev)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-6">
          <h3 className="font-semibold text-ink-900 mb-4">Orders by Status</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={data.ordersByStatus} dataKey="count" nameKey="status" innerRadius={45} outerRadius={80} paddingAngle={2}>
                {data.ordersByStatus.map((entry, i) => (
                  <Cell key={entry.status} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #eceef2', fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-x-3 gap-y-1 justify-center mt-1">
            {data.ordersByStatus.map((s, i) => (
              <span key={s.status} className="flex items-center gap-1.5 text-xs text-ink-500">
                <span className="w-2 h-2 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                {s.status} ({s.count})
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-ink-900">Low Stock Products</h3>
            <Link to="/products?lowStock=true" className="text-xs font-medium text-brand-600 hover:underline">
              View all
            </Link>
          </div>
          {data.lowStockProducts.length === 0 ? (
            <p className="text-sm text-ink-400 py-6 text-center">All products are well stocked 🎉</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {data.lowStockProducts.map((p) => (
                <li key={p.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-ink-800">{p.name}</p>
                    <p className="text-xs text-ink-400">{p.sku}</p>
                  </div>
                  <span className="badge bg-red-50 text-red-700 ring-1 ring-red-200">
                    {p.stock_quantity} left (limit {p.low_stock_limit})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-ink-900">Recent Orders</h3>
            <Link to="/orders" className="text-xs font-medium text-brand-600 hover:underline">
              View all
            </Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <p className="text-sm text-ink-400 py-6 text-center">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {data.recentOrders.map((o) => (
                <li key={o.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-ink-800">{o.order_number}</p>
                    <p className="text-xs text-ink-400">{o.customer_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-ink-800">₹{Number(o.total_amount).toLocaleString('en-IN')}</p>
                    <StatusBadge status={o.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Layout>
  );
}
