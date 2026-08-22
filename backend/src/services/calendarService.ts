import { google } from 'googleapis';
import { config } from '../config/env';
import { decrypt, encrypt } from '../utils/crypto';
import prisma from '../config/prisma';
import { MockCalendarProvider } from '../utils/mockProviders';

export class CalendarService {
  private static getOAuth2Client() {
    return new google.auth.OAuth2(
      config.googleClientId,
      config.googleClientSecret,
      config.googleRedirectUri
    );
  }

  static getAuthUrl(state: string): string {
    if (config.useMockCalendar || !config.googleClientId) {
      return `${config.frontendUrl}/auth/google/mock-callback?state=${state}`;
    }

    const oauth2Client = this.getOAuth2Client();
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/userinfo.email'],
      state,
    });
  }

  static async handleAuthCallback(code: string, userId: string) {
    if (config.useMockCalendar || !config.googleClientId) {
      // Store mock token
      await prisma.userOAuthToken.upsert({
        where: { user_id: userId },
        update: {
          encrypted_refresh_token: encrypt(`mock_refresh_token_${Date.now()}`),
          encrypted_access_token: encrypt(`mock_access_token_${Date.now()}`),
          expiry_date: BigInt(Date.now() + 3600 * 1000),
        },
        create: {
          user_id: userId,
          provider: 'google',
          encrypted_refresh_token: encrypt(`mock_refresh_token_${Date.now()}`),
          encrypted_access_token: encrypt(`mock_access_token_${Date.now()}`),
          expiry_date: BigInt(Date.now() + 3600 * 1000),
        },
      });
      return { success: true, mock: true };
    }

    const oauth2Client = this.getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.refresh_token && !tokens.access_token) {
      throw new Error('No tokens returned from Google OAuth');
    }

    await prisma.userOAuthToken.upsert({
      where: { user_id: userId },
      update: {
        ...(tokens.refresh_token && { encrypted_refresh_token: encrypt(tokens.refresh_token) }),
        ...(tokens.access_token && { encrypted_access_token: encrypt(tokens.access_token) }),
        ...(tokens.expiry_date && { expiry_date: BigInt(tokens.expiry_date) }),
      },
      create: {
        user_id: userId,
        provider: 'google',
        encrypted_refresh_token: tokens.refresh_token ? encrypt(tokens.refresh_token) : null,
        encrypted_access_token: tokens.access_token ? encrypt(tokens.access_token) : null,
        expiry_date: tokens.expiry_date ? BigInt(tokens.expiry_date) : null,
      },
    });

    return { success: true };
  }

  static async getAuthenticatedCalendar(userId: string) {
    if (config.useMockCalendar || !config.googleClientId) {
      return null;
    }

    const tokenRecord = await prisma.userOAuthToken.findUnique({
      where: { user_id: userId },
    });

    if (!tokenRecord || !tokenRecord.encrypted_refresh_token) {
      return null;
    }

    const refreshToken = decrypt(tokenRecord.encrypted_refresh_token);
    const oauth2Client = this.getOAuth2Client();
    oauth2Client.setCredentials({
      refresh_token: refreshToken,
    });

    return google.calendar({ version: 'v3', auth: oauth2Client });
  }

  static async createAppointmentEvent(
    userId: string,
    options: {
      summary: string;
      description: string;
      startIso: string;
      endIso: string;
      attendeeEmail?: string;
    }
  ): Promise<string | null> {
    if (config.useMockCalendar || !config.googleClientId) {
      const mockResult = await MockCalendarProvider.createEvent(
        options.summary,
        options.startIso,
        options.endIso,
        options.attendeeEmail || 'user@healthcare.local'
      );
      return mockResult.id;
    }

    const calendar = await this.getAuthenticatedCalendar(userId);
    if (!calendar) return null;

    const event = await calendar.events.insert({
      calendarId: 'primary',
      requestBody: {
        summary: options.summary,
        description: options.description,
        start: { dateTime: options.startIso },
        end: { dateTime: options.endIso },
        attendees: options.attendeeEmail ? [{ email: options.attendeeEmail }] : [],
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'email', minutes: 24 * 60 },
            { method: 'popup', minutes: 60 },
          ],
        },
      },
    });

    return event.data.id || null;
  }

  static async updateAppointmentEvent(
    userId: string,
    eventId: string,
    options: {
      summary: string;
      startIso: string;
      endIso: string;
    }
  ): Promise<boolean> {
    if (config.useMockCalendar || !config.googleClientId) {
      await MockCalendarProvider.updateEvent(eventId, options.summary, options.startIso, options.endIso);
      return true;
    }

    const calendar = await this.getAuthenticatedCalendar(userId);
    if (!calendar) return false;

    await calendar.events.patch({
      calendarId: 'primary',
      eventId,
      requestBody: {
        summary: options.summary,
        start: { dateTime: options.startIso },
        end: { dateTime: options.endIso },
      },
    });

    return true;
  }

  static async deleteAppointmentEvent(userId: string, eventId: string): Promise<boolean> {
    if (config.useMockCalendar || !config.googleClientId) {
      await MockCalendarProvider.deleteEvent(eventId);
      return true;
    }

    const calendar = await this.getAuthenticatedCalendar(userId);
    if (!calendar) return false;

    try {
      await calendar.events.delete({
        calendarId: 'primary',
        eventId,
      });
      return true;
    } catch (err: any) {
      console.warn(`[CalendarService] Could not delete event ${eventId}:`, err.message);
      return false;
    }
  }
}
