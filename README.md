# PulseCare — Healthcare Appointment & Follow-up Platform

[![Live Demo on Vercel](https://img.shields.io/badge/Live%20Demo-Vercel-black?style=for-the-badge&logo=vercel)](https://health-care-adi-one.vercel.app/)
[![Database](https://img.shields.io/badge/Database-Supabase%20Postgres-3ECF8E?style=for-the-badge&logo=supabase)](https://supabase.com)
[![Cache](https://img.shields.io/badge/Cache-Upstash%20Redis-00E599?style=for-the-badge&logo=redis)](https://upstash.com)
[![LLM](https://img.shields.io/badge/LLM-Groq%20Llama%203.3-F55036?style=for-the-badge)](https://console.groq.com)

🔗 **Live Production App:** [https://health-care-adi-one.vercel.app/](https://health-care-adi-one.vercel.app/)

PulseCare is a production-ready, full-stack healthcare appointment and clinical follow-up platform with three dedicated portals (**Patient**, **Doctor**, and **Admin**). It is engineered for high concurrency, double-booking prevention via serializable database transactions and atomic Redis slot holds, event-driven doctor leave conflict resolution, and server-side Groq Llama 3.3 clinical intelligence with resilient fallback handling.

---

## 🌟 Key Architecture & Capabilities

1. **Three Role-Based Portals in One Unified Web App:**
   - **Patient Portal:** Browse doctor directory with specialisation filters, select real-time available consultation slots with live countdown hold timers, submit pre-visit symptoms for AI triage, inspect post-consultation care plans & prescriptions, and manage medication reminder checklists.
   - **Doctor Portal:** View today's agenda and upcoming schedules, inspect patient symptoms with AI urgency badges (🔴 High, 🟡 Medium, 🟢 Low) and pre-visit consultation questions, write clinical notes with structured prescriptions, and manage practice leave dates.
   - **Admin Portal:** Onboard and manage doctor profiles (specialties, working hours, consultation slot durations, bios), view practice-wide leave calendars, inspect notification audit logs, and trigger 1-click retries on failed queue jobs.

2. **Rigorous Double-Booking Prevention:**
   - **Database-level Unique Constraint:** `@@unique([doctor_id, slot_start])` on the `appointments` table ensures PostgreSQL physically rejects duplicate bookings.
   - **Atomic Slot Holds:** Redis key (`slot:hold:<doctorId>:<slotStart>`) with a 10-minute TTL acquires exclusive checkout rights using `SET NX EX`.
   - **Serializable Transactions:** Booking confirmation executes inside an isolated `SERIALIZABLE` database transaction, guaranteeing that 20 simultaneous concurrent booking attempts on the exact same slot result in **exactly 1 confirmed appointment and 19 safe 409 Conflict responses**.

3. **Event-Driven Doctor Leave Conflict Resolution:**
   - When a physician is marked on leave on a date with existing bookings, an asynchronous application event (`doctor.leave.created`) is emitted.
   - The decoupled event listener automatically cancels conflicting bookings, updates their status to `CANCELLED`, and enqueues priority patient notification emails and Google Calendar event deletions.

4. **Server-Side Groq LLM Clinical Intelligence (with Graceful Degradation):**
   - **Pre-Visit AI Symptom Triage:** Server calls Groq API (`llama-3.3-70b-versatile`) to determine urgency level, synthesize the chief complaint, and generate 3 custom consultation questions for the physician.
   - **Post-Visit Patient Summary Translation:** Converts doctor clinical notes into clear, patient-friendly summaries with scheduled medication regimens and follow-up guidance.
   - **Graceful Failure Strategy:** Wrapped in retry/backoff. If the LLM is unreachable, the booking or note submission is **never blocked**; it falls back to raw symptom review and logs `ai_status: UNAVAILABLE`.

5. **Asynchronous BullMQ Queue & Audit Logging:**
   - Background worker queues (`healthcare-emails`, `healthcare-calendar`, `healthcare-reminders`) backed by Redis.
   - Exponential backoff retry strategy (up to 5 attempts).
   - Every delivery attempt and status change is audited in the `NotificationLog` table.

---

## 🛠️ Tech Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, Lucide Icons (Deployed on Vercel)
- **Backend:** Node.js, Express, TypeScript, Prisma ORM
- **Database:** Supabase PostgreSQL 16 (Session Pooler on port 5432)
- **Cache & Queues:** Upstash Redis / BullMQ
- **Auth:** JWT (Access + Refresh tokens), Bcrypt password hashing, Role guards
- **Email:** Nodemailer with transactional provider interface (SMTP / SendGrid / Mailgun / Mock)
- **Calendar:** Google Calendar API v3 OAuth 2.0 with AES-256-GCM encrypted token storage at rest
- **LLM:** Groq API (`llama-3.3-70b-versatile` / `llama-3.1-8b-instant`) called strictly server-side

---

## 🚀 Quickstart & Setup Guide

### 1. Prerequisites
- Node.js (v18+)
- PostgreSQL (v14+)
- Redis (v5+)

### 2. Environment Variables Configuration
Create `.env` in `backend/.env` (or copy from `.env.example`):

```bash
PORT=5000
NODE_ENV=development

# PostgreSQL# Database (Supabase PostgreSQL with Session Pooler - Port 5432)
# Supabase: Project Settings > Database > Connection string > URI > Session Mode (Port 5432)
DATABASE_URL="postgresql://postgres.[YOUR-PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres"
DIRECT_URL="postgresql://postgres.[YOUR-PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres"

# Redis Cache & Background Queues (Upstash or Local Redis)
REDIS_URL="redis://127.0.0.1:6379"

# JWT Secrets
JWT_SECRET="healthcare_super_secret_jwt_key_2026_change_in_prod!"
JWT_REFRESH_SECRET="healthcare_super_secret_refresh_jwt_key_2026!"
JWT_ACCESS_EXPIRY="15m"
JWT_REFRESH_EXPIRY="7d"

# Slot Hold TTL in seconds
SLOT_HOLD_TTL_SECONDS=600

# LLM Clinical Intelligence (Groq API - Server-Side)
GROQ_API_KEY="gsk_your_groq_api_key" # Obtain free from https://console.groq.com/keys
GROQ_MODEL="llama-3.3-70b-versatile" # Options: llama-3.3-70b-versatile, llama-3.1-8b-instant, llama-3.1-70b-versatile, mixtral-8x7b-32768
USE_MOCK_LLM=false # set to true for offline development

# Transactional Email (Nodemailer / SMTP / SendGrid / Mailgun)
EMAIL_PROVIDER="mock" # or 'nodemailer'
SMTP_HOST="smtp.mailtrap.io"
SMTP_PORT=2525
SMTP_USER="your_smtp_user"
SMTP_PASS="your_smtp_password"
EMAIL_FROM="no-reply@healthcaresystem.com"

# Google Calendar OAuth 2.0
GOOGLE_CLIENT_ID="your_google_client_id"
GOOGLE_CLIENT_SECRET="your_google_client_secret"
GOOGLE_REDIRECT_URI="http://localhost:5000/api/auth/google/callback"
TOKEN_ENCRYPTION_KEY="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef" # 32-byte hex key
USE_MOCK_CALENDAR=false # set to true for offline development

# Frontend URL
FRONTEND_URL="http://localhost:5173"
```

### 3. Install Dependencies & Setup Database
```bash
# Backend Setup
cd backend
npm install
npx prisma db push
npm run prisma:seed

# Frontend Setup
cd ../frontend
npm install
```

### 4. Running Locally
```bash
# Start Backend (runs Express API, BullMQ workers, and DB connections on port 5000)
cd backend
npm run dev

# Start Frontend (runs Vite dev server on port 5173 with proxy)
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 🔑 Pre-Seeded Demo Accounts (1-Click Login)

| Role | Email | Password | Details |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@healthcare.local` | `AdminPass123!` | Full practice administration & notification logs |
| **Doctor** | `dr.sarah.jenkins@healthcare.local` | `DoctorPass123!` | Cardiology specialist |
| **Doctor** | `dr.marcus.vance@healthcare.local` | `DoctorPass123!` | Dermatology specialist |
| **Patient** | `patient.john@example.com` | `PatientPass123!` | Test patient account |
| **Patient** | `patient.jane@example.com` | `PatientPass123!` | Test patient account |

---

## 🤖 Verbatim LLM Prompts

### Phase 4: Pre-Visit Symptom Analysis Prompt
- **System Prompt:**
  ```
  You are an expert medical AI assistant. You must respond with STRICT JSON ONLY. Do not include markdown code fences, greetings, or any other text.
  The JSON object must follow this exact schema:
  {
    "urgency_level": "Low" | "Medium" | "High",
    "chief_complaint": "string",
    "suggested_questions": ["question 1", "question 2", "question 3"]
  }
  ```
- **User Prompt (Verbatim):**
  ```
  Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: <symptoms>
  ```

### Phase 5: Post-Visit Clinical Summary Prompt
- **System Prompt:**
  ```
  You are a medical communicator assistant. You must respond with STRICT JSON ONLY. Do not include markdown code fences or explanatory text.
  The JSON object must follow this exact schema:
  {
    "summary": "patient-friendly summary explanation of the diagnosis and consultation",
    "medication_schedule": "clear schedule and instructions for taking prescribed medications",
    "follow_up_steps": ["step 1", "step 2", "step 3"]
  }
  ```
- **User Prompt (Verbatim):**
  ```
  Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: <notes>
  ```

---

## 📅 Google Calendar OAuth 2.0 Setup Steps

1. Navigate to the **[Google Cloud Console](https://console.cloud.google.com/)**.
2. Create a new project (e.g. `PulseCare Health`).
3. Enable the **Google Calendar API** under *APIs & Services > Library*.
4. Under *OAuth Consent Screen*:
   - Set User Type to *External*.
   - Add scopes: `https://www.googleapis.com/auth/calendar.events` and `https://www.googleapis.com/auth/userinfo.email`.
5. Under *Credentials > Create Credentials > OAuth Client ID*:
   - Application Type: *Web application*.
   - Authorized redirect URIs: `http://localhost:5000/api/auth/google/callback` (or your production backend domain).
6. Copy the `Client ID` and `Client Secret` into `backend/.env`.
7. Tokens are stored encrypted with **AES-256-GCM** in the database table `user_oauth_tokens`.

---

## 📡 Complete API Endpoints Table

| Method | Endpoint | Auth Required | Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | No | Any | System health status |
| `POST` | `/api/auth/register` | No | Any | Register Patient or Doctor |
| `POST` | `/api/auth/login` | No | Any | User login, returns JWT access & refresh tokens |
| `POST` | `/api/auth/refresh` | No | Any | Refresh expired access token |
| `GET` | `/api/auth/me` | Yes | Any | Current authenticated user profile |
| `GET` | `/api/auth/google/url` | Yes | Any | Generate Google Calendar OAuth consent URL |
| `GET` | `/api/auth/google/callback` | No | Any | Handle Google OAuth redirect |
| `GET` | `/api/patient/doctors` | No | Any | Search doctors by specialisation and keyword |
| `GET` | `/api/patient/doctors/:id` | No | Any | Get doctor profile and public details |
| `GET` | `/api/patient/my-appointments` | Yes | `PATIENT` | List patient appointments with AI summaries & notes |
| `GET` | `/api/patient/my-reminders` | Yes | `PATIENT` | List patient scheduled medication reminders |
| `POST` | `/api/patient/appointments/:id/cancel` | Yes | `PATIENT` | Cancel upcoming consultation & delete calendar event |
| `GET` | `/api/bookings/slots/:doctorId` | No | Any | Generate available & held slots for doctor on date |
| `POST` | `/api/bookings/hold` | Yes | `PATIENT` | Create 10-minute atomic slot hold (Redis lock + DB hold) |
| `POST` | `/api/bookings/release-hold` | Yes | `PATIENT` | Release active slot hold on checkout abort |
| `POST` | `/api/bookings/confirm` | Yes | `PATIENT` | Confirm booking inside Serializable transaction |
| `GET` | `/api/doctor/dashboard` | Yes | `DOCTOR` | Doctor today schedule, upcoming visits, active leaves |
| `GET` | `/api/doctor/appointments/:id` | Yes | `DOCTOR` | View appointment details with AI triage badge & questions |
| `POST` | `/api/doctor/appointments/:id/visit-note` | Yes | `DOCTOR` | Submit notes & prescription; triggers AI translation |
| `POST` | `/api/doctor/leave` | Yes | `DOCTOR` | Schedule leave date; triggers conflict cancellation event |
| `DELETE` | `/api/doctor/leave/:leaveId` | Yes | `DOCTOR` | Remove scheduled leave date |
| `GET` | `/api/admin/doctors` | Yes | `ADMIN` | List all doctors with statistics & leaves |
| `POST` | `/api/admin/doctors` | Yes | `ADMIN` | Create doctor profile with working hours |
| `PUT` | `/api/admin/doctors/:id` | Yes | `ADMIN` | Update doctor profile & slot duration |
| `DELETE` | `/api/admin/doctors/:id` | Yes | `ADMIN` | Delete/deactivate doctor profile |
| `POST` | `/api/admin/doctors/:id/leaves` | Yes | `ADMIN` | Admin schedule doctor leave with conflict resolution |
| `GET` | `/api/admin/leaves` | Yes | `ADMIN` | View practice-wide leave schedules |
| `GET` | `/api/admin/notifications` | Yes | `ADMIN` | Notification audit logs (filter by status/type) |
| `POST` | `/api/admin/notifications/:id/retry` | Yes | `ADMIN` | 1-click re-enqueue of failed email/calendar job |
| `GET` | `/api/admin/stats` | Yes | `ADMIN` | Overall platform statistics |

---

## 🗄️ Database Schema (Prisma Schema Dump)

```prisma
enum Role {
  PATIENT
  DOCTOR
  ADMIN
}

enum AppointmentStatus {
  HELD
  BOOKED
  COMPLETED
  CANCELLED
  RESCHEDULED
}

model User {
  id            String          @id @default(uuid())
  email         String          @unique
  password_hash String
  role          Role            @default(PATIENT)
  name          String
  phone         String?
  created_at    DateTime        @default(now())
  updated_at    DateTime        @updatedAt

  doctor_profile       DoctorProfile?
  patient_appointments Appointment[]       @relation("PatientAppointments")
  notification_logs    NotificationLog[]
  oauth_tokens         UserOAuthToken[]

  @@map("users")
}

model DoctorProfile {
  id                    String        @id @default(uuid())
  user_id               String        @unique
  user                  User          @relation(fields: [user_id], references: [id], onDelete: Cascade)
  specialisation        String
  working_hours         String        // JSON string e.g. {"monday":[{"start":"09:00","end":"17:00"}], ...}
  slot_duration_minutes Int           @default(30)
  bio                   String
  created_at            DateTime      @default(now())
  updated_at            DateTime      @updatedAt

  appointments          Appointment[] @relation("DoctorAppointments")
  leaves                DoctorLeave[]

  @@map("doctor_profiles")
}

model DoctorLeave {
  id         String        @id @default(uuid())
  doctor_id  String
  doctor     DoctorProfile @relation(fields: [doctor_id], references: [id], onDelete: Cascade)
  date       DateTime      @db.Date
  reason     String
  created_at DateTime      @default(now())

  @@unique([doctor_id, date])
  @@map("doctor_leaves")
}

model Appointment {
  id              String            @id @default(uuid())
  patient_id      String
  patient         User              @relation("PatientAppointments", fields: [patient_id], references: [id], onDelete: Cascade)
  doctor_id       String
  doctor          DoctorProfile     @relation("DoctorAppointments", fields: [doctor_id], references: [id], onDelete: Cascade)
  slot_start      DateTime
  slot_end        DateTime
  status          AppointmentStatus @default(BOOKED)
  hold_expires_at DateTime?
  created_at      DateTime          @default(now())
  updated_at      DateTime          @updatedAt

  symptom_form         SymptomForm?
  visit_note           VisitNote?
  medication_reminders MedicationReminder[]
  calendar_event       CalendarEvent?

  @@unique([doctor_id, slot_start])
  @@index([patient_id, slot_start])
  @@map("appointments")
}

model SymptomForm {
  id                 String      @id @default(uuid())
  appointment_id     String      @unique
  appointment        Appointment @relation(fields: [appointment_id], references: [id], onDelete: Cascade)
  symptoms_text      String
  pre_visit_summary  String?     // JSON string { urgency_level, chief_complaint, suggested_questions }
  urgency_level      String      @default("Medium")
  ai_status          String      @default("COMPLETED")
  submitted_at       DateTime    @default(now())

  @@map("symptom_forms")
}

model VisitNote {
  id                 String      @id @default(uuid())
  appointment_id     String      @unique
  appointment        Appointment @relation(fields: [appointment_id], references: [id], onDelete: Cascade)
  clinical_notes     String
  prescription       String      // JSON string [{ medication, dosage, frequency, duration }]
  post_visit_summary String?     // JSON string { summary, medication_schedule, follow_up_steps }
  ai_status          String      @default("COMPLETED")
  created_at         DateTime    @default(now())
  updated_at         DateTime    @updatedAt

  @@map("visit_notes")
}

model MedicationReminder {
  id             String      @id @default(uuid())
  appointment_id String
  appointment    Appointment @relation(fields: [appointment_id], references: [id], onDelete: Cascade)
  medication     String
  frequency      String
  next_send_at   DateTime
  status         String      @default("PENDING")
  created_at     DateTime    @default(now())
  updated_at     DateTime    @updatedAt

  @@index([next_send_at, status])
  @@map("medication_reminders")
}

model NotificationLog {
  id          String   @id @default(uuid())
  user_id     String?
  user        User?    @relation(fields: [user_id], references: [id], onDelete: SetNull)
  type        String   // EMAIL, CALENDAR
  status      String   // PENDING, SENT, FAILED, RETRYING
  retry_count Int      @default(0)
  payload     String   // JSON string
  error       String?
  created_at  DateTime @default(now())
  updated_at  DateTime @updatedAt

  @@index([status])
  @@map("notification_logs")
}

model CalendarEvent {
  id               String      @id @default(uuid())
  appointment_id   String      @unique
  appointment      Appointment @relation(fields: [appointment_id], references: [id], onDelete: Cascade)
  patient_event_id String?
  doctor_event_id  String?
  created_at       DateTime    @default(now())
  updated_at       DateTime    @updatedAt

  @@map("calendar_events")
}

model UserOAuthToken {
  id                      String   @id @default(uuid())
  user_id                 String   @unique
  user                    User     @relation(fields: [user_id], references: [id], onDelete: Cascade)
  provider                String   @default("google")
  encrypted_refresh_token String?
  encrypted_access_token  String?
  expiry_date             BigInt?
  created_at              DateTime @default(now())
  updated_at              DateTime @updatedAt

  @@map("user_oauth_tokens")
}
```

---

## 🌐 Separate Deployment Guide (Frontend & Backend on Different Platforms)

You can deploy the Backend and Frontend completely independently on separate platforms (e.g. **Render / Railway / AWS** for Backend, and **Vercel / Netlify / Cloudflare Pages** for Frontend).

```mermaid
graph LR
    User[Client Browser]
    Vercel["Frontend (Vercel / Netlify)<br/>https://healthcare-app.vercel.app"]
    Backend["Backend (Render / Railway)<br/>https://healthcare-api.onrender.com"]
    Postgres[(Managed PostgreSQL)]
    Redis[(Managed Redis)]
    Claude[Anthropic Claude API]
    GCal[Google Calendar API]

    User -->|Load UI| Vercel
    User -->|API Requests with JWT| Backend
    Backend --> Postgres
    Backend --> Redis
    Backend --> Claude
    Backend --> GCal
```

### 1. Deploying the Backend (e.g., Render / Railway / Docker)

1. **Push your repository** to GitHub/GitLab.
2. **Database & Redis:** Create managed PostgreSQL and Redis instances (available directly on Render, Railway, Supabase, Neon, or Upstash).
3. **Web Service Setup on Render:**
   - **Root Directory:** `backend`
   - **Build Command:** `npm install && npx prisma db push && npm run prisma:seed && npm run build`
   - **Start Command:** `npm run start`
   - Alternatively, use the included [`render.yaml`](file:///d:/healthcare/backend/render.yaml) blueprint for 1-click infrastructure deployment.
4. **Backend Environment Variables:**
   ```env
   NODE_ENV=production
   PORT=5000
   DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<database>?sslmode=require"
   REDIS_URL="rediss://<user>:<password>@<host>:<port>"
   JWT_SECRET="your_secure_jwt_secret"
   JWT_REFRESH_SECRET="your_secure_jwt_refresh_secret"
   JWT_ACCESS_EXPIRY="15m"
   JWT_REFRESH_EXPIRY="7d"
   SLOT_HOLD_TTL_SECONDS="600"
   CORS_ORIGIN="https://your-frontend.vercel.app" # Comma-separated or '*'
   FRONTEND_URL="https://your-frontend.vercel.app"
   ANTHROPIC_API_KEY="your_anthropic_api_key"
   ANTHROPIC_MODEL="claude-sonnet-4-6"
   USE_MOCK_LLM="false"
   EMAIL_PROVIDER="nodemailer" # or 'mock'
   GOOGLE_CLIENT_ID="your_google_client_id"
   GOOGLE_CLIENT_SECRET="your_google_client_secret"
   GOOGLE_REDIRECT_URI="https://your-backend.onrender.com/api/auth/google/callback"
   TOKEN_ENCRYPTION_KEY="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
   ```

---

### 2. Deploying the Frontend (e.g., Vercel / Netlify / Cloudflare Pages)

1. **Create a New Project on Vercel/Netlify:**
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
2. **Frontend Environment Variable:**
   ```env
   VITE_API_URL="https://your-backend.onrender.com/api"
   ```
3. **Single Page Application (SPA) Routing:**
   - [vercel.json](file:///d:/healthcare/frontend/vercel.json) and [public/_redirects](file:///d:/healthcare/frontend/public/_redirects) are already included in the codebase to ensure deep link refreshes route properly to `index.html`.

---

To run the full suite of 15 end-to-end integration and concurrency tests:

```bash
cd backend
npm test
```

### Concurrency Race Condition Test (`backend/tests/concurrency.test.ts`)
Fires **20 simultaneous concurrent booking requests** at the exact same physician and time slot:
```bash
npm run test:concurrency
```
**Result:** Exactly 1 request succeeds (HTTP 201/200), and all remaining 19 requests fail safely (HTTP 409 Conflict) with 0 database anomalies.
