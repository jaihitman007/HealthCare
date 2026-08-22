import { Queue, QueueEvents } from 'bullmq';
import { redis } from '../config/redis';
import { config } from '../config/env';

export interface EmailJobData {
  notificationLogId?: string;
  type: 'BOOKING_CONFIRMATION' | 'REMINDER_24H' | 'REMINDER_1H' | 'CANCELLATION' | 'LEAVE_CONFLICT' | 'MEDICATION_REMINDER';
  to: string;
  subject: string;
  data: Record<string, any>;
  recipientUserId?: string;
}

export interface CalendarJobData {
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  appointmentId: string;
  patientUserId?: string;
  doctorUserId?: string;
  patientEmail?: string;
  doctorEmail?: string;
  summary?: string;
  description?: string;
  slotStart?: string;
  slotEnd?: string;
  patientEventId?: string;
  doctorEventId?: string;
}

export interface ReminderJobData {
  reminderId: string;
  appointmentId: string;
  patientUserId: string;
  patientEmail: string;
  patientName: string;
  medication: string;
  frequency: string;
  scheduledTime: string;
}

// Queue options with exponential backoff and 5 max attempts
const defaultJobOptions = {
  attempts: 5,
  backoff: {
    type: 'exponential',
    delay: 3000, // 3s, 6s, 12s, 24s, 48s
  },
  removeOnComplete: {
    count: 500,
    age: 24 * 3600, // 24 hours
  },
  removeOnFail: {
    count: 1000,
    age: 7 * 24 * 3600, // 7 days
  },
};

export class QueueManager {
  private static emailQueue: Queue;
  private static calendarQueue: Queue;
  private static reminderQueue: Queue;

  static init() {
    const connection = {
      host: redis.options.host || '127.0.0.1',
      port: redis.options.port || 6379,
      password: redis.options.password,
    };

    this.emailQueue = new Queue('healthcare-emails', {
      connection,
      defaultJobOptions,
    });

    this.calendarQueue = new Queue('healthcare-calendar', {
      connection,
      defaultJobOptions,
    });

    this.reminderQueue = new Queue('healthcare-reminders', {
      connection,
      defaultJobOptions,
    });

    console.log('[QueueManager] BullMQ queues initialized: healthcare-emails, healthcare-calendar, healthcare-reminders');
  }

  static async enqueueEmailJob(data: EmailJobData, delayMs?: number) {
    if (!this.emailQueue) this.init();
    return this.emailQueue.add('send-email', data, {
      delay: delayMs || 0,
    });
  }

  static async enqueueCalendarJob(data: CalendarJobData) {
    if (!this.calendarQueue) this.init();
    return this.calendarQueue.add('sync-calendar', data);
  }

  static async enqueueReminderJob(data: ReminderJobData, delayMs: number) {
    if (!this.reminderQueue) this.init();
    return this.reminderQueue.add('send-reminder', data, {
      delay: Math.max(0, delayMs),
    });
  }

  static async closeAll() {
    if (this.emailQueue) await this.emailQueue.close();
    if (this.calendarQueue) await this.calendarQueue.close();
    if (this.reminderQueue) await this.reminderQueue.close();
  }
}
