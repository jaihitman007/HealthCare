import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { SlotService } from '../services/slotService';
import { BookingService } from '../services/bookingService';

export const holdSlotSchema = z.object({
  doctorProfileId: z.string().min(1, 'Doctor profile ID is required'),
  slotStart: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T/)),
  slotEnd: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T/)),
});

export const releaseHoldSchema = z.object({
  doctorProfileId: z.string().min(1, 'Doctor profile ID is required'),
  slotStart: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T/)),
});

export const confirmBookingSchema = z.object({
  appointmentId: z.string().optional(),
  doctorProfileId: z.string().min(1, 'Doctor profile ID is required'),
  slotStart: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T/)),
  slotEnd: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T/)),
  symptomsText: z.string().min(3, 'Symptoms description must be at least 3 characters'),
});

export class BookingController {
  static async getDoctorSlots(req: Request, res: Response, next: NextFunction) {
    try {
      const { doctorId } = req.params;
      const { date } = req.query as { date: string };
      if (!date) {
        res.status(400).json({ success: false, error: { message: 'Query param date (YYYY-MM-DD) is required' } });
        return;
      }
      const slots = await SlotService.getDoctorSlots(doctorId, date);
      res.status(200).json({ success: true, data: { slots } });
    } catch (err) {
      next(err);
    }
  }

  static async holdSlot(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await BookingService.holdSlot({
        doctorProfileId: req.body.doctorProfileId,
        patientUserId: req.user!.userId,
        slotStart: req.body.slotStart,
        slotEnd: req.body.slotEnd,
      });
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  static async releaseHold(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await BookingService.releaseHold({
        doctorProfileId: req.body.doctorProfileId,
        patientUserId: req.user!.userId,
        slotStart: req.body.slotStart,
      });
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  static async confirmBooking(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await BookingService.confirmBooking({
        appointmentId: req.body.appointmentId,
        doctorProfileId: req.body.doctorProfileId,
        patientUserId: req.user!.userId,
        slotStart: req.body.slotStart,
        slotEnd: req.body.slotEnd,
        symptomsText: req.body.symptomsText,
      });
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
}
