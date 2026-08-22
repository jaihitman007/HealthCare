import prisma from '../config/prisma';
import { appEvents, EVENT_NAMES } from './eventEmitter';
import { QueueManager } from '../queues/queueManager';

export interface DoctorLeaveCreatedPayload {
  doctorProfileId: string;
  leaveDate: string; // "YYYY-MM-DD" or ISO string
  reason: string;
}

export function registerLeaveConflictListener() {
  appEvents.on(EVENT_NAMES.DOCTOR_LEAVE_CREATED, async (payload: DoctorLeaveCreatedPayload) => {
    console.log(`[LeaveConflictHandler] Processing leave event for doctor ${payload.doctorProfileId} on ${payload.leaveDate}`);
    try {
      const targetDate = new Date(payload.leaveDate);
      const startOfDay = new Date(targetDate);
      startOfDay.setUTCHours(0, 0, 0, 0);

      const endOfDay = new Date(targetDate);
      endOfDay.setUTCHours(23, 59, 59, 999);

      // Find all conflicting HELD or BOOKED appointments
      const conflictingAppointments = await prisma.appointment.findMany({
        where: {
          doctor_id: payload.doctorProfileId,
          slot_start: {
            gte: startOfDay,
            lte: endOfDay,
          },
          status: {
            in: ['HELD', 'BOOKED'],
          },
        },
        include: {
          patient: true,
          doctor: {
            include: {
              user: true,
            },
          },
          calendar_event: true,
        },
      });

      console.log(`[LeaveConflictHandler] Found ${conflictingAppointments.length} conflicting appointment(s) to cancel.`);

      for (const appt of conflictingAppointments) {
        // Cancel the appointment in database
        await prisma.appointment.update({
          where: { id: appt.id },
          data: {
            status: 'CANCELLED',
          },
        });

        // Log notification attempt
        const emailPayload = {
          recipientEmail: appt.patient.email,
          recipientName: appt.patient.name,
          doctorName: appt.doctor.user.name,
          specialisation: appt.doctor.specialisation,
          slotStart: appt.slot_start.toISOString(),
          reason: payload.reason,
          appointmentId: appt.id,
        };

        const logEntry = await prisma.notificationLog.create({
          data: {
            user_id: appt.patient_id,
            type: 'EMAIL',
            status: 'PENDING',
            payload: JSON.stringify({
              event: 'LEAVE_CONFLICT_CANCELLATION',
              ...emailPayload,
            }),
          },
        });

        // Enqueue email notification job
        await QueueManager.enqueueEmailJob({
          notificationLogId: logEntry.id,
          type: 'LEAVE_CONFLICT',
          to: appt.patient.email,
          subject: `Important: Your Appointment with Dr. ${appt.doctor.user.name} Has Been Rescheduled / Cancelled`,
          data: emailPayload,
        });

        // If calendar event existed, enqueue calendar deletion
        if (appt.calendar_event) {
          await QueueManager.enqueueCalendarJob({
            action: 'DELETE',
            appointmentId: appt.id,
            patientEventId: appt.calendar_event.patient_event_id || undefined,
            doctorEventId: appt.calendar_event.doctor_event_id || undefined,
          });
        }
      }
    } catch (err: any) {
      console.error('[LeaveConflictHandler] Error resolving leave conflicts:', err.message);
    }
  });
}
