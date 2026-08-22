import React, { useState } from 'react';
import { Appointment, PrescriptionItem } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/Modal';
import { Plus, Trash2, Sparkles, FileText, Pill, ArrowRight } from 'lucide-react';

interface VisitNoteModalProps {
  appointment: Appointment | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const VisitNoteModal: React.FC<VisitNoteModalProps> = ({
  appointment,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const toast = useToast();
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>([
    { medication: '', dosage: '', frequency: 'twice daily for 5 days', duration: '5 days' },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const handleAddMedication = () => {
    setPrescriptions((prev) => [
      ...prev,
      { medication: '', dosage: '', frequency: 'once daily for 7 days', duration: '7 days' },
    ]);
  };

  const handleRemoveMedication = (index: number) => {
    setPrescriptions((prev) => prev.filter((_, i) => i !== index));
  };

  const handlePrescriptionChange = (index: number, field: keyof PrescriptionItem, val: string) => {
    setPrescriptions((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appointment || !clinicalNotes.trim()) {
      toast.error('Please enter clinical notes');
      return;
    }

    const validPrescriptions = prescriptions.filter((p) => p.medication.trim() !== '');

    setSubmitting(true);
    try {
      await api.post(`/doctor/appointments/${appointment.id}/visit-note`, {
        clinicalNotes,
        prescription: validPrescriptions,
      });

      toast.success('Clinical consultation completed & AI patient summary generated!');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit visit note');
    } finally {
      setSubmitting(false);
    }
  };

  if (!appointment) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Clinical Consultation Note — ${appointment.patient?.name}`}
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Patient & Symptoms Recall */}
        {appointment.symptom_form && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
            <span className="font-bold text-slate-500 uppercase tracking-wider block">
              Patient Initial Symptoms:
            </span>
            <p className="text-slate-800 font-medium">{appointment.symptom_form.symptoms_text}</p>
          </div>
        )}

        {/* Clinical Notes Input */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
            Doctor Clinical Notes & Observations *
          </label>
          <textarea
            required
            rows={4}
            value={clinicalNotes}
            onChange={(e) => setClinicalNotes(e.target.value)}
            placeholder="Enter clinical examination observations, diagnosis, treatment recommendations..."
            className="w-full p-3.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm"
          />
        </div>

        {/* Structured Prescriptions */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Pill className="w-4 h-4 text-brand-600" /> Prescribed Medications (Structured)
            </label>
            <button
              type="button"
              onClick={handleAddMedication}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add Medication
            </button>
          </div>

          <div className="space-y-2.5">
            {prescriptions.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-3 rounded-xl bg-slate-50 border border-slate-200"
              >
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    placeholder="Medication name (e.g. Amoxicillin)"
                    value={item.medication}
                    onChange={(e) => handlePrescriptionChange(idx, 'medication', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold focus:outline-none focus:border-brand-500 bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    placeholder="Dosage (500mg)"
                    value={item.dosage}
                    onChange={(e) => handlePrescriptionChange(idx, 'dosage', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-500 bg-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    placeholder="twice daily for 5 days"
                    value={item.frequency}
                    onChange={(e) => handlePrescriptionChange(idx, 'frequency', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-500 bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    placeholder="5 days"
                    value={item.duration}
                    onChange={(e) => handlePrescriptionChange(idx, 'duration', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-brand-500 bg-white"
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRemoveMedication(idx)}
                    className="p-2 text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Post-Visit Generator Notice */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
          <Sparkles className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Automated Post-Visit AI Summary & Reminder Scheduler:</span> Submitting this
            consultation will prompt server-side Claude to convert your notes into patient-friendly language and
            automatically parse prescription frequencies into concrete reminder notifications.
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-500/25 transition-all disabled:opacity-50"
          >
            {submitting ? 'Translating & Submitting...' : 'Complete Consultation'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </Modal>
  );
};
