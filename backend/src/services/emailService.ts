import nodemailer from 'nodemailer';
import { config } from '../config/env';
import { MockEmailProvider } from '../utils/mockProviders';
import prisma from '../config/prisma';

export interface EmailOptions {
  to: string;
  subject: string;
  text?: string;
  html: string;
  notificationLogId?: string;
}

export class EmailService {
  private static transporter: nodemailer.Transporter | null = null;

  static getTransporter(): nodemailer.Transporter | null {
    if (config.emailProvider === 'mock' || !config.smtpUser) {
      return null;
    }

    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpPort === 465,
        auth: {
          user: config.smtpUser,
          pass: config.smtpPass,
        },
      });
    }

    return this.transporter;
  }

  static async sendMail(options: EmailOptions): Promise<{ messageId: string }> {
    const transporter = this.getTransporter();

    if (!transporter) {
      // Use mock provider
      return MockEmailProvider.sendMail({
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
      });
    }

    const info = await transporter.sendMail({
      from: config.emailFrom,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    });

    return { messageId: info.messageId };
  }

  static generateBookingConfirmationTemplate(data: {
    patientName: string;
    doctorName: string;
    specialisation: string;
    slotStart: string;
    slotEnd: string;
    appointmentId: string;
  }): { subject: string; html: string } {
    const dateFormatted = new Date(data.slotStart).toLocaleString('en-US', {
      dateStyle: 'full',
      timeStyle: 'short',
    });

    return {
      subject: `Appointment Confirmed: Dr. ${data.doctorName} on ${dateFormatted}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
            .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
            .header { border-bottom: 2px solid #0284c7; padding-bottom: 16px; margin-bottom: 24px; }
            .badge { display: inline-block; background: #e0f2fe; color: #0369a1; padding: 4px 12px; border-radius: 9999px; font-size: 13px; font-weight: 600; }
            .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #f1f5f9; }
            .label { color: #64748b; font-weight: 500; }
            .value { font-weight: 600; color: #0f172a; text-align: right; }
            .footer { margin-top: 28px; text-align: center; color: #94a3b8; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <span class="badge">Confirmed Appointment</span>
              <h2 style="margin: 12px 0 0; color: #0f172a;">Healthcare Appointment Confirmation</h2>
            </div>
            <p>Dear <strong>${data.patientName}</strong>,</p>
            <p>Your medical appointment has been successfully scheduled. Here are the details:</p>
            <div style="background: #f8fafc; border-radius: 8px; padding: 16px; margin: 20px 0;">
              <div class="detail-row">
                <span class="label">Doctor</span>
                <span class="value">Dr. ${data.doctorName}</span>
              </div>
              <div class="detail-row">
                <span class="label">Specialisation</span>
                <span class="value">${data.specialisation}</span>
              </div>
              <div class="detail-row">
                <span class="label">Date & Time</span>
                <span class="value">${dateFormatted}</span>
              </div>
              <div class="detail-row" style="border-bottom: none;">
                <span class="label">Appointment ID</span>
                <span class="value" style="font-family: monospace; font-size: 12px;">${data.appointmentId}</span>
              </div>
            </div>
            <p style="font-size: 14px; color: #475569;">Please arrive 10 minutes prior to your scheduled consultation. If you need to cancel or reschedule, please do so via the patient portal.</p>
            <div class="footer">
              <p>Healthcare Appointment & Follow-up Platform © 2026</p>
            </div>
          </div>
        </body>
        </html>
      `,
    };
  }

  static generateLeaveConflictTemplate(data: {
    recipientName: string;
    doctorName: string;
    specialisation: string;
    slotStart: string;
    reason: string;
    appointmentId: string;
  }): { subject: string; html: string } {
    const dateFormatted = new Date(data.slotStart).toLocaleString('en-US', {
      dateStyle: 'full',
      timeStyle: 'short',
    });

    return {
      subject: `Notice: Doctor Schedule Conflict - Appointment with Dr. ${data.doctorName}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
            .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #fed7aa; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
            .badge { display: inline-block; background: #fee2e2; color: #b91c1c; padding: 4px 12px; border-radius: 9999px; font-size: 13px; font-weight: 600; }
          </style>
        </head>
        <body>
          <div class="card">
            <span class="badge">Appointment Cancelled</span>
            <h2 style="margin: 12px 0 16px; color: #0f172a;">Doctor Unavailability Notice</h2>
            <p>Dear <strong>${data.recipientName}</strong>,</p>
            <p>Dr. <strong>${data.doctorName}</strong> is unexpectedly on leave on <strong>${dateFormatted}</strong> (Reason: <em>${data.reason}</em>).</p>
            <p>Your appointment has been cancelled. Please visit the patient portal to choose another convenient slot with Dr. ${data.doctorName} or consult an available specialist in ${data.specialisation}.</p>
            <p style="margin-top: 24px; color: #64748b; font-size: 13px;">We apologize for any inconvenience caused to your healthcare schedule.</p>
          </div>
        </body>
        </html>
      `,
    };
  }

  static generateMedicationReminderTemplate(data: {
    patientName: string;
    medication: string;
    frequency: string;
  }): { subject: string; html: string } {
    return {
      subject: `Medication Reminder: Time for your dose of ${data.medication}`,
      html: `
        <!DOCTYPE html>
        <html>
        <body style="font-family: sans-serif; background: #f8fafc; padding: 20px;">
          <div style="max-width: 520px; margin: 0 auto; background: #fff; border-radius: 8px; padding: 24px; border: 1px solid #e2e8f0;">
            <h3 style="color: #0284c7; margin-top: 0;">💊 Medication Reminder</h3>
            <p>Hello <strong>${data.patientName}</strong>,</p>
            <p>This is a scheduled reminder to take your medication:</p>
            <div style="background: #f0fdf4; border-left: 4px solid #16a34a; padding: 12px 16px; margin: 16px 0;">
              <strong style="font-size: 16px; color: #166534;">${data.medication}</strong><br/>
              <span style="color: #4b5563; font-size: 14px;">Schedule: ${data.frequency}</span>
            </div>
            <p style="color: #6b7280; font-size: 13px;">Stay on track with your prescribed health plan. Take with water as directed by your physician.</p>
          </div>
        </body>
        </html>
      `,
    };
  }
}
