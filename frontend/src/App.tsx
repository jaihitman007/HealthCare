import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';

// Patient Pages
import { DoctorDirectory } from './pages/patient/DoctorDirectory';
import { MyAppointments } from './pages/patient/MyAppointments';
import { MedicationReminders } from './pages/patient/MedicationReminders';

// Doctor Pages
import { DoctorDashboard } from './pages/doctor/DoctorDashboard';
import { DoctorLeaveManager } from './pages/doctor/DoctorLeaveManager';

// Admin Pages
import { DoctorManager } from './pages/admin/DoctorManager';
import { LeaveCalendar } from './pages/admin/LeaveCalendar';
import { NotificationLogs } from './pages/admin/NotificationLogs';

export const App: React.FC = () => {
  const { user, loading, role } = useAuth();
  const [currentTab, setCurrentTab] = useState<string>('default');

  // Sync default tab whenever role changes
  useEffect(() => {
    if (!user) {
      setCurrentTab('login');
    } else if (role === 'PATIENT') {
      setCurrentTab('doctors');
    } else if (role === 'DOCTOR') {
      setCurrentTab('agenda');
    } else if (role === 'ADMIN') {
      setCurrentTab('doctors-admin');
    }
  }, [user, role]);

  const handleSelectTab = (tab: string) => {
    if (tab === 'default') {
      if (!user) setCurrentTab('login');
      else if (role === 'PATIENT') setCurrentTab('doctors');
      else if (role === 'DOCTOR') setCurrentTab('agenda');
      else if (role === 'ADMIN') setCurrentTab('doctors-admin');
    } else {
      setCurrentTab(tab);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Loading PulseCare Platform...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar currentTab={currentTab} onSelectTab={handleSelectTab} />

      <main className="flex-1">
        {/* Unauthenticated Auth Views */}
        {!user && (
          <>
            {currentTab === 'register' ? (
              <RegisterPage
                onSuccess={() => handleSelectTab('default')}
                onNavigateLogin={() => setCurrentTab('login')}
              />
            ) : (
              <LoginPage
                onSuccess={() => handleSelectTab('default')}
                onNavigateRegister={() => setCurrentTab('register')}
              />
            )}
          </>
        )}

        {/* Patient Portal Views */}
        {user && role === 'PATIENT' && (
          <>
            {currentTab === 'doctors' && <DoctorDirectory />}
            {currentTab === 'appointments' && <MyAppointments />}
            {currentTab === 'reminders' && <MedicationReminders />}
          </>
        )}

        {/* Doctor Portal Views */}
        {user && role === 'DOCTOR' && (
          <>
            {currentTab === 'agenda' && <DoctorDashboard />}
            {currentTab === 'leave' && <DoctorLeaveManager />}
          </>
        )}

        {/* Admin Portal Views */}
        {user && role === 'ADMIN' && (
          <>
            {currentTab === 'doctors-admin' && <DoctorManager />}
            {currentTab === 'leaves-admin' && <LeaveCalendar />}
            {currentTab === 'notifications-admin' && <NotificationLogs />}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-400 font-medium">
        PulseCare — Full-Stack Healthcare Appointment & AI Follow-up Platform © 2026
      </footer>
    </div>
  );
};
