import prisma from '../config/prisma';
import { hashPassword, comparePassword, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/crypto';
import { Role } from '../types';

export class AuthService {
  static async register(data: {
    email: string;
    password: string;
    name: string;
    phone?: string;
    role?: Role;
    // If registering as a doctor:
    specialisation?: string;
    working_hours?: any;
    slot_duration_minutes?: number;
    bio?: string;
  }) {
    const existing = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
    });

    if (existing) {
      const error: any = new Error('A user with this email already exists');
      error.statusCode = 409;
      error.code = 'EMAIL_ALREADY_EXISTS';
      throw error;
    }

    const password_hash = await hashPassword(data.password);
    const role = data.role || 'PATIENT';

    const defaultWorkingHours = {
      monday: [{ start: '09:00', end: '17:00' }],
      tuesday: [{ start: '09:00', end: '17:00' }],
      wednesday: [{ start: '09:00', end: '17:00' }],
      thursday: [{ start: '09:00', end: '17:00' }],
      friday: [{ start: '09:00', end: '17:00' }],
    };

    const user = await prisma.user.create({
      data: {
        email: data.email.toLowerCase(),
        password_hash,
        name: data.name,
        phone: data.phone,
        role: role as any,
        ...(role === 'DOCTOR' && {
          doctor_profile: {
            create: {
              specialisation: data.specialisation || 'General Medicine',
              working_hours: JSON.stringify(data.working_hours || defaultWorkingHours),
              slot_duration_minutes: data.slot_duration_minutes || 30,
              bio: data.bio || 'Experienced medical specialist committed to patient health and wellness.',
            },
          },
        }),
      },
      include: {
        doctor_profile: true,
      },
    });

    const tokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role as Role,
      name: user.name,
    };

    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        phone: user.phone,
        doctor_profile: user.doctor_profile,
      },
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  }

  static async login(data: { email: string; password: string }) {
    const user = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
      include: {
        doctor_profile: true,
      },
    });

    if (!user) {
      const error: any = new Error('Invalid email or password');
      error.statusCode = 401;
      error.code = 'INVALID_CREDENTIALS';
      throw error;
    }

    const isMatch = await comparePassword(data.password, user.password_hash);
    if (!isMatch) {
      const error: any = new Error('Invalid email or password');
      error.statusCode = 401;
      error.code = 'INVALID_CREDENTIALS';
      throw error;
    }

    const tokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role as Role,
      name: user.name,
    };

    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        phone: user.phone,
        doctor_profile: user.doctor_profile,
      },
      tokens: {
        accessToken,
        refreshToken,
      },
    };
  }

  static async refresh(refreshToken: string) {
    try {
      const payload = verifyRefreshToken(refreshToken);
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        include: { doctor_profile: true },
      });

      if (!user) {
        const error: any = new Error('User not found');
        error.statusCode = 401;
        error.code = 'USER_NOT_FOUND';
        throw error;
      }

      const tokenPayload = {
        userId: user.id,
        email: user.email,
        role: user.role as Role,
        name: user.name,
      };

      const newAccessToken = signAccessToken(tokenPayload);
      const newRefreshToken = signRefreshToken(tokenPayload);

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    } catch (error: any) {
      const err: any = new Error('Invalid or expired refresh token');
      err.statusCode = 401;
      err.code = 'INVALID_REFRESH_TOKEN';
      throw err;
    }
  }

  static async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        doctor_profile: true,
      },
    });

    if (!user) {
      const error: any = new Error('User not found');
      error.statusCode = 404;
      error.code = 'USER_NOT_FOUND';
      throw error;
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      phone: user.phone,
      doctor_profile: user.doctor_profile,
    };
  }
}
