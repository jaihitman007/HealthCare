# System Design: PulseCare Platform

This document describes the architectural guarantees and concurrency engineering implemented across the PulseCare platform, referencing the actual codebase.

---

## 1. Double-Booking Prevention

Double-booking is prevented through a multi-tier defense combining caching, database constraints, and transaction isolation levels:

1. **Database-Level Unique Constraint (`prisma/schema.prisma`):**
   The `Appointment` entity enforces `@@unique([doctor_id, slot_start])`. PostgreSQL physically guarantees that two records with the exact same `doctor_id` and `slot_start` timestamp can never coexist in the database. Any duplicate insertion attempt raises error `P2002` (PostgreSQL unique violation error code `23505`), which `BookingService` maps into an immediate HTTP `409 Conflict: Slot is already booked or contested`.

2. **Serializable Transaction Isolation (`src/services/bookingService.ts`):**
   The final confirmation query is executed inside `prisma.$transaction(..., { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })`. Under `SERIALIZABLE` isolation, PostgreSQL validates that no concurrent transaction has modified conflicting rows. If serialization anomalies occur, PostgreSQL rejects the conflicting transaction (Prisma code `P2034`), which is safely returned as a 409 Conflict without data corruption.

3. **Concurrency Test Proof (`tests/concurrency.test.ts`):**
   The automated test launches 20 simultaneous HTTP POST requests against `POST /api/bookings/confirm` for the same slot. Exactly 1 request succeeds (HTTP 201) while all 19 other requests return HTTP 409 Conflict.

---

## 2. Slot-Hold Mechanism

To prevent race conditions during patient symptom intake and checkout without indefinitely locking rows, PulseCare uses a dual-layer slot-hold system:

1. **Atomic Redis Locks (`src/services/bookingService.ts` -> `holdSlot`):**
   When a patient selects a slot, the server executes `redis.set(slot:hold:<doctorId>:<slotStart>, patientUserId, 'EX', 600, 'NX')`.
   - `NX` ensures the key is set *only if it does not already exist*. If another patient attempts to hold the slot within 10 minutes, Redis atomically returns `null`.
   - `EX 600` assigns a 10-minute TTL, automatically freeing the slot if the patient abandons checkout.

2. **Database Fallback Hold Row:**
   The server inserts/updates an `Appointment` row with `status: HELD` and `hold_expires_at: now + 10m`. Expired holds are pruned on subsequent queries.

3. **Explicit & Automatic Release (`releaseHold` & `confirmBooking`):**
   If the patient cancels checkout or navigates away, `POST /api/bookings/release-hold` deletes the Redis key and clears the `HELD` record. On confirmation, the Redis key is deleted and the `HELD` row transitions atomically to `BOOKED`.

---

## 3. Doctor-Leave Conflict Handling

When a physician schedules leave for a date with pre-existing appointments, conflicts are resolved via decoupled, asynchronous event processing:

```mermaid
sequenceDiagram
    participant Admin as Admin / Doctor Portal
    participant Service as DoctorService / AdminService
    participant Emitter as AppEventEmitter
    participant Handler as LeaveConflictHandler
    participant DB as PostgreSQL
    participant Queue as BullMQ (Redis)

    Admin->>Service: markLeave(doctorProfileId, date, reason)
    Service->>DB: Upsert DoctorLeave
    Service->>Emitter: emit('doctor.leave.created', payload)
    Service-->>Admin: Return HTTP 201 (Instant response)
    Emitter->>Handler: On 'doctor.leave.created'
    Handler->>DB: Query appointments (status: HELD/BOOKED on date)
    Handler->>DB: Update status = 'CANCELLED'
    Handler->>DB: Insert NotificationLog (status: PENDING)
    Handler->>Queue: Enqueue email & calendar delete jobs
```

- **Decoupled Architecture (`src/events/eventEmitter.ts` & `src/events/leaveConflictHandler.ts`):**
  The request creates the `DoctorLeave` row and immediately emits `EVENT_NAMES.DOCTOR_LEAVE_CREATED`. The HTTP request returns without waiting for external notification side-effects.
- **Automated Cancellation:** The listener finds all overlapping `BOOKED` or `HELD` appointments, updates their status to `CANCELLED`, and logs the cancellation.
- **Asynchronous Dispatch:** For each cancelled appointment, the handler enqueues a `LEAVE_CONFLICT` email job and Google Calendar event deletion to BullMQ queues.

---

## 4. Notification Failure Handling & Resilient Queues

Transactional emails and Google Calendar events must never block parent requests (e.g. booking confirmation or visit notes) or fail silently:

1. **Non-Blocking Queue Enqueueing (`src/queues/queueManager.ts`):**
   Endpoints enqueue jobs (`send-email`, `sync-calendar`, `send-reminder`) into BullMQ queues and respond immediately to the client.

2. **Exponential Backoff Retries (`src/queues/emailWorker.ts` & `src/queues/calendarWorker.ts`):**
   Queues configure 5 maximum retry attempts with exponential backoff (`delay = 3000 * 2^(attempt-1)` ms: 3s, 6s, 12s, 24s, 48s).

3. **Persistent Audit Trail (`NotificationLog`):**
   Every notification attempt is tracked in the database.
   - Initial state: `PENDING`.
   - On worker success: updated to `SENT` with `error: null`.
   - On worker failure: updated to `RETRYING` or `FAILED` with the exact error string and retry counter.

4. **1-Click Admin Retry (`src/services/adminService.ts` -> `retryNotification`):**
   Administrators can view all failed notifications in the Admin Portal and click "Retry Job" to re-enqueue the job into BullMQ.
