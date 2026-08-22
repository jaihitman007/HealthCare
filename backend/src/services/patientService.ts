import prisma from '../config/prisma';
import { QueueManager } from '../queues/queueManager';

export class PatientService {
  static async searchDoctors(options?: { specialisation?: string; search?: string }) {
    const whereClause: any = {};

    if (options?.specialisation && options.specialisation !== 'All') {
      whereClause.specialisation = {
        contains: options.specialisation,
        mode: 'insensitive',
      };
    }

    if (options?.search) {
      whereClause.OR = [
        { specialisation: { contains: options.search, mode: 'insensitive' } },
        { bio: { contains: options.search, mode: 'insensitive' } },
        { user: { name: { contains: options.search, mode: 'insensitive' } } },
      ];
    }

    return prisma.doctorProfile.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        leaves: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  static async getDoctorDetails(doctorProfileId: string) {
    const doctor = await prisma.doctorProfile.findUnique({
      where: { id: doctorProfileId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        leaves: true,
      },
    });

    if (!doctor) {
      const err: any = new Error('Doctor not found');
      err.statusCode = 404;
      err.code = 'DOCTOR_NOT_FOUND';
      throw err;
    }

    return doctor;
  }

  static async getMyAppointments(patientUserId: string) {
    return prisma.appointment.findMany({
      where: { patient_id: patientUserId },
      include: {
        doctor: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
              },
            },
          },
        },
        symptom_form: true,
        visit_note: true,
        medication_reminders: true,
        calendar_event: true,
      },
      orderBy: { slot_start: 'desc' },
    });
  }

  static async getMyReminders(patientUserId: string) {
    return prisma.medicationReminder.findMany({
      where: {
        appointment: {
          patient_id: patientUserId,
        },
      },
      include: {
        appointment: {
          include: {
            doctor: {
              include: {
                user: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: { next_send_at: 'asc' },
    });
  }

  static async cancelAppointment(appointmentId: string, patientUserId: string) {
    const appointment = await prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        patient_id: patientUserId,
      },
      include: {
        doctor: { include: { user: true } },
        patient: true,
        calendar_event: true,
      },
    });

    if (!appointment) {
      const err: any = new Error('Appointment not found');
      err.statusCode = 404;
      err.code = 'APPOINTMENT_NOT_FOUND';
      throw err;
    }

    if (appointment.status === 'CANCELLED') {
      const err: any = new Error('Appointment is already cancelled');
      err.statusCode = 400;
      err.code = 'ALREADY_CANCELLED';
      throw err;
    }

    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: 'CANCELLED' },
    });

    // Delete Google Calendar events
    if (appointment.calendar_event) {
      await QueueManager.enqueueCalendarJob({
        action: 'DELETE',
        appointmentId: appointment.id,
        patientEventId: appointment.calendar_event.patient_event_id || undefined,
        doctorEventId: appointment.calendar_event.doctor_event_id || undefined,
      });
    }

    return updated;
  }
}
