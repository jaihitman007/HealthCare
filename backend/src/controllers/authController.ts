import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthService } from '../services/authService';
import { CalendarService } from '../services/calendarService';

export const registerSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().optional(),
  role: z.enum(['PATIENT', 'DOCTOR', 'ADMIN']).optional(),
  specialisation: z.string().optional(),
  working_hours: z.any().optional(),
  slot_duration_minutes: z.number().int().positive().optional(),
  bio: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export class AuthController {
  static async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.register(req.body);
      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.login(req.body);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.refresh(req.body.refreshToken);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await AuthService.getMe(req.user!.userId);
      res.status(200).json({
        success: true,
        data: { user },
      });
    } catch (err) {
      next(err);
    }
  }

  static async getGoogleAuthUrl(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.userId || 'anonymous';
      const url = CalendarService.getAuthUrl(userId);
      res.status(200).json({
        success: true,
        data: { url },
      });
    } catch (err) {
      next(err);
    }
  }

  static async handleGoogleCallback(req: Request, res: Response, next: NextFunction) {
    try {
      const { code, state } = req.query as { code: string; state: string };
      const userId = state || req.user?.userId;
      if (!userId) {
        res.status(400).json({ success: false, error: { message: 'Missing user state' } });
        return;
      }
      await CalendarService.handleAuthCallback(code, userId);
      res.status(200).json({
        success: true,
        message: 'Google Calendar successfully connected',
      });
    } catch (err) {
      next(err);
    }
  }
}
