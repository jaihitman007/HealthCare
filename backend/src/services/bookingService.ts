import { Prisma } from '@prisma/client';
import prisma from '../config/prisma';
import redis from '../config/redis';
import { config } from '../config/env';
import { QueueManager } from '../queues/queueManager';
import { LlmService } from './llmService';

export class BookingService {
  /**
   * Holds a slot for 5-10 minutes while patient fills symptoms & reviews checkout.
   */
  static async holdSlot(data: {
    doctorProfileId: string;
    patientUserId: string;
    slotStart: string;
    slotEnd: string;
  }) {
    const slotStartDate = new Date(data.slotStart);
    const slotEndDate = new Date(data.slotEnd);
    const now = new Date();

    if (slotStartDate.getTime() <= now.getTime()) {
      const err: any = new Error('Cannot hold a slot in the past');
      err.statusCode = 400;
      err.code = 'INVALID_SLOT_TIME';
      throw err;
    }

    const redisKey = `slot:hold:${data.doctorProfileId}:${slotStartDate.toISOString()}`;
    const holdTtlSeconds = config.slotHoldTtlSeconds || 600; // 10 minutes

    // 1. Check existing BOOKED appointments in DB
    const existingBooked = await prisma.appointment.findFirst({
      where: {
        doctor_id: data.doctorProfileId,
        slot_start: slotStartDate,
        status: 'BOOKED',
      },
    });

    if (existingBooked) {
      const err: any = new Error('This slot has already been booked by another patient');
      err.statusCode = 409;
      err.code = 'SLOT_ALREADY_BOOKED';
      throw err;
    }

    // 2. Atomic Redis lock with NX (Only set if not already exists)
    let acquiredLock = false;
    try {
      const result = await redis.set(redisKey, data.patientUserId, 'EX', holdTtlSeconds, 'NX');
      acquiredLock = result === 'OK';
    } catch {
      acquiredLock = true;
    }

    if (!acquiredLock) {
      const currentHolder = await redis.get(redisKey).catch(() => null);
      if (currentHolder && currentHolder !== data.patientUserId) {
        const err: any = new Error('This slot is currently held by another patient. Please choose a different slot.');
        err.statusCode = 409;
        err.code = 'SLOT_HELD_BY_ANOTHER';
        throw err;
      }
    }

    const holdExpiresAt = new Date(now.getTime() + holdTtlSeconds * 1000);

    // 3. Clean up expired holds for this slot
    await prisma.appointment.deleteMany({
      where: {
        doctor_id: data.doctorProfileId,
        slot_start: slotStartDate,
        status: 'HELD',
        hold_expires_at: { lt: now },
      },
    });

    // Upsert held record
    let heldAppt = await prisma.appointment.findFirst({
      where: {
        doctor_id: data.doctorProfileId,
        slot_start: slotStartDate,
        status: 'HELD',
        patient_id: data.patientUserId,
      },
    });

    if (!heldAppt) {
      try {
        heldAppt = await prisma.appointment.create({
          data: {
            doctor_id: data.doctorProfileId,
            patient_id: data.patientUserId,
            slot_start: slotStartDate,
            slot_end: slotEndDate,
            status: 'HELD',
            hold_expires_at: holdExpiresAt,
          },
        });
      } catch (e: any) {
        if (e.code === 'P2002') {
          const err: any = new Error('This slot is currently held or already booked');
          err.statusCode = 409;
          err.code = 'SLOT_ALREADY_BOOKED';
          throw err;
        }
        throw e;
      }
    } else {
      heldAppt = await prisma.appointment.update({
        where: { id: heldAppt.id },
        data: {
          hold_expires_at: holdExpiresAt,
        },
      });
    }

    return {
      appointmentId: heldAppt.id,
      doctorProfileId: data.doctorProfileId,
      slotStart: data.slotStart,
      slotEnd: data.slotEnd,
      holdExpiresAt: holdExpiresAt.toISOString(),
      expiresInSeconds: holdTtlSeconds,
    };
  }

  /**
   * Releases a temporary hold if patient cancels checkout.
   */
  static async releaseHold(data: {
    doctorProfileId: string;
    patientUserId: string;
    slotStart: string;
  }) {
    const slotStartDate = new Date(data.slotStart);
    const redisKey = `slot:hold:${data.doctorProfileId}:${slotStartDate.toISOString()}`;

    try {
      const holder = await redis.get(redisKey);
      if (holder === data.patientUserId) {
        await redis.del(redisKey);
      }
    } catch {
      // Ignore Redis error
    }

    await prisma.appointment.deleteMany({
      where: {
        doctor_id: data.doctorProfileId,
        patient_id: data.patientUserId,
        slot_start: slotStartDate,
        status: 'HELD',
      },
    });

    return { success: true };
  }

  /**
   * Confirms final booking inside an isolated SERIALIZABLE transaction with DB unique constraint protection.
   */
  static async confirmBooking(data: {
    appointmentId?: string;
    doctorProfileId: string;
    patientUserId: string;
    slotStart: string;
    slotEnd: string;
    symptomsText: string;
  }) {
    const slotStartDate = new Date(data.slotStart);
    const slotEndDate = new Date(data.slotEnd);
    const redisKey = `slot:hold:${data.doctorProfileId}:${slotStartDate.toISOString()}`;

    let finalAppointment;
    try {
      finalAppointment = await prisma.$transaction(
        async (tx) => {
          // 1. Verify no existing BOOKED appointment exists for this doctor & slot
          const existingBooked = await tx.appointment.findFirst({
            where: {
              doctor_id: data.doctorProfileId,
              slot_start: slotStartDate,
              status: 'BOOKED',
            },
          });

          if (existingBooked) {
            const err: any = new Error('Double-booking conflict: This slot is already booked');
            err.statusCode = 409;
            err.code = 'SLOT_ALREADY_BOOKED';
            throw err;
          }

          // 2. Check if doctor is on leave
          const startOfDay = new Date(slotStartDate);
          startOfDay.setUTCHours(0, 0, 0, 0);
          const endOfDay = new Date(slotStartDate);
          endOfDay.setUTCHours(23, 59, 59, 999);

          const leave = await tx.doctorLeave.findFirst({
            where: {
              doctor_id: data.doctorProfileId,
              date: {
                gte: startOfDay,
                lte: endOfDay,
              },
            },
          });

          if (leave) {
            const err: any = new Error('Doctor is on leave on the selected date');
            err.statusCode = 409;
            err.code = 'DOCTOR_ON_LEAVE';
            throw err;
          }

          // 3. Find existing HELD record (by ID or by doctor + patient + slot_start)
          let held = null;
          if (data.appointmentId) {
            held = await tx.appointment.findUnique({
              where: { id: data.appointmentId },
            });
          }
          if (!held) {
            held = await tx.appointment.findFirst({
              where: {
                doctor_id: data.doctorProfileId,
                patient_id: data.patientUserId,
                slot_start: slotStartDate,
                status: 'HELD',
              },
            });
          }

          let appointmentRecord;
          if (held && held.patient_id === data.patientUserId && held.doctor_id === data.doctorProfileId) {
            // Upgrade existing HELD record to BOOKED
            appointmentRecord = await tx.appointment.update({
              where: { id: held.id },
              data: {
                status: 'BOOKED',
                hold_expires_at: null,
              },
            });
          } else {
            appointmentRecord = await tx.appointment.create({
              data: {
                doctor_id: data.doctorProfileId,
                patient_id: data.patientUserId,
                slot_start: slotStartDate,
                slot_end: slotEndDate,
                status: 'BOOKED',
                hold_expires_at: null,
              },
            });
          }

          return appointmentRecord;
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          timeout: 10000,
        }
      );
    } catch (err: any) {
      if (err.code === 'P2002' || err.code === 'P2034' || err.code === 'SLOT_ALREADY_BOOKED') {
        const conflictErr: any = new Error('Conflict: This slot is already booked or contested');
        conflictErr.statusCode = 409;
        conflictErr.code = 'SLOT_ALREADY_BOOKED';
        throw conflictErr;
      }
      throw err;
    }

    // 4. Release Redis hold key
    try {
      await redis.del(redisKey);
    } catch {
      // Non-fatal
    }

    // 5. Phase 4: Pre-Visit Symptom intake & LLM analysis
    const { summary: preVisitSummary, aiStatus } = await LlmService.analyzeSymptoms(data.symptomsText);

    const symptomForm = await prisma.symptomForm.create({
      data: {
        appointment_id: finalAppointment.id,
        symptoms_text: data.symptomsText,
        pre_visit_summary: preVisitSummary ? JSON.stringify(preVisitSummary) : null,
        urgency_level: preVisitSummary?.urgency_level || 'Medium',
        ai_status: aiStatus,
      },
    });

    // 6. Fetch full details for notification dispatch
    const appointmentDetails = await prisma.appointment.findUnique({
      where: { id: finalAppointment.id },
      include: {
        patient: true,
        doctor: {
          include: {
            user: true,
          },
        },
      },
    });

    if (appointmentDetails) {
      const emailPayload = {
        patientName: appointmentDetails.patient.name,
        doctorName: appointmentDetails.doctor.user.name,
        specialisation: appointmentDetails.doctor.specialisation,
        slotStart: appointmentDetails.slot_start.toISOString(),
        slotEnd: appointmentDetails.slot_end.toISOString(),
        appointmentId: appointmentDetails.id,
      };

      const logRecord = await prisma.notificationLog.create({
        data: {
          user_id: appointmentDetails.patient_id,
          type: 'EMAIL',
          status: 'PENDING',
          payload: JSON.stringify({ event: 'BOOKING_CONFIRMATION', ...emailPayload }),
        },
      });

      await QueueManager.enqueueEmailJob({
        notificationLogId: logRecord.id,
        type: 'BOOKING_CONFIRMATION',
        to: appointmentDetails.patient.email,
        subject: `Appointment Confirmed with Dr. ${appointmentDetails.doctor.user.name}`,
        data: emailPayload,
      });

      await QueueManager.enqueueCalendarJob({
        action: 'CREATE',
        appointmentId: appointmentDetails.id,
        patientUserId: appointmentDetails.patient_id,
        doctorUserId: appointmentDetails.doctor.user_id,
        patientEmail: appointmentDetails.patient.email,
        doctorEmail: appointmentDetails.doctor.user.email,
        summary: `Medical Consultation: Dr. ${appointmentDetails.doctor.user.name} & ${appointmentDetails.patient.name}`,
        description: `Healthcare Consultation for: ${data.symptomsText.slice(0, 100)}`,
        slotStart: appointmentDetails.slot_start.toISOString(),
        slotEnd: appointmentDetails.slot_end.toISOString(),
      });
    }

    return {
      appointment: appointmentDetails,
      symptomForm,
    };
  }
}
