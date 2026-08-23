import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Supabase database seeding...');

  const passwordHash = await bcrypt.hash('AdminPass123!', 10);
  const patientHash = await bcrypt.hash('PatientPass123!', 10);
  const doctorHash = await bcrypt.hash('DoctorPass123!', 10);

  // 1. Seed Admin User
  const admin = await prisma.user.upsert({
    where: { email: 'admin@healthcare.local' },
    update: {
      password_hash: passwordHash,
      name: 'System Administrator',
      role: 'ADMIN',
    },
    create: {
      email: 'admin@healthcare.local',
      password_hash: passwordHash,
      name: 'System Administrator',
      phone: '+1-555-0100',
      role: 'ADMIN',
    },
  });
  console.log('✅ Admin user created/updated:', admin.email);

  // 2. Seed Specialist Doctors
  const defaultWorkingHours = {
    monday: [{ start: '09:00', end: '13:00' }, { start: '14:00', end: '17:00' }],
    tuesday: [{ start: '09:00', end: '13:00' }, { start: '14:00', end: '17:00' }],
    wednesday: [{ start: '09:00', end: '13:00' }, { start: '14:00', end: '17:00' }],
    thursday: [{ start: '09:00', end: '13:00' }, { start: '14:00', end: '17:00' }],
    friday: [{ start: '09:00', end: '13:00' }, { start: '14:00', end: '16:00' }],
  };

  const doctorsData = [
    {
      email: 'dr.sarah.jenkins@healthcare.local',
      name: 'Dr. Sarah Jenkins',
      phone: '+1-555-0111',
      specialisation: 'Cardiology',
      slot_duration_minutes: 30,
      bio: 'Board-certified cardiologist with 14 years of clinical experience specializing in cardiovascular diagnostics, coronary artery health, preventative cardiology, and heart rhythm management.',
      working_hours: defaultWorkingHours,
    },
    {
      email: 'dr.marcus.vance@healthcare.local',
      name: 'Dr. Marcus Vance',
      phone: '+1-555-0112',
      specialisation: 'Dermatology',
      slot_duration_minutes: 20,
      bio: 'Dermatologist dedicated to precision medical dermatology, comprehensive skin screenings, eczema/psoriasis therapies, and advanced laser restorative treatments.',
      working_hours: defaultWorkingHours,
    },
    {
      email: 'dr.elena.rostova@healthcare.local',
      name: 'Dr. Elena Rostova',
      phone: '+1-555-0113',
      specialisation: 'Pediatrics',
      slot_duration_minutes: 30,
      bio: 'Compassionate pediatrician focusing on infant developmental milestones, pediatric wellness exams, immunizations, childhood allergy management, and adolescent healthcare.',
      working_hours: defaultWorkingHours,
    },
    {
      email: 'dr.james.chen@healthcare.local',
      name: 'Dr. James Chen',
      phone: '+1-555-0114',
      specialisation: 'Orthopedics',
      slot_duration_minutes: 45,
      bio: 'Orthopedic specialist with deep expertise in sports medicine rehabilitation, joint arthroplasty, tendon reconstruction, and personalized musculoskeletal recovery plans.',
      working_hours: defaultWorkingHours,
    },
    {
      email: 'dr.priya.patel@healthcare.local',
      name: 'Dr. Priya Patel',
      phone: '+1-555-0115',
      specialisation: 'General Medicine',
      slot_duration_minutes: 30,
      bio: 'Primary care physician providing holistic diagnostic assessments, chronic disease management (hypertension, metabolic health, diabetes), and proactive preventive health screenings.',
      working_hours: defaultWorkingHours,
    },
    {
      email: 'dr.alexander.wright@healthcare.local',
      name: 'Dr. Alexander Wright',
      phone: '+1-555-0116',
      specialisation: 'Neurology',
      slot_duration_minutes: 45,
      bio: 'Neurologist specializing in diagnostic neurophysiology, migraine & headache management, neuropathic disorders, and cognitive health assessments.',
      working_hours: defaultWorkingHours,
    },
    {
      email: 'dr.sophia.taylor@healthcare.local',
      name: 'Dr. Sophia Taylor',
      phone: '+1-555-0117',
      specialisation: 'Oncology',
      slot_duration_minutes: 45,
      bio: 'Clinical oncologist focused on personalized treatment pathways, cancer screening protocols, patient-centered palliative care, and oncology rehabilitation.',
      working_hours: defaultWorkingHours,
    },
  ];

  for (const doc of doctorsData) {
    const user = await prisma.user.upsert({
      where: { email: doc.email },
      update: {
        name: doc.name,
        phone: doc.phone,
        password_hash: doctorHash,
        doctor_profile: {
          upsert: {
            create: {
              specialisation: doc.specialisation,
              slot_duration_minutes: doc.slot_duration_minutes,
              bio: doc.bio,
              working_hours: JSON.stringify(doc.working_hours),
            },
            update: {
              specialisation: doc.specialisation,
              slot_duration_minutes: doc.slot_duration_minutes,
              bio: doc.bio,
              working_hours: JSON.stringify(doc.working_hours),
            },
          },
        },
      },
      create: {
        email: doc.email,
        password_hash: doctorHash,
        name: doc.name,
        phone: doc.phone,
        role: 'DOCTOR',
        doctor_profile: {
          create: {
            specialisation: doc.specialisation,
            slot_duration_minutes: doc.slot_duration_minutes,
            bio: doc.bio,
            working_hours: JSON.stringify(doc.working_hours),
          },
        },
      },
    });
    console.log(`✅ Doctor created/updated: ${user.name} (${doc.specialisation})`);
  }

  // 3. Seed Sample Patients
  const patientsData = [
    {
      email: 'patient.john@example.com',
      name: 'Johnathan Doe',
      phone: '+1-555-0201',
    },
    {
      email: 'patient.jane@example.com',
      name: 'Jane Smith',
      phone: '+1-555-0202',
    },
    {
      email: 'patient.robert@example.com',
      name: 'Robert Taylor',
      phone: '+1-555-0203',
    },
    {
      email: 'patient.emily@example.com',
      name: 'Emily Watson',
      phone: '+1-555-0204',
    },
  ];

  for (const p of patientsData) {
    const patient = await prisma.user.upsert({
      where: { email: p.email },
      update: {
        name: p.name,
        phone: p.phone,
        password_hash: patientHash,
      },
      create: {
        email: p.email,
        password_hash: patientHash,
        name: p.name,
        phone: p.phone,
        role: 'PATIENT',
      },
    });
    console.log(`✅ Patient created/updated: ${patient.name} (${patient.email})`);
  }

  console.log('🎉 Supabase database seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
