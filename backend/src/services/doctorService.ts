import prisma from '../config/prisma';
import { LlmService } from './llmService';
import { parsePrescriptionSchedule } from '../utils/frequencyParser';
import { QueueManager } from '../queues/queueManager';
import { appEvents, EVENT_NAMES } from '../events/eventEmitter';
import { PrescriptionItem } from '../types';

export class DoctorService {
  static async getDoctorProfileByUserId(userId: string) {
    const profile = await prisma.doctorProfile.findUnique({
      where: { user_id: userId },
      include: { user: true, leaves: true },
    });
    if (!profile) {
      const err: any = new Error('Doctor profile not found');
      err.statusCode = 404;
      err.code = 'DOCTOR_PROFILE_NOT_FOUND';
      throw err;
    }
    return profile;
  }

  static async getDashboard(doctorProfileId: string) {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setUTCHours(0, 0, 0, 0);
    const endOfToday = new Date(now);
    endOfToday.setUTCHours(23, 59, 59, 999);

    const [todayAppointments, upcomingAppointments, pastAppointments, leaves] = await Promise.all([
      prisma.appointment.findMany({
        where: {
          doctor_id: doctorProfileId,
          slot_start: { gte: startOfToday, lte: endOfToday },
          status: { in: ['BOOKED', 'COMPLETED'] },
        },
        include: {
          patient: true,
          symptom_form: true,
          visit_note: true,
        },
        orderBy: { slot_start: 'asc' },
      }),
      prisma.appointment.findMany({
        where: {
          doctor_id: doctorProfileId,
          slot_start: { gt: endOfToday },
          status: 'BOOKED',
        },
        include: {
          patient: true,
          symptom_form: true,
          visit_note: true,
        },
        orderBy: { slot_start: 'asc' },
      }),
      prisma.appointment.findMany({
        where: {
          doctor_id: doctorProfileId,
          slot_start: { lt: startOfToday },
        },
        include: {
          patient: true,
          symptom_form: true,
          visit_note: true,
        },
        orderBy: { slot_start: 'desc' },
        take: 20,
      }),
      prisma.doctorLeave.findMany({
        where: { doctor_id: doctorProfileId },
        orderBy: { date: 'asc' },
      }),
    ]);

    return {
      todayAppointments,
      upcomingAppointments,
      pastAppointments,
      leaves,
    };
  }

  static async getAppointmentDetails(appointmentId: string, doctorProfileId: string) {
    const appointment = await prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        doctor_id: doctorProfileId,
      },
      include: {
        patient: true,
        symptom_form: true,
        visit_note: true,
        medication_reminders: true,
        calendar_event: true,
      },
    });

    if (!appointment) {
      const err: any = new Error('Appointment not found');
      err.statusCode = 404;
      err.code = 'APPOINTMENT_NOT_FOUND';
      throw err;
    }

    return appointment;
  }

  /**
   * Phase 5: Doctor submits clinical notes & structured prescription.
   * Generates patient-friendly AI summary and concrete medication reminders.
   */
  static async submitVisitNote(data: {
    appointmentId: string;
    doctorProfileId: string;
    clinicalNotes: string;
    prescription: PrescriptionItem[];
  }) {
    const appointment = await prisma.appointment.findFirst({
      where: {
        id: data.appointmentId,
        doctor_id: data.doctorProfileId,
      },
      include: {
        patient: true,
        doctor: { include: { user: true } },
      },
    });

    if (!appointment) {
      const err: any = new Error('Appointment not found');
      err.statusCode = 404;
      err.code = 'APPOINTMENT_NOT_FOUND';
      throw err;
    }

    // 1. Generate patient-friendly summary from LLM
    const { summary: postVisitSummary, aiStatus } = await LlmService.generatePostVisitSummary(data.clinicalNotes);

    // 2. Save or update VisitNote
    const visitNote = await prisma.visitNote.upsert({
      where: { appointment_id: data.appointmentId },
      update: {
        clinical_notes: data.clinicalNotes,
        prescription: JSON.stringify(data.prescription),
        post_visit_summary: postVisitSummary ? JSON.stringify(postVisitSummary) : null,
        ai_status: aiStatus,
      },
      create: {
        appointment_id: data.appointmentId,
        clinical_notes: data.clinicalNotes,
        prescription: JSON.stringify(data.prescription),
        post_visit_summary: postVisitSummary ? JSON.stringify(postVisitSummary) : null,
        ai_status: aiStatus,
      },
    });

    // 3. Mark appointment as COMPLETED
    await prisma.appointment.update({
      where: { id: data.appointmentId },
      data: { status: 'COMPLETED' },
    });

    // 4. Parse prescription items into concrete MedicationReminder rows
    const createdReminders = [];
    for (const item of data.prescription) {
      const schedule = parsePrescriptionSchedule(item.frequency, item.duration, new Date());
      for (const time of schedule.times) {
        const reminder = await prisma.medicationReminder.create({
          data: {
            appointment_id: data.appointmentId,
            medication: `${item.medication} (${item.dosage})`,
            frequency: item.frequency,
            next_send_at: time,
            status: 'PENDING',
          },
        });

        createdReminders.push(reminder);

        // Schedule reminder job in BullMQ
        const delayMs = time.getTime() - Date.now();
        await QueueManager.enqueueReminderJob(
          {
            reminderId: reminder.id,
            appointmentId: data.appointmentId,
            patientUserId: appointment.patient_id,
            patientEmail: appointment.patient.email,
            patientName: appointment.patient.name,
            medication: reminder.medication,
            frequency: reminder.frequency,
            scheduledTime: time.toISOString(),
          },
          delayMs
        );
      }
    }

    return {
      visitNote,
      remindersCount: createdReminders.length,
      postVisitSummary,
    };
  }

  static async markLeave(doctorProfileId: string, dateStr: string, reason: string) {
    const leaveDate = new Date(dateStr);
    leaveDate.setUTCHours(0, 0, 0, 0);

    const leave = await prisma.doctorLeave.upsert({
      where: {
        doctor_id_date: {
          doctor_id: doctorProfileId,
          date: leaveDate,
        },
      },
      update: { reason },
      create: {
        doctor_id: doctorProfileId,
        date: leaveDate,
        reason,
      },
    });

    // Emit event to asynchronously cancel conflicting appointments and notify patients
    appEvents.emit(EVENT_NAMES.DOCTOR_LEAVE_CREATED, {
      doctorProfileId,
      leaveDate: dateStr,
      reason,
    });

    return leave;
  }

  static async removeLeave(doctorProfileId: string, leaveId: string) {
    return prisma.doctorLeave.delete({
      where: { id: leaveId },
    });
  }
}
