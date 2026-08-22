import React, { useState, useEffect } from 'react';
import { DoctorProfile } from '../../types';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { BookingFlowModal } from './BookingFlowModal';
import { Search, Stethoscope, Clock, Calendar, ArrowRight, Award } from 'lucide-react';

const SPECIALISATIONS = ['All', 'Cardiology', 'Dermatology', 'Pediatrics', 'Orthopedics', 'General Medicine'];

export const DoctorDirectory: React.FC = () => {
  const toast = useToast();
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSpecialisation, setSelectedSpecialisation] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorProfile | null>(null);
  const [isBookingOpen, setIsBookingOpen] = useState(false);

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedSpecialisation !== 'All') params.append('specialisation', selectedSpecialisation);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());

      const res: any = await api.get(`/patient/doctors?${params.toString()}`);
      setDoctors(res.data.doctors || []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load doctors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, [selectedSpecialisation]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchDoctors();
  };

  const handleOpenBooking = (doc: DoctorProfile) => {
    setSelectedDoctor(doc);
    setIsBookingOpen(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-brand-950 to-brand-900 text-white p-8 md:p-12 shadow-xl">
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-brand-500/20 text-brand-300 border border-brand-500/30 backdrop-blur-md">
            <Award className="w-3.5 h-3.5" /> Verified Medical Specialists
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
            Consult Premier Doctors & Specialists
          </h1>
          <p className="text-sm md:text-base text-slate-300">
            Intelligent appointment scheduling with real-time slot holds and server-side AI clinical symptom analysis.
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Specialisation Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
          {SPECIALISATIONS.map((spec) => (
            <button
              key={spec}
              onClick={() => setSelectedSpecialisation(spec)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                selectedSpecialisation === spec
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-500/25'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {spec}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 transform -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by doctor name or specialty..."
            className="w-full pl-10 pr-24 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 text-sm bg-white shadow-sm"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1.5 bottom-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
          >
            Search
          </button>
        </form>
      </div>

      {/* Doctor Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-64 rounded-2xl bg-white border border-slate-200 p-6 animate-pulse" />
          ))}
        </div>
      ) : doctors.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
          <Stethoscope className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">No doctors matched your criteria</h3>
          <p className="text-xs text-slate-400 mt-1">Try resetting your filter or searching for another keyword.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {doctors.map((doc) => (
            <div
              key={doc.id}
              className="group flex flex-col justify-between bg-white rounded-2xl border border-slate-200/90 p-6 hover:shadow-xl hover:border-brand-300 hover:shadow-brand-500/5 transition-all duration-300"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-brand-50 to-sky-100 border border-brand-200 flex items-center justify-center text-brand-700 font-black text-base shadow-sm">
                      {doc.user?.name?.slice(3, 5).toUpperCase() || 'DR'}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                        {doc.user?.name}
                      </h3>
                      <span className="inline-block text-xs font-bold text-brand-600">
                        {doc.specialisation}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {doc.bio}
                </p>

                <div className="flex items-center gap-4 text-xs font-medium text-slate-500 pt-2 border-t border-slate-100">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {doc.slot_duration_minutes} min slot
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Mon - Fri
                  </span>
                </div>
              </div>

              <div className="pt-5 mt-4">
                <button
                  onClick={() => handleOpenBooking(doc)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 active:scale-[0.98] shadow-md shadow-brand-500/20 transition-all"
                >
                  Book Consultation
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Booking Flow Modal */}
      <BookingFlowModal
        doctor={selectedDoctor}
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
        onBookingSuccess={() => {
          fetchDoctors();
        }}
      />
    </div>
  );
};
