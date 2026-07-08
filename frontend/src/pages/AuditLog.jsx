import { useEffect, useState, useCallback } from 'react';
import Layout from '../components/Layout';
import Pagination from '../components/Pagination';
import { auditApi } from '../api/endpoints';
import { useToast } from '../context/ToastContext';

const ACTION_STYLES = {
  PRODUCT_CREATE: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  PRODUCT_UPDATE: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
  PRODUCT_DELETE: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  STOCK_ADJUST: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  ORDER_CREATE: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200',
  ORDER_CANCEL: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  ORDER_STATUS_UPDATE: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  USER_LOGIN: 'bg-ink-100 text-ink-600 ring-1 ring-ink-200',
  USER_LOGOUT: 'bg-ink-100 text-ink-600 ring-1 ring-ink-200',
};

const ACTION_TYPES = Object.keys(ACTION_STYLES);

export default function AuditLog() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [actionType, setActionType] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await auditApi.list({ actionType, page, limit: 15 });
      setLogs(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionType, page]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink-900">Audit Logs</h1>
        <p className="text-ink-500 text-sm mt-1">A complete history of important activities in the system.</p>
      </div>

      <div className="card p-4 mb-4">
        <select className="input max-w-xs" value={actionType} onChange={(e) => { setActionType(e.target.value); setPage(1); }}>
          <option value="">All Activity Types</option>
          {ACTION_TYPES.map((a) => <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>)}
        </select>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <p className="text-center py-10 text-ink-400">Loading logs...</p>
        ) : logs.length === 0 ? (
          <p className="text-center py-10 text-ink-400">No activity recorded yet.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {logs.map((log) => (
              <li key={log.id} className="px-5 py-4 flex items-start gap-4">
                <span className={`badge shrink-0 mt-0.5 ${ACTION_STYLES[log.action_type] || 'bg-ink-100 text-ink-600'}`}>
                  {log.action_type.replace(/_/g, ' ')}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-ink-800">{log.description}</p>
                  <p className="text-xs text-ink-400 mt-1">
                    {log.performed_by_name || 'System'} · {new Date(log.created_at).toLocaleString('en-IN')}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} limit={15} onPageChange={setPage} />
      </div>
    </Layout>
  );
}
