import React, { useState, useEffect } from 'react';
import { MedicationReminder } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Pill, Clock, CheckCircle2, AlertCircle, Calendar } from 'lucide-react';

export const MedicationReminders: React.FC = () => {
  const toast = useToast();
  const [reminders, setReminders] = useState<MedicationReminder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReminders = async () => {
      setLoading(true);
      try {
        const res: any = await api.get('/patient/my-reminders');
        setReminders(res.data.reminders || []);
      } catch (err: any) {
        toast.error(err.message || 'Failed to fetch medication reminders');
      } finally {
        setLoading(false);
      }
    };

    fetchReminders();
  }, [toast]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Medication Reminders</h1>
        <p className="text-sm text-slate-500 mt-1">
          Automated schedule for your prescribed doses and health regimen
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : reminders.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
          <Pill className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">No active medication reminders</h3>
          <p className="text-xs text-slate-400 mt-1">
            When a doctor prescribes medication during your consultation, concrete reminder times will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {reminders.map((rem) => {
            const timeFormatted = new Date(rem.next_send_at).toLocaleString('en-US', {
              dateStyle: 'medium',
              timeStyle: 'short',
            });
            const isSent = rem.status === 'SENT';

            return (
              <div
                key={rem.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-center text-brand-600 flex-shrink-0">
                        <Pill className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{rem.medication}</h4>
                        <span className="text-xs text-slate-500">{rem.frequency}</span>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        isSent
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {isSent ? 'Dispatched' : 'Scheduled'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200/60 font-medium">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Dose Time: {timeFormatted}</span>
                  </div>
                </div>

                {rem.appointment?.doctor?.user?.name && (
                  <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 font-medium">
                    Prescribed by Dr. {rem.appointment.doctor.user.name}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
