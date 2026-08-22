import React, { useState, useEffect } from 'react';
import { DoctorLeave, DoctorProfile } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Calendar, Plus, AlertTriangle, Stethoscope } from 'lucide-react';

export const LeaveCalendar: React.FC = () => {
  const toast = useToast();
  const [leaves, setLeaves] = useState<DoctorLeave[]>([]);
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [leaveDate, setLeaveDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [leavesRes, docsRes]: any = await Promise.all([
        api.get('/admin/leaves'),
        api.get('/admin/doctors'),
      ]);
      setLeaves(leavesRes.data.leaves || []);
      const docList = docsRes.data.doctors || [];
      setDoctors(docList);
      if (docList.length > 0 && !selectedDoctorId) {
        setSelectedDoctorId(docList[0].id);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load leaves');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctorId || !leaveDate || !reason.trim()) {
      toast.error('Please complete all fields');
      return;
    }

    setSubmitting(true);
    try {
      await api.post(`/admin/doctors/${selectedDoctorId}/leaves`, {
        date: leaveDate,
        reason,
      });

      toast.success('Doctor leave registered. Conflicting appointments cancelled & patients notified.');
      setLeaveDate('');
      setReason('');
      fetchData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to schedule leave');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Practice Leave Schedules</h1>
        <p className="text-sm text-slate-500 mt-1">
          Monitor physician leave schedules and event-driven conflict cancellations across the practice
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Add Leave Card */}
        <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 h-fit">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-brand-600" /> Mark Doctor Leave
          </h3>

          <form onSubmit={handleAddLeave} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Select Physician *
              </label>
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm bg-white"
              >
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.user?.name} ({doc.specialisation})
                  </option>
                ))}
              </select>
            </div>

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
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Reason *
              </label>
              <input
                type="text"
                required
                placeholder="Annual Leave, Medical Conference, Sick Leave"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm"
              />
            </div>

            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <strong>Event Trigger:</strong> Submitting will trigger an event cancelling any existing bookings on
                that day and dispatching patient notification emails.
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-500/20 transition-all disabled:opacity-50"
            >
              {submitting ? 'Scheduling Leave...' : 'Apply Leave & Notify Patients'}
            </button>
          </form>
        </div>

        {/* Leaves Schedule List */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900">All Scheduled Doctor Leaves</h3>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-16 bg-slate-50 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : leaves.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-400">No upcoming leaves scheduled across practice physicians.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {leaves.map((leave) => {
                const formatted = new Date(leave.date).toLocaleDateString('en-US', {
                  dateStyle: 'full',
                  timeZone: 'UTC',
                });

                return (
                  <div key={leave.id} className="py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 font-bold text-xs flex-shrink-0">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{leave.doctor?.user?.name}</h4>
                        <p className="text-xs font-medium text-slate-500">{leave.reason}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-slate-800">{formatted}</div>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                        On Leave
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
