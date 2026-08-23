import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import axios from 'axios';
import { setupTestServer, teardownTestServer } from './testServer';

let BASE_URL = 'http://localhost:5000/api';

describe('Phase 3: Rigorous Double-Booking & Concurrency Test', () => {
  let patientToken1: string;
  let patientToken2: string;
  let doctorProfileId: string;

  beforeAll(async () => {
    BASE_URL = await setupTestServer();

    // 1. Login as Patient 1
    const p1Res = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'patient.john@example.com',
      password: 'PatientPass123!',
    });
    patientToken1 = p1Res.data.data.tokens.accessToken;

    // 2. Login as Patient 2
    const p2Res = await axios.post(`${BASE_URL}/auth/login`, {
      email: 'patient.jane@example.com',
      password: 'PatientPass123!',
    });
    patientToken2 = p2Res.data.data.tokens.accessToken;

    // 3. Get first doctor ID
    const docsRes = await axios.get(`${BASE_URL}/patient/doctors`);
    doctorProfileId = docsRes.data.data.doctors[0].id;
  });

  it('generates available slots for a weekday', async () => {
    // Target next Monday (UTC)
    const now = new Date();
    const daysToAdd = ((1 + 7 - now.getUTCDay()) % 7) || 7;
    const target = new Date(now.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
    const dateStr = target.toISOString().split('T')[0];

    const res = await axios.get(`${BASE_URL}/bookings/slots/${doctorProfileId}?date=${dateStr}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.data.data.slots)).toBe(true);
    expect(res.data.data.slots.length).toBeGreaterThan(0);
  });

  it('guarantees that 20 simultaneous concurrent booking attempts for the same slot result in EXACTLY 1 success and 19 conflicts (409)', async () => {
    // Target slot on dynamic future date
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 30 + Math.floor(Math.random() * 40));
    const slotStart = new Date(futureDate);
    slotStart.setUTCHours(14, 0, 0, 0);
    const slotEnd = new Date(futureDate);
    slotEnd.setUTCHours(14, 30, 0, 0);

    const slotStartIso = slotStart.toISOString();
    const slotEndIso = slotEnd.toISOString();

    const totalRequests = 20;
    console.log(`\n🚀 Launching ${totalRequests} concurrent booking requests for slot: ${slotStartIso}`);

    // Create 20 concurrent requests
    const promises = Array.from({ length: totalRequests }).map(async (_, idx) => {
      const token = idx % 2 === 0 ? patientToken1 : patientToken2;
      try {
        const response = await axios.post(
          `${BASE_URL}/bookings/confirm`,
          {
            doctorProfileId,
            slotStart: slotStartIso,
            slotEnd: slotEndIso,
            symptomsText: `Concurrent test patient symptoms index ${idx}`,
          },
          {
            headers: { Authorization: `Bearer ${token}` },
            validateStatus: () => true, // Don't throw on 4xx/5xx
          }
        );
        return { index: idx, status: response.status, data: response.data };
      } catch (err: any) {
        return { index: idx, status: err.response?.status || 500, error: err.message };
      }
    });

    const results = await Promise.all(promises);

    const successful = results.filter((r) => r.status === 201 || r.status === 200);
    const conflicts = results.filter((r) => r.status === 409);
    const errors = results.filter((r) => r.status >= 500);

    console.log(`📊 Concurrency Test Results:`);
    console.log(`   - Successful bookings (201/200): ${successful.length}`);
    console.log(`   - Conflicts caught (409): ${conflicts.length}`);
    console.log(`   - Server errors (500): ${errors.length}`);

    expect(successful.length).toBe(1);
    expect(conflicts.length).toBe(19);
    expect(errors.length).toBe(0);
  });

  afterAll(async () => {
    await teardownTestServer();
  });
});
