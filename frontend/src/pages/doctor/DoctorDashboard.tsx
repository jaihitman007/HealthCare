import React, { useState, useEffect } from 'react';
import { Appointment } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { StatusBadge, UrgencyBadge } from '../../components/Badge';
import { VisitNoteModal } from './VisitNoteModal';
import {
  Calendar as CalendarIcon,
  Clock,
  User as UserIcon,
  Sparkles,
  FileEdit,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export const DoctorDashboard: React.FC = () => {
  const toast = useToast();
  const [todayAppointments, setTodayAppointments] = useState<Appointment[]>([]);
  const [upcomingAppointments, setUpcomingAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res: any = await api.get('/doctor/dashboard');
      setTodayAppointments(res.data.todayAppointments || []);
      setUpcomingAppointments(res.data.upcomingAppointments || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load doctor agenda');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleOpenVisitNote = (appt: Appointment) => {
    setSelectedAppointment(appt);
    setIsNoteModalOpen(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Clinical Consultation Agenda</h1>
        <p className="text-sm text-slate-500 mt-1">
          Review patient symptom intakes, AI urgency triage, and submit clinical notes with structured prescriptions
        </p>
      </div>

      {/* Today's Consultations */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-brand-500 animate-pulse" />
            Today's Schedule ({todayAppointments.length})
          </h2>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-40 bg-white rounded-2xl border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : todayAppointments.length === 0 ? (
          <div className="text-center py-10 bg-white rounded-2xl border border-slate-200">
            <CalendarIcon className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-500">No appointments scheduled for today.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {todayAppointments.map((appt) => (
              <AppointmentCard
                key={appt.id}
                appointment={appt}
                onOpenNote={() => handleOpenVisitNote(appt)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Upcoming Consultations */}
      <div className="space-y-4 pt-4">
        <h2 className="text-lg font-bold text-slate-900">
          Upcoming Consultations ({upcomingAppointments.length})
        </h2>

        {upcomingAppointments.length === 0 ? (
          <div className="text-center py-10 bg-white rounded-2xl border border-slate-200">
            <p className="text-xs text-slate-400">No future bookings on schedule.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {upcomingAppointments.map((appt) => (
              <AppointmentCard
                key={appt.id}
                appointment={appt}
                onOpenNote={() => handleOpenVisitNote(appt)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Visit Note Modal */}
      <VisitNoteModal
        appointment={selectedAppointment}
        isOpen={isNoteModalOpen}
        onClose={() => setIsNoteModalOpen(false)}
        onSuccess={() => {
          fetchDashboard();
        }}
      />
    </div>
  );
};

const AppointmentCard: React.FC<{
  appointment: Appointment;
  onOpenNote: () => void;
}> = ({ appointment, onOpenNote }) => {
  const dateFormatted = new Date(appointment.slot_start).toLocaleString('en-US', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'UTC',
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden divide-y divide-slate-100">
      <div className="p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 font-black text-base flex-shrink-0">
            <UserIcon className="w-6 h-6 text-slate-500" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h3 className="text-base font-bold text-slate-900">{appointment.patient?.name}</h3>
              <StatusBadge status={appointment.status} />
              {appointment.symptom_form && (
                <UrgencyBadge level={appointment.symptom_form.urgency_level} />
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {dateFormatted}
            </p>
            {appointment.patient?.phone && (
              <p className="text-xs text-slate-400 mt-0.5">Phone: {appointment.patient.phone}</p>
            )}
          </div>
        </div>

        {appointment.status === 'BOOKED' && (
          <button
            onClick={onOpenNote}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 active:scale-95 shadow-md shadow-brand-500/20 transition-all"
          >
            <FileEdit className="w-4 h-4" />
            Enter Visit Note & Prescription
          </button>
        )}

        {appointment.status === 'COMPLETED' && (
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
            <CheckCircle2 className="w-4 h-4" /> Consultation Completed
          </div>
        )}
      </div>

      {/* Pre-Visit Symptoms & AI Summary Section */}
      {appointment.symptom_form && (
        <div className="p-6 bg-slate-50/70 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            <Sparkles className="w-4 h-4 text-brand-600" /> Pre-Visit Patient Intake & AI Triage
          </div>

          <div className="text-xs text-slate-800 bg-white p-3.5 rounded-xl border border-slate-200/80">
            <span className="font-bold text-slate-500 block mb-1">Raw Symptoms Reported:</span>
            {appointment.symptom_form.symptoms_text}
          </div>

          {appointment.symptom_form.pre_visit_summary ? (
            (() => {
              const summary = JSON.parse(appointment.symptom_form.pre_visit_summary);
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-sky-50/60 border border-sky-200 p-3.5 rounded-xl">
                    <span className="font-bold text-sky-900 block mb-1">Chief Complaint:</span>
                    <p className="text-sky-800 font-semibold">{summary.chief_complaint}</p>
                  </div>
                  <div className="bg-brand-50/50 border border-brand-200 p-3.5 rounded-xl">
                    <span className="font-bold text-brand-900 block mb-1">AI Suggested Questions for Doctor:</span>
                    <ul className="list-disc list-inside space-y-1 text-slate-700 font-medium">
                      {summary.suggested_questions?.map((q: string, idx: number) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
              AI summary unavailable — review raw symptoms above.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
