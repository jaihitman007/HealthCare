export type Role = 'PATIENT' | 'DOCTOR' | 'ADMIN';

export type AppointmentStatus = 'HELD' | 'BOOKED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED';

export interface JwtPayload {
  userId: string;
  email: string;
  role: Role;
  name: string;
}

export interface DaySchedule {
  start: string; // "09:00"
  end: string;   // "17:00"
}

export interface WorkingHours {
  monday?: DaySchedule[];
  tuesday?: DaySchedule[];
  wednesday?: DaySchedule[];
  thursday?: DaySchedule[];
  friday?: DaySchedule[];
  saturday?: DaySchedule[];
  sunday?: DaySchedule[];
  [key: string]: DaySchedule[] | undefined;
}

export interface PreVisitSummary {
  urgency_level: 'Low' | 'Medium' | 'High';
  chief_complaint: string;
  suggested_questions: string[];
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

export interface SlotInfo {
  slot_start: string; // ISO string
  slot_end: string;   // ISO string
  available: boolean;
  held: boolean;
}
