import { z } from 'zod';

export const mongoUriSchema = z.string().regex(/^mongodb(?:\+srv)?:\/\//);

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MONGODB_URI: mongoUriSchema,
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d*(?:ms|s|m|h|d|w|y)$/).default('1h'),
  CORS_ORIGIN: z.string().url().default('http://localhost:5173'),
  UPLOAD_DIR: z.string().min(1).default('./uploads'),
});

export function loadEnv() {
  return envSchema.parse(process.env);
}
