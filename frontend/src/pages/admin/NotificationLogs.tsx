import React, { useState, useEffect } from 'react';
import { NotificationLog } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Bell, RefreshCw, Mail, Calendar, AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';

const STATUS_FILTERS = ['ALL', 'FAILED', 'SENT', 'RETRYING', 'PENDING'];

export const NotificationLogs: React.FC = () => {
  const toast = useToast();
  const [logs, setLogs] = useState<NotificationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedStatus !== 'ALL') params.append('status', selectedStatus);
      params.append('limit', '50');

      const res: any = await api.get(`/admin/notifications?${params.toString()}`);
      setLogs(res.data.logs || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load notification audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [selectedStatus]);

  const handleRetry = async (logId: string) => {
    setRetryingId(logId);
    try {
      await api.post(`/admin/notifications/${logId}/retry`);
      toast.success('Notification retry job re-enqueued to BullMQ');
      fetchLogs();
    } catch (err: any) {
      toast.error(err.message || 'Failed to retry notification');
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Notification & Queue Audit Trail</h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time delivery tracking and failure recovery for transactional emails and calendar synchronization
          </p>
        </div>
        <button
          onClick={fetchLogs}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 shadow-sm transition-all"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Logs
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {STATUS_FILTERS.map((st) => (
          <button
            key={st}
            onClick={() => setSelectedStatus(st)}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedStatus === st
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Audit Logs Table */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
          <Bell className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">No logs found</h3>
          <p className="text-xs text-slate-400 mt-1">Notification delivery attempts will be audited here.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-4 px-6">Timestamp / Type</th>
                  <th className="py-4 px-6">Recipient & Payload</th>
                  <th className="py-4 px-6">Delivery Status</th>
                  <th className="py-4 px-6">Retry Count</th>
                  <th className="py-4 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {logs.map((log) => {
                  let payloadObj: any = {};
                  try {
                    payloadObj = JSON.parse(log.payload);
                  } catch {
                    payloadObj = {};
                  }

                  const timeFormatted = new Date(log.created_at).toLocaleString('en-US', {
                    dateStyle: 'short',
                    timeStyle: 'medium',
                  });

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 flex-shrink-0">
                            {log.type === 'EMAIL' ? (
                              <Mail className="w-4 h-4 text-brand-600" />
                            ) : (
                              <Calendar className="w-4 h-4 text-purple-600" />
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-xs text-slate-900">{log.type}</div>
                            <div className="text-[11px] text-slate-400 font-medium">{timeFormatted}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-6 max-w-xs">
                        <div className="text-xs font-bold text-slate-800 truncate">
                          {payloadObj.to || payloadObj.recipientEmail || log.user?.email || 'N/A'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5 font-mono">
                          {payloadObj.subject || payloadObj.event || payloadObj.action || 'Payload Details'}
                        </div>
                        {log.error && (
                          <div className="text-[11px] text-rose-600 font-medium mt-1 truncate">
                            Error: {log.error}
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                            log.status === 'SENT'
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.status === 'FAILED'
                              ? 'bg-rose-100 text-rose-800'
                              : log.status === 'RETRYING'
                              ? 'bg-amber-100 text-amber-800 animate-pulse'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {log.status === 'SENT' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {log.status === 'FAILED' && <AlertCircle className="w-3.5 h-3.5" />}
                          {log.status}
                        </span>
                      </td>

                      <td className="py-4 px-6">
                        <span className="text-xs font-bold text-slate-700">
                          {log.retry_count} / 5 attempts
                        </span>
                      </td>

                      <td className="py-4 px-6 text-right">
                        {log.status === 'FAILED' && (
                          <button
                            onClick={() => handleRetry(log.id)}
                            disabled={retryingId === log.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 transition-colors disabled:opacity-50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            {retryingId === log.id ? 'Re-queueing...' : 'Retry Job'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
