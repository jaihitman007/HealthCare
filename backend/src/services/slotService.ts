import prisma from '../config/prisma';
import redis from '../config/redis';
import { SlotInfo, WorkingHours, DaySchedule } from '../types';

const DAYS_MAP = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export class SlotService {
  /**
   * Generates discrete available and held slots for a given doctor on a specific date (YYYY-MM-DD)
   */
  static async getDoctorSlots(doctorProfileId: string, dateStr: string): Promise<SlotInfo[]> {
    const doctor = await prisma.doctorProfile.findUnique({
      where: { id: doctorProfileId },
      include: { user: true },
    });

    if (!doctor) {
      const err: any = new Error('Doctor not found');
      err.statusCode = 404;
      err.code = 'DOCTOR_NOT_FOUND';
      throw err;
    }

    const dateParts = dateStr.split('-').map(Number);
    if (dateParts.length !== 3 || isNaN(dateParts[0]) || isNaN(dateParts[1]) || isNaN(dateParts[2])) {
      const err: any = new Error('Invalid date format. Expected YYYY-MM-DD');
      err.statusCode = 400;
      err.code = 'INVALID_DATE';
      throw err;
    }

    const [year, month, day] = dateParts;
    const targetDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
    const dayName = DAYS_MAP[targetDate.getUTCDay()];

    // 1. Check if doctor is on leave on this date
    const startOfDay = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
    const endOfDay = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));

    const leave = await prisma.doctorLeave.findFirst({
      where: {
        doctor_id: doctorProfileId,
        date: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
    });

    if (leave) {
      // Doctor is on leave, no slots available
      return [];
    }

    // 2. Parse working hours
    let workingHours: WorkingHours = {};
    try {
      workingHours = typeof doctor.working_hours === 'string' ? JSON.parse(doctor.working_hours) : doctor.working_hours;
    } catch {
      workingHours = {};
    }

    const daySchedules: DaySchedule[] = workingHours[dayName] || [];
    if (daySchedules.length === 0) {
      return [];
    }

    const slotDuration = doctor.slot_duration_minutes || 30;

    // 3. Fetch existing appointments for this date
    const existingAppointments = await prisma.appointment.findMany({
      where: {
        doctor_id: doctorProfileId,
        slot_start: {
          gte: startOfDay,
          lte: endOfDay,
        },
        status: {
          in: ['BOOKED', 'HELD'],
        },
      },
    });

    const now = new Date();
    const activeBookedSlotTimes = new Set<string>();
    const activeHeldSlotTimes = new Set<string>();

    for (const appt of existingAppointments) {
      if (appt.status === 'BOOKED') {
        activeBookedSlotTimes.add(appt.slot_start.toISOString());
      } else if (appt.status === 'HELD') {
        if (appt.hold_expires_at && appt.hold_expires_at.getTime() > now.getTime()) {
          activeHeldSlotTimes.add(appt.slot_start.toISOString());
        }
      }
    }

    const slots: SlotInfo[] = [];

    // 4. Generate slots from intervals
    for (const interval of daySchedules) {
      const [startHour, startMin] = interval.start.split(':').map(Number);
      const [endHour, endMin] = interval.end.split(':').map(Number);

      const intervalStart = new Date(Date.UTC(year, month - 1, day, startHour, startMin, 0, 0));
      const intervalEnd = new Date(Date.UTC(year, month - 1, day, endHour, endMin, 0, 0));

      let currentSlot = new Date(intervalStart);

      while (currentSlot.getTime() + slotDuration * 60 * 1000 <= intervalEnd.getTime()) {
        const slotStart = new Date(currentSlot);
        const slotEnd = new Date(currentSlot.getTime() + slotDuration * 60 * 1000);
        const slotStartIso = slotStart.toISOString();
        const slotEndIso = slotEnd.toISOString();

        // Check Redis hold key
        const redisKey = `slot:hold:${doctorProfileId}:${slotStartIso}`;
        let isRedisHeld = false;
        try {
          const heldBy = await redis.get(redisKey);
          if (heldBy) {
            isRedisHeld = true;
          }
        } catch {
          // Redis offline fallback
        }

        const isDbBooked = activeBookedSlotTimes.has(slotStartIso);
        const isDbHeld = activeHeldSlotTimes.has(slotStartIso);
        const isPast = slotStart.getTime() <= now.getTime();

        const isHeld = isRedisHeld || isDbHeld;
        const isAvailable = !isPast && !isDbBooked && !isHeld;

        slots.push({
          slot_start: slotStartIso,
          slot_end: slotEndIso,
          available: isAvailable,
          held: isHeld && !isDbBooked,
        });

        currentSlot = new Date(currentSlot.getTime() + slotDuration * 60 * 1000);
      }
    }

    return slots;
  }
}
