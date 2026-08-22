import { Router } from 'express';
import {
  AdminController,
  createDoctorSchema,
  updateDoctorSchema,
  addLeaveSchema,
} from '../controllers/adminController';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roleGuard';
import { validateBody } from '../middleware/validate';

const router = Router();

// Protect all admin routes
router.use(authenticate, requireRole('ADMIN'));

router.get('/doctors', AdminController.getAllDoctors);
router.get('/doctors/:id', AdminController.getDoctorById);
router.post('/doctors', validateBody(createDoctorSchema), AdminController.createDoctor);
router.put('/doctors/:id', validateBody(updateDoctorSchema), AdminController.updateDoctor);
router.delete('/doctors/:id', AdminController.deleteDoctor);

router.post('/doctors/:id/leaves', validateBody(addLeaveSchema), AdminController.addDoctorLeave);
router.get('/leaves', AdminController.getAllLeaves);

router.get('/notifications', AdminController.getNotificationLogs);
router.post('/notifications/:id/retry', AdminController.retryNotification);

router.get('/stats', AdminController.getSystemStats);

export default router;
