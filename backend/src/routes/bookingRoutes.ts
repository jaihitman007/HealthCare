import { Router } from 'express';
import {
  BookingController,
  holdSlotSchema,
  releaseHoldSchema,
  confirmBookingSchema,
} from '../controllers/bookingController';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roleGuard';
import { validateBody } from '../middleware/validate';

const router = Router();

// Public slot inspection
router.get('/slots/:doctorId', BookingController.getDoctorSlots);

// Protected patient booking workflow
router.post(
  '/hold',
  authenticate,
  requireRole('PATIENT'),
  validateBody(holdSlotSchema),
  BookingController.holdSlot
);

router.post(
  '/release-hold',
  authenticate,
  requireRole('PATIENT'),
  validateBody(releaseHoldSchema),
  BookingController.releaseHold
);

router.post(
  '/confirm',
  authenticate,
  requireRole('PATIENT'),
  validateBody(confirmBookingSchema),
  BookingController.confirmBooking
);

export default router;
