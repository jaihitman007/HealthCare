export type Role = 'PATIENT' | 'DOCTOR' | 'ADMIN';

export type AppointmentStatus = 'HELD' | 'BOOKED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  phone?: string;
  doctor_profile?: DoctorProfile;
}

export interface DoctorProfile {
  id: string;
  user_id: string;
  user?: User;
  specialisation: string;
  working_hours: any;
  slot_duration_minutes: number;
  bio: string;
  leaves?: DoctorLeave[];
  _count?: {
    appointments: number;
  };
}

export interface DoctorLeave {
  id: string;
  doctor_id: string;
  date: string;
  reason: string;
  doctor?: {
    user?: {
      name: string;
      email: string;
    };
  };
}

export interface PreVisitSummary {
  urgency_level: 'Low' | 'Medium' | 'High';
  chief_complaint: string;
  suggested_questions: string[];
}

export interface SymptomForm {
  id: string;
  appointment_id: string;
  symptoms_text: string;
  pre_visit_summary?: string | null;
  urgency_level: 'Low' | 'Medium' | 'High';
  ai_status: string;
  submitted_at: string;
}

export interface PrescriptionItem {
  medication: string;
  dosage: string;
  frequency: string;
  duration: string;
}

export interface PostVisitSummary {
  summary: string;
  medication_schedule: string;
  follow_up_steps: string[];
}

export interface VisitNote {
  id: string;
  appointment_id: string;
  clinical_notes: string;
  prescription: string; // JSON string of PrescriptionItem[]
  post_visit_summary?: string | null;
  ai_status: string;
  created_at: string;
}

export interface MedicationReminder {
  id: string;
  appointment_id: string;
  medication: string;
  frequency: string;
  next_send_at: string;
  status: 'PENDING' | 'SENT' | 'FAILED' | 'CANCELLED';
  appointment?: {
    doctor?: {
      user?: {
        name: string;
      };
    };
  };
}

export interface Appointment {
  id: string;
  patient_id: string;
  patient?: User;
  doctor_id: string;
  doctor?: DoctorProfile;
  slot_start: string;
  slot_end: string;
  status: AppointmentStatus;
  hold_expires_at?: string | null;
  symptom_form?: SymptomForm;
  visit_note?: VisitNote;
  medication_reminders?: MedicationReminder[];
  calendar_event?: {
    patient_event_id?: string;
    doctor_event_id?: string;
  };
  created_at: string;
}

export interface SlotInfo {
  slot_start: string;
  slot_end: string;
  available: boolean;
  held: boolean;
}

export interface NotificationLog {
  id: string;
  user_id?: string | null;
  user?: {
    name: string;
    email: string;
    role: Role;
  };
  type: string;
  status: 'PENDING' | 'SENT' | 'FAILED' | 'RETRYING';
  retry_count: number;
  payload: string;
  error?: string | null;
  created_at: string;
}
