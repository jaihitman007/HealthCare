import React, { useState, useEffect } from 'react';
import { DoctorProfile, SlotInfo } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/Modal';
import { CountdownTimer } from '../../components/CountdownTimer';
import { UrgencyBadge } from '../../components/Badge';
import {
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  Stethoscope,
  Sparkles,
  ArrowRight,
  AlertTriangle,
  FileText,
} from 'lucide-react';

interface BookingFlowModalProps {
  doctor: DoctorProfile | null;
  isOpen: boolean;
  onClose: () => void;
  onBookingSuccess: () => void;
}

export const BookingFlowModal: React.FC<BookingFlowModalProps> = ({
  doctor,
  isOpen,
  onClose,
  onBookingSuccess,
}) => {
  const toast = useToast();
  const [step, setStep] = useState<'SLOT' | 'SYMPTOMS' | 'CONFIRMED'>('SLOT');

  // Next 14 days selector
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1); // Tomorrow
    return d.toISOString().split('T')[0];
  });

  const [slots, setSlots] = useState<SlotInfo[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<SlotInfo | null>(null);

  // Hold state
  const [holdData, setHoldData] = useState<{
    appointmentId: string;
    holdExpiresAt: string;
  } | null>(null);
  const [holdingSlot, setHoldingSlot] = useState(false);

  // Symptoms state
  const [symptomsText, setSymptomsText] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [confirmedData, setConfirmedData] = useState<any>(null);

  // Fetch slots whenever date or doctor changes
  useEffect(() => {
    if (!isOpen || !doctor || !selectedDate) return;

    const fetchSlots = async () => {
      setLoadingSlots(true);
      try {
        const res: any = await api.get(`/bookings/slots/${doctor.id}?date=${selectedDate}`);
        setSlots(res.data.slots || []);
      } catch (err: any) {
        toast.error(err.message || 'Failed to fetch slots');
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchSlots();
  }, [isOpen, doctor, selectedDate, toast]);

  // Reset state on close
  const handleModalClose = async () => {
    if (holdData && step === 'SYMPTOMS' && doctor && selectedSlot) {
      // Release slot hold in background
      try {
        await api.post('/bookings/release-hold', {
          doctorProfileId: doctor.id,
          slotStart: selectedSlot.slot_start,
        });
      } catch {
        // Ignore
      }
    }
    setStep('SLOT');
    setSelectedSlot(null);
    setHoldData(null);
    setSymptomsText('');
    setConfirmedData(null);
    onClose();
  };

  const handleHoldSlot = async (slot: SlotInfo) => {
    if (!doctor || !slot.available) return;
    setSelectedSlot(slot);
    setHoldingSlot(true);

    try {
      const res: any = await api.post('/bookings/hold', {
        doctorProfileId: doctor.id,
        slotStart: slot.slot_start,
        slotEnd: slot.slot_end,
      });

      setHoldData({
        appointmentId: res.data.appointmentId,
        holdExpiresAt: res.data.holdExpiresAt,
      });
      setStep('SYMPTOMS');
      toast.success('Slot temporarily reserved! Please describe your symptoms.');
    } catch (err: any) {
      toast.error(err.message || 'Slot is contested or unavailable');
      // Refresh slots
      const refreshRes: any = await api.get(`/bookings/slots/${doctor.id}?date=${selectedDate}`).catch(() => ({}));
      if (refreshRes.data) setSlots(refreshRes.data.slots || []);
    } finally {
      setHoldingSlot(false);
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doctor || !selectedSlot || !symptomsText.trim()) {
      toast.error('Please describe your symptoms');
      return;
    }

    setConfirming(true);
    try {
      const res: any = await api.post('/bookings/confirm', {
        appointmentId: holdData?.appointmentId,
        doctorProfileId: doctor.id,
        slotStart: selectedSlot.slot_start,
        slotEnd: selectedSlot.slot_end,
        symptomsText,
      });

      setConfirmedData(res.data);
      setStep('CONFIRMED');
      toast.success('Appointment successfully scheduled!');
      onBookingSuccess();
    } catch (err: any) {
      toast.error(err.message || 'Booking conflict occurred');
    } finally {
      setConfirming(false);
    }
  };

  if (!doctor) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleModalClose}
      title={
        step === 'CONFIRMED'
          ? '🎉 Booking Confirmed'
          : step === 'SYMPTOMS'
          ? 'Intake & Symptoms Assessment'
          : `Schedule Appointment with Dr. ${doctor.user?.name}`
      }
      maxWidth="max-w-3xl"
    >
      {/* Step 1: Slot Selection */}
      {step === 'SLOT' && (
        <div className="space-y-6">
          {/* Doctor Brief Card */}
          <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
            <div className="w-12 h-12 rounded-xl bg-brand-100 border border-brand-200 flex items-center justify-center text-brand-700 font-black text-lg">
              {doctor.user?.name?.slice(3, 5).toUpperCase() || 'DR'}
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900">{doctor.user?.name}</h4>
              <p className="text-xs font-semibold text-brand-600 uppercase tracking-wider">
                {doctor.specialisation} • {doctor.slot_duration_minutes} min consult
              </p>
            </div>
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              Select Consultation Date
            </label>
            <div className="relative">
              <input
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full sm:w-64 px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm font-semibold bg-white"
              />
            </div>
          </div>

          {/* Slots Grid */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                Available Time Slots
              </label>
              <div className="flex items-center gap-3 text-xs text-slate-500 font-medium">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-brand-500" /> Available
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> In Checkout / Held
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-200" /> Booked / Unavailable
                </span>
              </div>
            </div>

            {loadingSlots ? (
              <div className="py-12 text-center text-slate-400">
                <Clock className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-500" />
                <p className="text-xs font-semibold">Calculating doctor schedule...</p>
              </div>
            ) : slots.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-slate-50 border border-dashed border-slate-300">
                <CalendarIcon className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-600">
                  No slots available on this date. Doctor may be on leave or outside working hours.
                </p>
                <p className="text-xs text-slate-400 mt-1">Please try choosing another day.</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                {slots.map((slot) => {
                  const timeFormatted = new Date(slot.slot_start).toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                    timeZone: 'UTC',
                  });

                  if (!slot.available) {
                    return (
                      <div
                        key={slot.slot_start}
                        className={`p-2.5 rounded-xl border text-center text-xs font-semibold cursor-not-allowed ${
                          slot.held
                            ? 'bg-amber-50/70 border-amber-200 text-amber-700'
                            : 'bg-slate-50 border-slate-200 text-slate-400 line-through'
                        }`}
                      >
                        {timeFormatted}
                        <div className="text-[10px] tracking-tight">{slot.held ? 'Held' : 'Taken'}</div>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={slot.slot_start}
                      onClick={() => handleHoldSlot(slot)}
                      disabled={holdingSlot}
                      className="p-2.5 rounded-xl border border-brand-200 bg-brand-50/50 hover:bg-brand-500 hover:text-white hover:border-brand-500 text-brand-900 text-xs font-bold text-center transition-all active:scale-95 shadow-sm shadow-brand-500/5"
                    >
                      {timeFormatted}
                      <div className="text-[10px] opacity-75 font-normal">Available</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 2: Slot Held & Pre-Visit Symptom Form */}
      {step === 'SYMPTOMS' && selectedSlot && holdData && (
        <form onSubmit={handleConfirmBooking} className="space-y-5">
          {/* Active Hold Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200">
            <div>
              <div className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                Slot Reserved Exclusively For You
              </div>
              <div className="text-sm font-semibold text-amber-800">
                {new Date(selectedSlot.slot_start).toLocaleString('en-US', {
                  dateStyle: 'full',
                  timeStyle: 'short',
                  timeZone: 'UTC',
                })}
              </div>
            </div>
            <CountdownTimer
              expiresAt={holdData.holdExpiresAt}
              onExpire={() => {
                toast.error('Slot hold has expired. Please select a slot again.');
                setStep('SLOT');
              }}
            />
          </div>

          {/* AI Intake Notice */}
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs">
            <Sparkles className="w-5 h-5 text-sky-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">AI Clinical Triage Intake:</span> Describe what you are experiencing.
              Our server-side clinical AI will analyze urgency, synthesize your chief complaint, and generate
              custom diagnostic questions for Dr. {doctor.user?.name}.
            </div>
          </div>

          {/* Symptom Input */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
              Describe Your Symptoms & Health Concerns *
            </label>
            <textarea
              required
              rows={4}
              value={symptomsText}
              onChange={(e) => setSymptomsText(e.target.value)}
              placeholder="E.g., Severe pounding headache on the right side since Tuesday, accompanied by sensitivity to light and mild nausea..."
              className="w-full p-3.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm placeholder:text-slate-400"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleModalClose}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancel Reservation
            </button>
            <button
              type="submit"
              disabled={confirming || !symptomsText.trim()}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-500/25 transition-all disabled:opacity-50"
            >
              {confirming ? 'Analyzing & Booking...' : 'Confirm Appointment'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Step 3: Confirmed View with Pre-Visit AI Output */}
      {step === 'CONFIRMED' && confirmedData && (
        <div className="space-y-6">
          <div className="text-center py-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-600 mx-auto mb-3 shadow-md shadow-emerald-500/20">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-slate-900">Your Appointment is Booked!</h3>
            <p className="text-xs text-slate-500 mt-1">
              A confirmation email has been dispatched and Google Calendar event sync is underway.
            </p>
          </div>

          {/* AI Pre-Visit Analysis Result Card */}
          {confirmedData.symptomForm && (
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700">
                  <Sparkles className="w-4 h-4 text-brand-600" />
                  Pre-Visit AI Clinical Assessment
                </div>
                <UrgencyBadge level={confirmedData.symptomForm.urgency_level} />
              </div>

              {confirmedData.symptomForm.pre_visit_summary ? (
                (() => {
                  const summary = JSON.parse(confirmedData.symptomForm.pre_visit_summary);
                  return (
                    <div className="space-y-3 text-xs">
                      <div>
                        <span className="font-bold text-slate-600">Chief Complaint:</span>
                        <p className="font-semibold text-slate-900 mt-0.5">{summary.chief_complaint}</p>
                      </div>
                      <div>
                        <span className="font-bold text-slate-600">Suggested Questions for Consultation:</span>
                        <ul className="list-disc list-inside space-y-1 mt-1 text-slate-700">
                          {summary.suggested_questions?.map((q: string, i: number) => (
                            <li key={i}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                  AI summary unavailable — Dr. {doctor.user?.name} will review your raw symptom description.
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <button
              onClick={handleModalClose}
              className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors"
            >
              Done & View Appointments
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
