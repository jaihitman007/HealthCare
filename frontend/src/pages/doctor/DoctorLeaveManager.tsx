import React, { useState, useEffect } from 'react';
import { DoctorLeave } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Calendar, Trash2, Plus, AlertTriangle, CheckCircle2 } from 'lucide-react';

export const DoctorLeaveManager: React.FC = () => {
  const toast = useToast();
  const [leaves, setLeaves] = useState<DoctorLeave[]>([]);
  const [loading, setLoading] = useState(true);
  const [leaveDate, setLeaveDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const res: any = await api.get('/doctor/dashboard');
      setLeaves(res.data.leaves || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load leaves');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveDate || !reason.trim()) {
      toast.error('Please select a date and reason');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/doctor/leave', {
        date: leaveDate,
        reason,
      });

      toast.success('Leave scheduled. Conflicting appointments have been cancelled and patients notified.');
      setLeaveDate('');
      setReason('');
      fetchDashboardData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to mark leave');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveLeave = async (leaveId: string) => {
    try {
      await api.delete(`/doctor/leave/${leaveId}`);
      toast.success('Leave removed');
      fetchDashboardData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove leave');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Manage Practice Leave</h1>
        <p className="text-sm text-slate-500 mt-1">
          Block dates on your schedule. Conflicting bookings will be automatically cancelled with patient notifications.
        </p>
      </div>

      {/* Leave Form Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-brand-600" />
          Schedule New Leave Date
        </h3>

        <form onSubmit={handleAddLeave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Leave Date *
              </label>
              <input
                type="date"
                required
                min={new Date().toISOString().split('T')[0]}
                value={leaveDate}
                onChange={(e) => setLeaveDate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Reason / Note *
              </label>
              <input
                type="text"
                required
                placeholder="E.g., Medical Conference, Annual Leave"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm"
              />
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <strong>Event-Driven Conflict Cancellation:</strong> If any patients have bookings on this date,
              their appointments will automatically transition to <span className="font-semibold text-rose-700">CANCELLED</span>,
              and priority notifications will be dispatched.
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-500/20 transition-all disabled:opacity-50"
            >
              {submitting ? 'Processing...' : 'Mark Leave & Resolve Conflicts'}
            </button>
          </div>
        </form>
      </div>

      {/* Scheduled Leaves List */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-900">Your Scheduled Leaves</h3>

        {loading ? (
          <div className="space-y-2">
            {[1, 2].map((n) => (
              <div key={n} className="h-14 bg-slate-50 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : leaves.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">No upcoming leaves scheduled.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {leaves.map((leave) => {
              const formatted = new Date(leave.date).toLocaleDateString('en-US', {
                dateStyle: 'full',
                timeZone: 'UTC',
              });

              return (
                <div key={leave.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{formatted}</div>
                    <div className="text-xs text-slate-500">{leave.reason}</div>
                  </div>
                  <button
                    onClick={() => handleRemoveLeave(leave.id)}
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Remove leave"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
