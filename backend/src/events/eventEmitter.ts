import { EventEmitter } from 'events';

class AppEventEmitter extends EventEmitter {}

export const appEvents = new AppEventEmitter();

export const EVENT_NAMES = {
  DOCTOR_LEAVE_CREATED: 'doctor.leave.created',
  APPOINTMENT_BOOKED: 'appointment.booked',
  APPOINTMENT_CANCELLED: 'appointment.cancelled',
  APPOINTMENT_RESCHEDULED: 'appointment.rescheduled',
  VISIT_NOTE_COMPLETED: 'visit.note.completed',
  MEDICATION_REMINDER_DUE: 'medication.reminder.due',
} as const;
