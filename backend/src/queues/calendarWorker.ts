import { Worker, Job } from 'bullmq';
import { redis } from '../config/redis';
import { CalendarJobData } from './queueManager';
import { CalendarService } from '../services/calendarService';
import prisma from '../config/prisma';

export class CalendarWorker {
  private static worker: Worker | null = null;

  static start() {
    const connection = {
      host: redis.options.host || '127.0.0.1',
      port: redis.options.port || 6379,
      password: redis.options.password,
    };

    this.worker = new Worker<CalendarJobData>(
      'healthcare-calendar',
      async (job: Job<CalendarJobData>) => {
        const {
          action,
          appointmentId,
          patientUserId,
          doctorUserId,
          patientEmail,
          doctorEmail,
          summary,
          description,
          slotStart,
          slotEnd,
          patientEventId,
          doctorEventId,
        } = job.data;

        console.log(`[CalendarWorker] Processing ${action} for appointment ${appointmentId}`);

        try {
          if (action === 'CREATE') {
            let pEvtId: string | null = null;
            let dEvtId: string | null = null;

            if (patientUserId && slotStart && slotEnd) {
              pEvtId = await CalendarService.createAppointmentEvent(patientUserId, {
                summary: summary || 'Medical Consultation',
                description: description || 'Healthcare Appointment',
                startIso: slotStart,
                endIso: slotEnd,
                attendeeEmail: doctorEmail,
              });
            }

            if (doctorUserId && slotStart && slotEnd) {
              dEvtId = await CalendarService.createAppointmentEvent(doctorUserId, {
                summary: summary || 'Patient Consultation',
                description: description || 'Healthcare Appointment',
                startIso: slotStart,
                endIso: slotEnd,
                attendeeEmail: patientEmail,
              });
            }

            if (pEvtId || dEvtId) {
              await prisma.calendarEvent.upsert({
                where: { appointment_id: appointmentId },
                update: {
                  patient_event_id: pEvtId || undefined,
                  doctor_event_id: dEvtId || undefined,
                },
                create: {
                  appointment_id: appointmentId,
                  patient_event_id: pEvtId,
                  doctor_event_id: dEvtId,
                },
              });
            }

            // Log successful calendar sync
            await prisma.notificationLog.create({
              data: {
                user_id: patientUserId || doctorUserId || null,
                type: 'CALENDAR',
                status: 'SENT',
                payload: JSON.stringify({ action: 'CREATE', appointmentId, pEvtId, dEvtId }),
              },
            });
          } else if (action === 'UPDATE') {
            if (patientUserId && patientEventId && slotStart && slotEnd) {
              await CalendarService.updateAppointmentEvent(patientUserId, patientEventId, {
                summary: summary || 'Medical Consultation',
                startIso: slotStart,
                endIso: slotEnd,
              });
            }
            if (doctorUserId && doctorEventId && slotStart && slotEnd) {
              await CalendarService.updateAppointmentEvent(doctorUserId, doctorEventId, {
                summary: summary || 'Patient Consultation',
                startIso: slotStart,
                endIso: slotEnd,
              });
            }
          } else if (action === 'DELETE') {
            if (patientUserId && patientEventId) {
              await CalendarService.deleteAppointmentEvent(patientUserId, patientEventId);
            }
            if (doctorUserId && doctorEventId) {
              await CalendarService.deleteAppointmentEvent(doctorUserId, doctorEventId);
            }
          }

          return { success: true };
        } catch (err: any) {
          console.error(`[CalendarWorker] Error processing calendar action ${action}:`, err.message);

          // Log failure
          await prisma.notificationLog.create({
            data: {
              user_id: patientUserId || doctorUserId || null,
              type: 'CALENDAR',
              status: job.attemptsMade + 1 >= 5 ? 'FAILED' : 'RETRYING',
              retry_count: job.attemptsMade + 1,
              payload: JSON.stringify({ action, appointmentId }),
              error: err.message,
            },
          });

          throw err;
        }
      },
      { connection, concurrency: 3 }
    );

    console.log('[CalendarWorker] Worker listening for calendar sync jobs.');
  }

  static async stop() {
    if (this.worker) {
      await this.worker.close();
    }
  }
}
