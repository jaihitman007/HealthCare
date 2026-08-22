import prisma from '../config/prisma';
import { hashPassword } from '../utils/crypto';
import { appEvents, EVENT_NAMES } from '../events/eventEmitter';
import { QueueManager } from '../queues/queueManager';

export class AdminService {
  static async getAllDoctors() {
    return prisma.doctorProfile.findMany({
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            created_at: true,
          },
        },
        leaves: {
          orderBy: { date: 'asc' },
        },
        _count: {
          select: {
            appointments: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  static async getDoctorById(id: string) {
    const doctor = await prisma.doctorProfile.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            created_at: true,
          },
        },
        leaves: true,
        appointments: {
          include: {
            patient: true,
            symptom_form: true,
            visit_note: true,
          },
          orderBy: { slot_start: 'desc' },
          take: 20,
        },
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

  static async createDoctor(data: {
    email: string;
    password: string;
    name: string;
    phone?: string;
    specialisation: string;
    working_hours: any;
    slot_duration_minutes?: number;
    bio: string;
  }) {
    const existing = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
    });

    if (existing) {
      const err: any = new Error('A user with this email already exists');
      err.statusCode = 409;
      err.code = 'EMAIL_ALREADY_EXISTS';
      throw err;
    }

    const password_hash = await hashPassword(data.password);

    return prisma.user.create({
      data: {
        email: data.email.toLowerCase(),
        password_hash,
        name: data.name,
        phone: data.phone,
        role: 'DOCTOR',
        doctor_profile: {
          create: {
            specialisation: data.specialisation,
            working_hours: JSON.stringify(data.working_hours),
            slot_duration_minutes: data.slot_duration_minutes || 30,
            bio: data.bio,
          },
        },
      },
      include: {
        doctor_profile: true,
      },
    });
  }

  static async updateDoctorProfile(
    doctorProfileId: string,
    data: {
      name?: string;
      phone?: string;
      specialisation?: string;
      working_hours?: any;
      slot_duration_minutes?: number;
      bio?: string;
    }
  ) {
    const doctor = await prisma.doctorProfile.findUnique({
      where: { id: doctorProfileId },
    });

    if (!doctor) {
      const err: any = new Error('Doctor not found');
      err.statusCode = 404;
      err.code = 'DOCTOR_NOT_FOUND';
      throw err;
    }

    if (data.name || data.phone) {
      await prisma.user.update({
        where: { id: doctor.user_id },
        data: {
          ...(data.name && { name: data.name }),
          ...(data.phone !== undefined && { phone: data.phone }),
        },
      });
    }

    return prisma.doctorProfile.update({
      where: { id: doctorProfileId },
      data: {
        ...(data.specialisation && { specialisation: data.specialisation }),
        ...(data.working_hours && {
          working_hours: typeof data.working_hours === 'string' ? data.working_hours : JSON.stringify(data.working_hours),
        }),
        ...(data.slot_duration_minutes && { slot_duration_minutes: data.slot_duration_minutes }),
        ...(data.bio && { bio: data.bio }),
      },
      include: {
        user: true,
      },
    });
  }

  static async deleteDoctor(doctorProfileId: string) {
    const doctor = await prisma.doctorProfile.findUnique({
      where: { id: doctorProfileId },
    });
    if (!doctor) {
      const err: any = new Error('Doctor not found');
      err.statusCode = 404;
      err.code = 'DOCTOR_NOT_FOUND';
      throw err;
    }

    return prisma.user.delete({
      where: { id: doctor.user_id },
    });
  }

  static async addDoctorLeave(doctorProfileId: string, dateStr: string, reason: string) {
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

    // Phase 2: Emit event to cancel conflicting bookings & trigger notifications
    appEvents.emit(EVENT_NAMES.DOCTOR_LEAVE_CREATED, {
      doctorProfileId,
      leaveDate: dateStr,
      reason,
    });

    return leave;
  }

  static async getAllLeaves() {
    return prisma.doctorLeave.findMany({
      include: {
        doctor: {
          include: {
            user: {
              select: { name: true, email: true },
            },
          },
        },
      },
      orderBy: { date: 'desc' },
    });
  }

  static async getNotificationLogs(options?: { status?: string; type?: string; limit?: number }) {
    return prisma.notificationLog.findMany({
      where: {
        ...(options?.status && { status: options.status }),
        ...(options?.type && { type: options.type }),
      },
      include: {
        user: {
          select: { name: true, email: true, role: true },
        },
      },
      orderBy: { created_at: 'desc' },
      take: options?.limit || 50,
    });
  }

  static async retryNotification(logId: string) {
    const log = await prisma.notificationLog.findUnique({
      where: { id: logId },
    });

    if (!log) {
      const err: any = new Error('Notification log not found');
      err.statusCode = 404;
      err.code = 'LOG_NOT_FOUND';
      throw err;
    }

    let payload: any = {};
    try {
      payload = JSON.parse(log.payload);
    } catch {
      payload = {};
    }

    await prisma.notificationLog.update({
      where: { id: logId },
      data: {
        status: 'PENDING',
        error: null,
      },
    });

    if (log.type === 'EMAIL') {
      await QueueManager.enqueueEmailJob({
        notificationLogId: log.id,
        type: payload.event === 'LEAVE_CONFLICT_CANCELLATION' ? 'LEAVE_CONFLICT' : 'BOOKING_CONFIRMATION',
        to: payload.recipientEmail || payload.to,
        subject: `Retry: ${payload.subject || 'Healthcare Notification'}`,
        data: payload,
      });
    }

    return { success: true, message: 'Notification retry job enqueued' };
  }

  static async getSystemStats() {
    const [doctorsCount, patientsCount, totalAppointments, failedNotifications] = await Promise.all([
      prisma.doctorProfile.count(),
      prisma.user.count({ where: { role: 'PATIENT' } }),
      prisma.appointment.count(),
      prisma.notificationLog.count({ where: { status: 'FAILED' } }),
    ]);

    return {
      doctorsCount,
      patientsCount,
      totalAppointments,
      failedNotifications,
    };
  }
}
