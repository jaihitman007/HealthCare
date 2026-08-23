import dotenv from 'dotenv';
import path from 'path';

// Load .env from backend root or parent root
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'healthcare_super_secret_jwt_key_2026_change_in_prod!',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'healthcare_super_secret_refresh_jwt_key_2026!',
  jwtAccessExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
  jwtRefreshExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
  
  // Database (Supabase PostgreSQL / Local)
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/healthcare_db',
  directUrl: process.env.DIRECT_URL || process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/healthcare_db',
  
  // Redis
  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  
  // Slot Hold duration in seconds (default 10 minutes)
  slotHoldTtlSeconds: parseInt(process.env.SLOT_HOLD_TTL_SECONDS || '600', 10),
  
  // LLM / Groq API
  groqApiKey: process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  useMockLlm: process.env.USE_MOCK_LLM === 'true' || (!process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY),
  
  // Email
  emailProvider: process.env.EMAIL_PROVIDER || 'mock', // 'nodemailer' | 'sendgrid' | 'mailgun' | 'mock'
  smtpHost: process.env.SMTP_HOST || 'smtp.mailtrap.io',
  smtpPort: parseInt(process.env.SMTP_PORT || '2525', 10),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  emailFrom: process.env.EMAIL_FROM || 'no-reply@healthcaresystem.com',
  
  // Google Calendar OAuth
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback',
  tokenEncryptionKey: process.env.TOKEN_ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', // 32 bytes hex
  useMockCalendar: process.env.USE_MOCK_CALENDAR === 'true' || !process.env.GOOGLE_CLIENT_ID,
  
  // Frontend URLs and CORS
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  corsOrigin: process.env.CORS_ORIGIN || process.env.FRONTEND_URL || '*',
};
