import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import axios from 'axios';
import { setupTestServer, teardownTestServer } from './testServer';

let BASE_URL = 'http://localhost:5000/api';

describe('Healthcare Platform End-to-End System Tests (Phases 1-6)', () => {
  let adminToken: string;
  let doctorToken: string;
  let patientToken: string;
  let testDoctorProfileId: string;
  let bookedAppointmentId: string;

  beforeAll(async () => {
    BASE_URL = await setupTestServer();

    // Phase 1: Login Admin
    const adminRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'admin@healthcare.local',
      password: 'AdminPass123!',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.data.data.tokens.accessToken;
    expect(adminRes.data.data.user.role).toBe('ADMIN');

    // Login Doctor (Dr. Sarah Jenkins)
    const docRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'dr.sarah.jenkins@healthcare.local',
      password: 'DoctorPass123!',
    });
    expect(docRes.status).toBe(200);
    doctorToken = docRes.data.data.tokens.accessToken;
    expect(docRes.data.data.user.role).toBe('DOCTOR');
    testDoctorProfileId = docRes.data.data.user.doctor_profile.id;

    // Login Patient (Johnathan Doe)
    const patRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'patient.john@example.com',
      password: 'PatientPass123!',
    });
    expect(patRes.status).toBe(200);
    patientToken = patRes.data.data.tokens.accessToken;
    expect(patRes.data.data.user.role).toBe('PATIENT');
  });

  // ----------------------------------------------------
  // Phase 1: Data Model & Auth
  // ----------------------------------------------------
  describe('Phase 1: Auth & Role Guards', () => {
    it('allows a new patient to register and receive tokens', async () => {
      const email = `newpatient.${Date.now()}@example.com`;
      const res = await axios.post(`${BASE_URL}/auth/register`, {
        email,
        password: 'SecurePassword123!',
        name: 'Alice Johnson',
        phone: '+1-555-9988',
      });
      expect(res.status).toBe(201);
      expect(res.data.data.user.email).toBe(email);
      expect(res.data.data.tokens.accessToken).toBeDefined();
    });

    it('enforces role guards: patient cannot access admin endpoints (403)', async () => {
      const res = await axios.get(`${BASE_URL}/admin/doctors`, {
        headers: { Authorization: `Bearer ${patientToken}` },
        validateStatus: () => true,
      });
      expect(res.status).toBe(403);
    });

    it('enforces role guards: unauthenticated requests receive 401', async () => {
      const res = await axios.get(`${BASE_URL}/doctor/dashboard`, {
        validateStatus: () => true,
      });
      expect(res.status).toBe(401);
    });
  });

  // ----------------------------------------------------
  // Phase 2: Admin Portal & Leave Conflict Event Handling
  // ----------------------------------------------------
  describe('Phase 2: Admin CRUD & Event-Driven Leave Conflict Handling', () => {
    let createdDocId: string;

    it('admin can create a new doctor profile', async () => {
      const email = `dr.specialist.${Date.now()}@healthcare.local`;
      const res = await axios.post(
        `${BASE_URL}/admin/doctors`,
        {
          email,
          password: 'DoctorPass123!',
          name: 'Dr. Gregory House',
          phone: '+1-555-8888',
          specialisation: 'Diagnostic Medicine',
          slot_duration_minutes: 30,
          bio: 'Renowned diagnostician specializing in rare and complex pathology.',
          working_hours: {
            monday: [{ start: '09:00', end: '17:00' }],
          },
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );

      expect(res.status).toBe(201);
      expect(res.data.data.doctor.doctor_profile.specialisation).toBe('Diagnostic Medicine');
      createdDocId = res.data.data.doctor.doctor_profile.id;
    });

    it('admin can update doctor profile', async () => {
      const res = await axios.put(
        `${BASE_URL}/admin/doctors/${createdDocId}`,
        {
          bio: 'Updated bio: Board certified head of diagnostic medicine.',
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      expect(res.status).toBe(200);
      expect(res.data.data.doctor.bio).toContain('Updated bio');
    });

    it('event-driven leave conflict cancels existing appointments and triggers patient notification', async () => {
      // 1. Create a booking on target date with Dr. House
      const conflictDate = new Date();
      conflictDate.setDate(conflictDate.getDate() + 20);
      const slotStart = new Date(conflictDate);
      slotStart.setUTCHours(9, 0, 0, 0);
      const slotEnd = new Date(conflictDate);
      slotEnd.setUTCHours(9, 30, 0, 0);

      const bookRes = await axios.post(
        `${BASE_URL}/bookings/confirm`,
        {
          doctorProfileId: createdDocId,
          slotStart: slotStart.toISOString(),
          slotEnd: slotEnd.toISOString(),
          symptomsText: 'Severe unexplained fatigue and persistent joint pain.',
        },
        { headers: { Authorization: `Bearer ${patientToken}` } }
      );
      expect(bookRes.status).toBe(201);
      const conflictApptId = bookRes.data.data.appointment.id;

      // 2. Admin marks Dr. House on leave for that conflictDate
      const dateStr = conflictDate.toISOString().split('T')[0];
      const leaveRes = await axios.post(
        `${BASE_URL}/admin/doctors/${createdDocId}/leaves`,
        {
          date: dateStr,
          reason: 'Attending International Diagnostic Medical Symposium',
        },
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      expect(leaveRes.status).toBe(201);

      // Wait a moment for event listener to process asynchronously
      await new Promise((r) => setTimeout(r, 600));

      // 3. Inspect patient appointments to verify cancellation
      const patApptsRes = await axios.get(`${BASE_URL}/patient/my-appointments`, {
        headers: { Authorization: `Bearer ${patientToken}` },
      });
      const targetAppt = patApptsRes.data.data.appointments.find((a: any) => a.id === conflictApptId);
      expect(targetAppt).toBeDefined();
      expect(targetAppt.status).toBe('CANCELLED');

      // 4. Verify NotificationLog was recorded
      const logsRes = await axios.get(`${BASE_URL}/admin/notifications`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(logsRes.status).toBe(200);
      expect(logsRes.data.data.logs.length).toBeGreaterThan(0);
    });
  });

  // ----------------------------------------------------
  // Phase 3 & 4: Booking Engine, Slot Hold, Symptoms & Pre-Visit AI
  // ----------------------------------------------------
  describe('Phase 3 & 4: Slot Hold, Double Booking Guard & Pre-Visit LLM Analysis', () => {
    let testSlotStart: string;
    let testSlotEnd: string;

    beforeAll(() => {
      const d = new Date();
      // Pick dynamic future date (20-50 days ahead)
      d.setDate(d.getDate() + 25 + Math.floor(Math.random() * 20));
      const start = new Date(d);
      start.setUTCHours(11, 0, 0, 0);
      const end = new Date(d);
      end.setUTCHours(11, 30, 0, 0);
      testSlotStart = start.toISOString();
      testSlotEnd = end.toISOString();
    });

    it('creates a temporary slot hold with TTL countdown', async () => {
      const holdRes = await axios.post(
        `${BASE_URL}/bookings/hold`,
        {
          doctorProfileId: testDoctorProfileId,
          slotStart: testSlotStart,
          slotEnd: testSlotEnd,
        },
        { headers: { Authorization: `Bearer ${patientToken}` } }
      );

      expect(holdRes.status).toBe(200);
      expect(holdRes.data.data.appointmentId).toBeDefined();
      expect(holdRes.data.data.expiresInSeconds).toBe(600);
    });

    it('prevents another patient from holding the same contested slot (409 Conflict)', async () => {
      // Login another patient
      const p2Res = await axios.post(`${BASE_URL}/auth/login`, {
        email: 'patient.jane@example.com',
        password: 'PatientPass123!',
      });
      const p2Token = p2Res.data.data.tokens.accessToken;

      const holdRes = await axios.post(
        `${BASE_URL}/bookings/hold`,
        {
          doctorProfileId: testDoctorProfileId,
          slotStart: testSlotStart,
          slotEnd: testSlotEnd,
        },
        {
          headers: { Authorization: `Bearer ${p2Token}` },
          validateStatus: () => true,
        }
      );

      expect(holdRes.status).toBe(409);
      expect(holdRes.data.error.code).toBe('SLOT_HELD_BY_ANOTHER');
    });

    it('confirms booking with symptoms and produces Pre-Visit LLM Summary', async () => {
      const confirmRes = await axios.post(
        `${BASE_URL}/bookings/confirm`,
        {
          doctorProfileId: testDoctorProfileId,
          slotStart: testSlotStart,
          slotEnd: testSlotEnd,
          symptomsText: 'Recurring sharp chest pain upon exertion with shortness of breath for past 4 days.',
        },
        { headers: { Authorization: `Bearer ${patientToken}` } }
      );

      expect(confirmRes.status).toBe(201);
      bookedAppointmentId = confirmRes.data.data.appointment.id;
      expect(confirmRes.data.data.appointment.status).toBe('BOOKED');

      // Verify SymptomForm and Pre-Visit AI output
      const symptomForm = confirmRes.data.data.symptomForm;
      expect(symptomForm).toBeDefined();
      expect(symptomForm.urgency_level).toBe('High');
      expect(symptomForm.pre_visit_summary).toBeDefined();

      const parsedSummary = JSON.parse(symptomForm.pre_visit_summary);
      expect(parsedSummary.chief_complaint).toBeDefined();
      expect(parsedSummary.suggested_questions.length).toBe(3);
    });
  });

  // ----------------------------------------------------
  // Phase 5: Doctor Portal, Visit Notes & Medication Reminders
  // ----------------------------------------------------
  describe('Phase 5: Doctor Visit Note, Post-Visit LLM Summary & Concrete Reminders', () => {
    it('doctor can view appointment details with AI urgency badge and pre-visit questions', async () => {
      const apptRes = await axios.get(`${BASE_URL}/doctor/appointments/${bookedAppointmentId}`, {
        headers: { Authorization: `Bearer ${doctorToken}` },
      });

      expect(apptRes.status).toBe(200);
      expect(apptRes.data.data.appointment.symptom_form.urgency_level).toBe('High');
    });

    it('doctor submits clinical notes & structured prescription -> generates Post-Visit AI summary and Medication Reminders', async () => {
      const noteRes = await axios.post(
        `${BASE_URL}/doctor/appointments/${bookedAppointmentId}/visit-note`,
        {
          clinicalNotes:
            'Patient diagnosed with mild angina pectoris with exercise-induced ischemia. Advised rest, diet low in sodium, and nitroglycerin + beta blockers.',
          prescription: [
            {
              medication: 'Metoprolol Tartrate',
              dosage: '50mg',
              frequency: 'twice daily for 5 days',
              duration: '5 days',
            },
            {
              medication: 'Aspirin',
              dosage: '81mg',
              frequency: 'once daily for 7 days',
              duration: '7 days',
            },
          ],
        },
        { headers: { Authorization: `Bearer ${doctorToken}` } }
      );

      expect(noteRes.status).toBe(200);
      expect(noteRes.data.data.visitNote).toBeDefined();
      expect(noteRes.data.data.remindersCount).toBeGreaterThan(0);
      expect(noteRes.data.data.postVisitSummary).toBeDefined();

      // Check Patient's medication reminders dashboard
      const remRes = await axios.get(`${BASE_URL}/patient/my-reminders`, {
        headers: { Authorization: `Bearer ${patientToken}` },
      });
      expect(remRes.status).toBe(200);
      expect(remRes.data.data.reminders.length).toBeGreaterThan(0);
      const metoprolol = remRes.data.data.reminders.find((r: any) => r.medication.includes('Metoprolol'));
      expect(metoprolol).toBeDefined();
    });
  });

  // ----------------------------------------------------
  // Phase 6: Notifications & Google Calendar URL
  // ----------------------------------------------------
  describe('Phase 6: Notification Audit & Google Calendar OAuth', () => {
    it('returns Google Calendar OAuth connection URL', async () => {
      const calRes = await axios.get(`${BASE_URL}/auth/google/url`, {
        headers: { Authorization: `Bearer ${patientToken}` },
      });
      expect(calRes.status).toBe(200);
      expect(calRes.data.data.url).toBeDefined();
    });

    it('admin can inspect notification audit logs and retry a notification', async () => {
      const logsRes = await axios.get(`${BASE_URL}/admin/notifications`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      expect(logsRes.status).toBe(200);
      expect(Array.isArray(logsRes.data.data.logs)).toBe(true);

      if (logsRes.data.data.logs.length > 0) {
        const firstLogId = logsRes.data.data.logs[0].id;
        const retryRes = await axios.post(
          `${BASE_URL}/admin/notifications/${firstLogId}/retry`,
          {},
          { headers: { Authorization: `Bearer ${adminToken}` } }
        );
        expect(retryRes.status).toBe(200);
      }
    });
  });

  afterAll(async () => {
    await teardownTestServer();
  });
});

