import React, { useState, useEffect } from 'react';
import { DoctorProfile } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { AdminDoctorModal } from './AdminDoctorModal';
import { Stethoscope, Plus, Edit2, Trash2, Calendar, Clock, User as UserIcon } from 'lucide-react';

export const DoctorManager: React.FC = () => {
  const toast = useToast();
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorProfile | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const res: any = await api.get('/admin/doctors');
      setDoctors(res.data.doctors || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load doctors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, []);

  const handleOpenCreate = () => {
    setSelectedDoctor(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (doc: DoctorProfile) => {
    setSelectedDoctor(doc);
    setIsModalOpen(true);
  };

  const handleDeleteDoctor = async (docId: string, name?: string) => {
    if (!window.confirm(`Are you sure you want to remove ${name || 'this doctor'} from the practice?`)) return;
    try {
      await api.delete(`/admin/doctors/${docId}`);
      toast.success('Doctor profile deleted');
      fetchDoctors();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete doctor');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Manage Practice Physicians</h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure specialties, consultation slot durations, and practice roster
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-500/20 transition-all"
        >
          <Plus className="w-4 h-4" /> Add Doctor Profile
        </button>
      </div>

      {/* Doctors Table */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : doctors.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
          <Stethoscope className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">No doctors configured</h3>
          <p className="text-xs text-slate-400 mt-1">Click "Add Doctor Profile" to onboard your first physician.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-4 px-6">Doctor / Specialist</th>
                  <th className="py-4 px-6">Specialisation</th>
                  <th className="py-4 px-6">Slot Duration</th>
                  <th className="py-4 px-6">Consultations</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {doctors.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-center text-brand-700 font-bold text-sm flex-shrink-0">
                          {doc.user?.name?.slice(3, 5).toUpperCase() || 'DR'}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{doc.user?.name}</div>
                          <div className="text-xs text-slate-400">{doc.user?.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-bold bg-brand-50 text-brand-700 border border-brand-200">
                        {doc.specialisation}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {doc.slot_duration_minutes} min
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-xs font-bold text-slate-700">
                        {doc._count?.appointments || 0} bookings
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenEdit(doc)}
                          className="p-2 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                          title="Edit Profile"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteDoctor(doc.id, doc.user?.name)}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete Doctor"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Admin Doctor Modal */}
      <AdminDoctorModal
        doctor={selectedDoctor}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchDoctors}
      />
    </div>
  );
};
