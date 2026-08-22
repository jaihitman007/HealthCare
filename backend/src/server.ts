import app from './app';
import { config } from './config/env';
import { QueueManager } from './queues/queueManager';
import { EmailWorker } from './queues/emailWorker';
import { CalendarWorker } from './queues/calendarWorker';
import { ReminderWorker } from './queues/reminderWorker';
import { registerLeaveConflictListener } from './events/leaveConflictHandler';
import prisma from './config/prisma';

async function bootstrap() {
  try {
    console.log(`[Server] Starting Healthcare Platform API in ${config.nodeEnv} mode...`);

    // 1. Register event listeners
    registerLeaveConflictListener();
    console.log('[Server] Leave conflict event listener registered.');

    // 2. Initialize BullMQ queues and start background workers
    try {
      QueueManager.init();
      EmailWorker.start();
      CalendarWorker.start();
      ReminderWorker.start();
      console.log('[Server] Background workers started.');
    } catch (err: any) {
      console.warn('[Server] Could not initialize BullMQ workers (Redis might be starting):', err.message);
    }

    // 3. Connect to Database
    await prisma.$connect();
    console.log('[Server] Connected to Database.');

    // 4. Start HTTP Server
    const server = app.listen(config.port, () => {
      console.log(`\n======================================================`);
      console.log(`🚀 Healthcare Backend running on port ${config.port}`);
      console.log(`🩺 Health check: http://localhost:${config.port}/api/health`);
      console.log(`======================================================\n`);
    });

    // Graceful shutdown handling
    const shutdown = async (signal: string) => {
      console.log(`\n[Server] Received ${signal}. Gracefully shutting down...`);
      server.close(async () => {
        try {
          await EmailWorker.stop();
          await CalendarWorker.stop();
          await ReminderWorker.stop();
          await QueueManager.closeAll();
          await prisma.$disconnect();
          console.log('[Server] Cleaned up all resources. Exiting.');
          process.exit(0);
        } catch (err) {
          console.error('[Server] Error during shutdown:', err);
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err: any) {
    console.error('[Server] Fatal startup error:', err);
    process.exit(1);
  }
}

bootstrap();
