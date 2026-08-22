import { Worker, Job } from 'bullmq';
import { redis } from '../config/redis';
import { EmailJobData } from './queueManager';
import { EmailService } from '../services/emailService';
import prisma from '../config/prisma';

export class EmailWorker {
  private static worker: Worker | null = null;

  static start() {
    const connection = {
      host: redis.options.host || '127.0.0.1',
      port: redis.options.port || 6379,
      password: redis.options.password,
    };

    this.worker = new Worker<EmailJobData>(
      'healthcare-emails',
      async (job: Job<EmailJobData>) => {
        const { notificationLogId, type, to, subject, data, recipientUserId } = job.data;
        console.log(`[EmailWorker] Processing job ${job.id} (attempt ${job.attemptsMade + 1}) for ${to} (${type})`);

        let htmlContent = '';
        let finalSubject = subject;

        if (type === 'BOOKING_CONFIRMATION') {
          const tpl = EmailService.generateBookingConfirmationTemplate(data as any);
          htmlContent = tpl.html;
          finalSubject = tpl.subject;
        } else if (type === 'LEAVE_CONFLICT') {
          const tpl = EmailService.generateLeaveConflictTemplate(data as any);
          htmlContent = tpl.html;
          finalSubject = tpl.subject;
        } else if (type === 'MEDICATION_REMINDER') {
          const tpl = EmailService.generateMedicationReminderTemplate(data as any);
          htmlContent = tpl.html;
          finalSubject = tpl.subject;
        } else {
          htmlContent = `<p>${data.message || 'Notification from Healthcare Platform'}</p>`;
        }

        try {
          const result = await EmailService.sendMail({
            to,
            subject: finalSubject,
            html: htmlContent,
            notificationLogId,
          });

          // Update NotificationLog to SENT
          if (notificationLogId) {
            await prisma.notificationLog.update({
              where: { id: notificationLogId },
              data: {
                status: 'SENT',
                retry_count: job.attemptsMade,
                error: null,
              },
            });
          } else if (recipientUserId) {
            await prisma.notificationLog.create({
              data: {
                user_id: recipientUserId,
                type: 'EMAIL',
                status: 'SENT',
                retry_count: job.attemptsMade,
                payload: JSON.stringify({ to, subject: finalSubject, type }),
              },
            });
          }

          console.log(`[EmailWorker] Email successfully sent to ${to}, messageId: ${result.messageId}`);
          return result;
        } catch (err: any) {
          console.error(`[EmailWorker] Failed sending email to ${to} (attempt ${job.attemptsMade + 1}):`, err.message);

          // Update NotificationLog to RETRYING / FAILED
          if (notificationLogId) {
            const isLastAttempt = job.attemptsMade + 1 >= (job.opts.attempts || 5);
            await prisma.notificationLog.update({
              where: { id: notificationLogId },
              data: {
                status: isLastAttempt ? 'FAILED' : 'RETRYING',
                retry_count: job.attemptsMade + 1,
                error: err.message,
              },
            });
          }

          // Re-throw so BullMQ initiates backoff retry
          throw err;
        }
      },
      {
        connection,
        concurrency: 5,
      }
    );

    this.worker.on('failed', (job, err) => {
      console.error(`[EmailWorker] Job ${job?.id} failed with error:`, err.message);
    });

    console.log('[EmailWorker] Worker listening for email jobs.');
  }

  static async stop() {
    if (this.worker) {
      await this.worker.close();
    }
  }
}
