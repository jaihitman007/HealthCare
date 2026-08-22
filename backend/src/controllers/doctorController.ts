import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { DoctorService } from '../services/doctorService';

export const prescriptionItemSchema = z.object({
  medication: z.string().min(1, 'Medication name is required'),
  dosage: z.string().min(1, 'Dosage is required'),
  frequency: z.string().min(1, 'Frequency is required'),
  duration: z.string().min(1, 'Duration is required'),
});

export const submitVisitNoteSchema = z.object({
  clinicalNotes: z.string().min(5, 'Clinical notes must be at least 5 characters'),
  prescription: z.array(prescriptionItemSchema).default([]),
});

export const doctorMarkLeaveSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD'),
  reason: z.string().min(2, 'Reason is required'),
});

export class DoctorController {
  static async getMyProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const profile = await DoctorService.getDoctorProfileByUserId(req.user!.userId);
      res.status(200).json({ success: true, data: { profile } });
    } catch (err) {
      next(err);
    }
  }

  static async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const profile = await DoctorService.getDoctorProfileByUserId(req.user!.userId);
      const dashboard = await DoctorService.getDashboard(profile.id);
      res.status(200).json({ success: true, data: dashboard });
    } catch (err) {
      next(err);
    }
  }

  static async getAppointmentDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const profile = await DoctorService.getDoctorProfileByUserId(req.user!.userId);
      const appointment = await DoctorService.getAppointmentDetails(req.params.id, profile.id);
      res.status(200).json({ success: true, data: { appointment } });
    } catch (err) {
      next(err);
    }
  }

  static async submitVisitNote(req: Request, res: Response, next: NextFunction) {
    try {
      const profile = await DoctorService.getDoctorProfileByUserId(req.user!.userId);
      const result = await DoctorService.submitVisitNote({
        appointmentId: req.params.id,
        doctorProfileId: profile.id,
        clinicalNotes: req.body.clinicalNotes,
        prescription: req.body.prescription || [],
      });
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }

  static async markLeave(req: Request, res: Response, next: NextFunction) {
    try {
      const profile = await DoctorService.getDoctorProfileByUserId(req.user!.userId);
      const leave = await DoctorService.markLeave(profile.id, req.body.date, req.body.reason);
      res.status(201).json({ success: true, data: { leave } });
    } catch (err) {
      next(err);
    }
  }

  static async removeLeave(req: Request, res: Response, next: NextFunction) {
    try {
      const profile = await DoctorService.getDoctorProfileByUserId(req.user!.userId);
      await DoctorService.removeLeave(profile.id, req.params.leaveId);
      res.status(200).json({ success: true, message: 'Leave removed successfully' });
    } catch (err) {
      next(err);
    }
  }
}
