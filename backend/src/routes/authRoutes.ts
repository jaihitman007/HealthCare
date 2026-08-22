import { Router } from 'express';
import { AuthController, registerSchema, loginSchema, refreshSchema } from '../controllers/authController';
import { validateBody } from '../middleware/validate';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post('/register', validateBody(registerSchema), AuthController.register);
router.post('/login', validateBody(loginSchema), AuthController.login);
router.post('/refresh', validateBody(refreshSchema), AuthController.refresh);
router.get('/me', authenticate, AuthController.getMe);
router.get('/google/url', authenticate, AuthController.getGoogleAuthUrl);
router.get('/google/callback', AuthController.handleGoogleCallback);

export default router;
