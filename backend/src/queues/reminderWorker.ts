import { Worker, Job } from 'bullmq';
import { redis } from '../config/redis';
import { ReminderJobData } from './queueManager';
import { EmailService } from '../services/emailService';
import prisma from '../config/prisma';

export class ReminderWorker {
  private static worker: Worker | null = null;

  static start() {
    const connection = {
      host: redis.options.host || '127.0.0.1',
      port: redis.options.port || 6379,
      password: redis.options.password,
    };

    this.worker = new Worker<ReminderJobData>(
      'healthcare-reminders',
      async (job: Job<ReminderJobData>) => {
        const { reminderId, patientEmail, patientName, medication, frequency } = job.data;
        console.log(`[ReminderWorker] Dispatching medication reminder ${reminderId} to ${patientEmail}`);

        try {
          const tpl = EmailService.generateMedicationReminderTemplate({
            patientName,
            medication,
            frequency,
          });

          await EmailService.sendMail({
            to: patientEmail,
            subject: tpl.subject,
            html: tpl.html,
          });

          // Update MedicationReminder status to SENT
          await prisma.medicationReminder.update({
            where: { id: reminderId },
            data: {
              status: 'SENT',
            },
          });

          console.log(`[ReminderWorker] Medication reminder ${reminderId} successfully sent.`);
        } catch (err: any) {
          console.error(`[ReminderWorker] Failed sending reminder ${reminderId}:`, err.message);

          await prisma.medicationReminder.update({
            where: { id: reminderId },
            data: {
              status: job.attemptsMade + 1 >= 5 ? 'FAILED' : 'PENDING',
            },
          });

          throw err;
        }
      },
      { connection, concurrency: 5 }
    );

    console.log('[ReminderWorker] Worker listening for reminder jobs.');
  }

  static async stop() {
    if (this.worker) {
      await this.worker.close();
    }
  }
}
