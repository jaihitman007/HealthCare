import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AdminService } from '../services/adminService';

export const createDoctorSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(2),
  phone: z.string().optional(),
  specialisation: z.string().min(2),
  working_hours: z.any(),
  slot_duration_minutes: z.number().int().positive().default(30),
  bio: z.string().min(5),
});

export const updateDoctorSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  specialisation: z.string().min(2).optional(),
  working_hours: z.any().optional(),
  slot_duration_minutes: z.number().int().positive().optional(),
  bio: z.string().min(5).optional(),
});

export const addLeaveSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD'),
  reason: z.string().min(2),
});

export class AdminController {
  static async getAllDoctors(req: Request, res: Response, next: NextFunction) {
    try {
      const doctors = await AdminService.getAllDoctors();
      res.status(200).json({ success: true, data: { doctors } });
    } catch (err) {
      next(err);
    }
  }

  static async getDoctorById(req: Request, res: Response, next: NextFunction) {
    try {
      const doctor = await AdminService.getDoctorById(req.params.id);
      res.status(200).json({ success: true, data: { doctor } });
    } catch (err) {
      next(err);
    }
  }

  static async createDoctor(req: Request, res: Response, next: NextFunction) {
    try {
      const doctor = await AdminService.createDoctor(req.body);
      res.status(201).json({ success: true, data: { doctor } });
    } catch (err) {
      next(err);
    }
  }

  static async updateDoctor(req: Request, res: Response, next: NextFunction) {
    try {
      const doctor = await AdminService.updateDoctorProfile(req.params.id, req.body);
      res.status(200).json({ success: true, data: { doctor } });
    } catch (err) {
      next(err);
    }
  }

  static async deleteDoctor(req: Request, res: Response, next: NextFunction) {
    try {
      await AdminService.deleteDoctor(req.params.id);
      res.status(200).json({ success: true, message: 'Doctor deleted successfully' });
    } catch (err) {
      next(err);
    }
  }

  static async addDoctorLeave(req: Request, res: Response, next: NextFunction) {
    try {
      const { date, reason } = req.body;
      const leave = await AdminService.addDoctorLeave(req.params.id, date, reason);
      res.status(201).json({ success: true, data: { leave } });
    } catch (err) {
      next(err);
    }
  }

  static async getAllLeaves(req: Request, res: Response, next: NextFunction) {
    try {
      const leaves = await AdminService.getAllLeaves();
      res.status(200).json({ success: true, data: { leaves } });
    } catch (err) {
      next(err);
    }
  }

  static async getNotificationLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, type, limit } = req.query as { status?: string; type?: string; limit?: string };
      const logs = await AdminService.getNotificationLogs({
        status,
        type,
        limit: limit ? parseInt(limit, 10) : undefined,
      });
      res.status(200).json({ success: true, data: { logs } });
    } catch (err) {
      next(err);
    }
  }

  static async retryNotification(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.retryNotification(req.params.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  static async getSystemStats(req: Request, res: Response, next: NextFunction) {
    try {
      const stats = await AdminService.getSystemStats();
      res.status(200).json({ success: true, data: { stats } });
    } catch (err) {
      next(err);
    }
  }
}
