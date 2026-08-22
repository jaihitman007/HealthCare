import { Router } from 'express';
import {
  DoctorController,
  submitVisitNoteSchema,
  doctorMarkLeaveSchema,
} from '../controllers/doctorController';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roleGuard';
import { validateBody } from '../middleware/validate';

const router = Router();

// Protect all doctor routes
router.use(authenticate, requireRole('DOCTOR'));

router.get('/profile', DoctorController.getMyProfile);
router.get('/dashboard', DoctorController.getDashboard);
router.get('/appointments/:id', DoctorController.getAppointmentDetails);
router.post('/appointments/:id/visit-note', validateBody(submitVisitNoteSchema), DoctorController.submitVisitNote);

router.post('/leave', validateBody(doctorMarkLeaveSchema), DoctorController.markLeave);
router.delete('/leave/:leaveId', DoctorController.removeLeave);

export default router;
