import { Request, Response, NextFunction } from 'express';
import { PatientService } from '../services/patientService';

export class PatientController {
  static async searchDoctors(req: Request, res: Response, next: NextFunction) {
    try {
      const { specialisation, search } = req.query as { specialisation?: string; search?: string };
      const doctors = await PatientService.searchDoctors({ specialisation, search });
      res.status(200).json({ success: true, data: { doctors } });
    } catch (err) {
      next(err);
    }
  }

  static async getDoctorDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const doctor = await PatientService.getDoctorDetails(req.params.id);
      res.status(200).json({ success: true, data: { doctor } });
    } catch (err) {
      next(err);
    }
  }

  static async getMyAppointments(req: Request, res: Response, next: NextFunction) {
    try {
      const appointments = await PatientService.getMyAppointments(req.user!.userId);
      res.status(200).json({ success: true, data: { appointments } });
    } catch (err) {
      next(err);
    }
  }

  static async getMyReminders(req: Request, res: Response, next: NextFunction) {
    try {
      const reminders = await PatientService.getMyReminders(req.user!.userId);
      res.status(200).json({ success: true, data: { reminders } });
    } catch (err) {
      next(err);
    }
  }

  static async cancelAppointment(req: Request, res: Response, next: NextFunction) {
    try {
      const appointment = await PatientService.cancelAppointment(req.params.id, req.user!.userId);
      res.status(200).json({ success: true, data: { appointment } });
    } catch (err) {
      next(err);
    }
  }
}
