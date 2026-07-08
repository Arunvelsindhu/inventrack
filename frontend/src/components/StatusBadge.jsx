const STATUS_STYLES = {
  Pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  Confirmed: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  Processing: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200',
  Shipped: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  Delivered: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  Cancelled: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  active: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  inactive: 'bg-ink-100 text-ink-600 ring-1 ring-ink-200',
};

export default function StatusBadge({ status }) {
  return <span className={`badge ${STATUS_STYLES[status] || 'bg-ink-100 text-ink-600'}`}>{status}</span>;
}
