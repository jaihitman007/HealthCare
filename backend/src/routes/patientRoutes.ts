import { Router } from 'express';
import { PatientController } from '../controllers/patientController';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roleGuard';

const router = Router();

// Public doctor discovery routes
router.get('/doctors', PatientController.searchDoctors);
router.get('/doctors/:id', PatientController.getDoctorDetails);

// Protected patient-only routes
router.get('/my-appointments', authenticate, requireRole('PATIENT'), PatientController.getMyAppointments);
router.get('/my-reminders', authenticate, requireRole('PATIENT'), PatientController.getMyReminders);
router.post('/appointments/:id/cancel', authenticate, requireRole('PATIENT'), PatientController.cancelAppointment);

export default router;
