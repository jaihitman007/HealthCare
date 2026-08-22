import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  const passwordHash = await bcrypt.hash('AdminPass123!', 10);
  const patientHash = await bcrypt.hash('PatientPass123!', 10);
  const doctorHash = await bcrypt.hash('DoctorPass123!', 10);

  // 1. Seed Admin User
  const admin = await prisma.user.upsert({
    where: { email: 'admin@healthcare.local' },
    update: {},
    create: {
      email: 'admin@healthcare.local',
      password_hash: passwordHash,
      name: 'System Administrator',
      phone: '+1-555-0100',
      role: 'ADMIN',
    },
  });
  console.log('✅ Admin user created:', admin.email);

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
      bio: 'Board-certified cardiologist with 14 years of experience specializing in cardiovascular health, preventative cardiology, and heart rhythm management.',
      working_hours: defaultWorkingHours,
    },
    {
      email: 'dr.marcus.vance@healthcare.local',
      name: 'Dr. Marcus Vance',
      phone: '+1-555-0112',
      specialisation: 'Dermatology',
      slot_duration_minutes: 20,
      bio: 'Dermatologist dedicated to precision medical dermatology, skin screening, eczema management, and advanced restorative skincare.',
      working_hours: defaultWorkingHours,
    },
    {
      email: 'dr.elena.rostova@healthcare.local',
      name: 'Dr. Elena Rostova',
      phone: '+1-555-0113',
      specialisation: 'Pediatrics',
      slot_duration_minutes: 30,
      bio: 'Compassionate pediatrician focusing on infant developmental milestones, pediatric wellness exams, immunizations, and adolescent medicine.',
      working_hours: defaultWorkingHours,
    },
    {
      email: 'dr.james.chen@healthcare.local',
      name: 'Dr. James Chen',
      phone: '+1-555-0114',
      specialisation: 'Orthopedics',
      slot_duration_minutes: 45,
      bio: 'Orthopedic specialist with deep expertise in sports injury rehabilitation, joint health, tendon repair, and musculoskeletal wellness.',
      working_hours: defaultWorkingHours,
    },
    {
      email: 'dr.priya.patel@healthcare.local',
      name: 'Dr. Priya Patel',
      phone: '+1-555-0115',
      specialisation: 'General Medicine',
      slot_duration_minutes: 30,
      bio: 'Primary care physician providing comprehensive diagnostic assessments, chronic disease management (hypertension, diabetes), and holistic health coaching.',
      working_hours: defaultWorkingHours,
    },
  ];

  for (const doc of doctorsData) {
    const user = await prisma.user.upsert({
      where: { email: doc.email },
      update: {},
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
    console.log(`✅ Doctor created: ${user.name} (${doc.specialisation})`);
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
  ];

  for (const p of patientsData) {
    const patient = await prisma.user.upsert({
      where: { email: p.email },
      update: {},
      create: {
        email: p.email,
        password_hash: patientHash,
        name: p.name,
        phone: p.phone,
        role: 'PATIENT',
      },
    });
    console.log(`✅ Patient created: ${patient.name}`);
  }

  console.log('🎉 Database seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
