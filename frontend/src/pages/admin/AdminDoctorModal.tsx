import React, { useState, useEffect } from 'react';
import { DoctorProfile } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Modal } from '../../components/Modal';

interface AdminDoctorModalProps {
  doctor: DoctorProfile | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminDoctorModal: React.FC<AdminDoctorModalProps> = ({
  doctor,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const toast = useToast();
  const isEditing = !!doctor;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [specialisation, setSpecialisation] = useState('Cardiology');
  const [slotDuration, setSlotDuration] = useState(30);
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (doctor) {
      setName(doctor.user?.name || '');
      setEmail(doctor.user?.email || '');
      setPhone(doctor.user?.phone || '');
      setSpecialisation(doctor.specialisation || 'General Medicine');
      setSlotDuration(doctor.slot_duration_minutes || 30);
      setBio(doctor.bio || '');
    } else {
      setName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setSpecialisation('Cardiology');
      setSlotDuration(30);
      setBio('');
    }
  }, [doctor, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const defaultWorkingHours = {
      monday: [{ start: '09:00', end: '13:00' }, { start: '14:00', end: '17:00' }],
      tuesday: [{ start: '09:00', end: '13:00' }, { start: '14:00', end: '17:00' }],
      wednesday: [{ start: '09:00', end: '13:00' }, { start: '14:00', end: '17:00' }],
      thursday: [{ start: '09:00', end: '13:00' }, { start: '14:00', end: '17:00' }],
      friday: [{ start: '09:00', end: '13:00' }, { start: '14:00', end: '16:00' }],
    };

    try {
      if (isEditing && doctor) {
        await api.put(`/admin/doctors/${doctor.id}`, {
          name,
          phone,
          specialisation,
          slot_duration_minutes: Number(slotDuration),
          bio,
        });
        toast.success('Doctor profile updated successfully');
      } else {
        if (!email || !password || !name) {
          toast.error('Please fill required fields');
          return;
        }
        await api.post('/admin/doctors', {
          email,
          password,
          name,
          phone,
          specialisation,
          slot_duration_minutes: Number(slotDuration),
          bio,
          working_hours: defaultWorkingHours,
        });
        toast.success('Doctor profile created successfully');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save doctor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Doctor: ${doctor?.user?.name}` : 'Create New Doctor Profile'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
            Doctor Full Name *
          </label>
          <input
            type="text"
            required
            placeholder="Dr. Gregory House"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm"
          />
        </div>

        {!isEditing && (
          <>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                placeholder="doctor@healthcare.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Initial Password *
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm"
              />
            </div>
          </>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Specialisation *
            </label>
            <input
              type="text"
              required
              value={specialisation}
              onChange={(e) => setSpecialisation(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
              Slot Duration (Minutes) *
            </label>
            <select
              value={slotDuration}
              onChange={(e) => setSlotDuration(Number(e.target.value))}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm bg-white"
            >
              <option value={15}>15 Minutes</option>
              <option value={20}>20 Minutes</option>
              <option value={30}>30 Minutes</option>
              <option value={45}>45 Minutes</option>
              <option value={60}>60 Minutes</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
            Phone Number
          </label>
          <input
            type="tel"
            placeholder="+1 (555) 000-0000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
            Clinical Bio & Specialities *
          </label>
          <textarea
            rows={3}
            required
            placeholder="Clinical background, qualifications, and patient care philosophy..."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm"
          />
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-500/20 transition-all disabled:opacity-50"
          >
            {loading ? 'Saving...' : isEditing ? 'Update Profile' : 'Create Doctor'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
