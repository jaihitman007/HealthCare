import React, { useState, useEffect } from 'react';
import { Appointment } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { StatusBadge, UrgencyBadge } from '../../components/Badge';
import {
  Calendar as CalendarIcon,
  Clock,
  User as UserIcon,
  Sparkles,
  FileText,
  Pill,
  XCircle,
  CheckCircle2,
  CalendarCheck,
} from 'lucide-react';

export const MyAppointments: React.FC = () => {
  const toast = useToast();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const res: any = await api.get('/patient/my-appointments');
      setAppointments(res.data.appointments || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load appointments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  const handleCancelAppointment = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    setCancellingId(id);
    try {
      await api.post(`/patient/appointments/${id}/cancel`);
      toast.success('Appointment cancelled successfully');
      fetchAppointments();
    } catch (err: any) {
      toast.error(err.message || 'Failed to cancel appointment');
    } finally {
      setCancellingId(null);
    }
  };

  const handleConnectCalendar = async () => {
    try {
      const res: any = await api.get('/auth/google/url');
      if (res.data.url) {
        window.location.href = res.data.url;
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not initiate Google Calendar connection');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">My Medical Consultations</h1>
          <p className="text-sm text-slate-500 mt-1">
            Track upcoming bookings, post-visit clinical summaries, and prescriptions
          </p>
        </div>
        <button
          onClick={handleConnectCalendar}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 shadow-sm transition-all"
        >
          <CalendarCheck className="w-4 h-4 text-brand-600" />
          Connect Google Calendar
        </button>
      </div>

      {/* Appointment Cards */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : appointments.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
          <CalendarIcon className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">No appointments scheduled</h3>
          <p className="text-xs text-slate-400 mt-1">Browse our specialists directory to book a consultation.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {appointments.map((appt) => {
            const dateFormatted = new Date(appt.slot_start).toLocaleString('en-US', {
              dateStyle: 'full',
              timeStyle: 'short',
              timeZone: 'UTC',
            });

            return (
              <div
                key={appt.id}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden divide-y divide-slate-100"
              >
                {/* Card Header */}
                <div className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-center text-brand-700 font-black text-lg flex-shrink-0">
                      {appt.doctor?.user?.name?.slice(3, 5).toUpperCase() || 'DR'}
                    </div>
                    <div>
                      <div className="flex items-center gap-3">
                        <h3 className="text-base font-bold text-slate-900">{appt.doctor?.user?.name}</h3>
                        <StatusBadge status={appt.status} />
                      </div>
                      <p className="text-xs font-semibold text-brand-600 mt-0.5">
                        {appt.doctor?.specialisation}
                      </p>
                      <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1 font-medium">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {dateFormatted}
                      </p>
                    </div>
                  </div>

                  {appt.status === 'BOOKED' && (
                    <button
                      onClick={() => handleCancelAppointment(appt.id)}
                      disabled={cancellingId === appt.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {cancellingId === appt.id ? 'Cancelling...' : 'Cancel Appointment'}
                    </button>
                  )}
                </div>

                {/* Pre-Visit Symptoms & AI Summary Section */}
                {appt.symptom_form && (
                  <div className="p-6 bg-slate-50/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                        <Sparkles className="w-4 h-4 text-brand-600" />
                        Pre-Visit Symptoms & AI Triage
                      </div>
                      <UrgencyBadge level={appt.symptom_form.urgency_level} />
                    </div>

                    <div className="text-xs text-slate-700 bg-white p-3.5 rounded-xl border border-slate-200/80">
                      <span className="font-bold text-slate-500 block mb-1">Reported Symptoms:</span>
                      {appt.symptom_form.symptoms_text}
                    </div>

                    {appt.symptom_form.pre_visit_summary && (
                      (() => {
                        const summary = JSON.parse(appt.symptom_form.pre_visit_summary);
                        return (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div className="bg-sky-50/60 border border-sky-200/80 p-3 rounded-xl">
                              <span className="font-bold text-sky-900 block mb-1">Chief Complaint:</span>
                              <p className="text-sky-800 font-medium">{summary.chief_complaint}</p>
                            </div>
                            <div className="bg-slate-100/70 border border-slate-200 p-3 rounded-xl">
                              <span className="font-bold text-slate-800 block mb-1">AI Consultation Questions:</span>
                              <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                                {summary.suggested_questions?.map((q: string, idx: number) => (
                                  <li key={idx}>{q}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        );
                      })()
                    )}
                  </div>
                )}

                {/* Post-Visit Clinical Notes, Prescriptions & AI Summary */}
                {appt.visit_note && (
                  <div className="p-6 bg-emerald-50/30 space-y-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-900">
                      <FileText className="w-4 h-4 text-emerald-600" />
                      Post-Consultation Clinical Summary & Care Plan
                    </div>

                    {/* AI Patient Summary */}
                    {appt.visit_note.post_visit_summary && (
                      (() => {
                        const postAi = JSON.parse(appt.visit_note.post_visit_summary);
                        return (
                          <div className="space-y-3 bg-white p-4 rounded-xl border border-emerald-200/80 text-xs">
                            <div>
                              <span className="font-bold text-emerald-900 block mb-1">Patient-Friendly Summary:</span>
                              <p className="text-slate-700 leading-relaxed">{postAi.summary}</p>
                            </div>

                            <div>
                              <span className="font-bold text-emerald-900 block mb-1">Medication Schedule:</span>
                              <p className="text-slate-700">{postAi.medication_schedule}</p>
                            </div>

                            {postAi.follow_up_steps?.length > 0 && (
                              <div>
                                <span className="font-bold text-emerald-900 block mb-1">Follow-up Instructions:</span>
                                <ul className="list-disc list-inside space-y-1 text-slate-700">
                                  {postAi.follow_up_steps.map((s: string, idx: number) => (
                                    <li key={idx}>{s}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        );
                      })()
                    )}

                    {/* Prescriptions */}
                    {appt.visit_note.prescription && (
                      (() => {
                        try {
                          const items = JSON.parse(appt.visit_note.prescription);
                          if (!Array.isArray(items) || items.length === 0) return null;
                          return (
                            <div className="space-y-2">
                              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                                <Pill className="w-3.5 h-3.5 text-brand-600" /> Prescribed Medications
                              </span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {items.map((item, idx) => (
                                  <div
                                    key={idx}
                                    className="p-3 rounded-xl bg-white border border-slate-200 text-xs space-y-0.5"
                                  >
                                    <div className="font-bold text-slate-900">
                                      {item.medication} <span className="text-brand-600 font-normal">({item.dosage})</span>
                                    </div>
                                    <div className="text-slate-500">
                                      {item.frequency} • {item.duration}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        } catch {
                          return null;
                        }
                      })()
                    )}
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
