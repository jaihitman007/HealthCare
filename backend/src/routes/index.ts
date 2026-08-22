import { Router } from 'express';
import authRoutes from './authRoutes';
import adminRoutes from './adminRoutes';
import doctorRoutes from './doctorRoutes';
import patientRoutes from './patientRoutes';
import bookingRoutes from './bookingRoutes';

const router = Router();

router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'Healthcare Platform API',
  });
});

router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/doctor', doctorRoutes);
router.use('/patient', patientRoutes);
router.use('/bookings', bookingRoutes);

export default router;
