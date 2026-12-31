import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production']),
  /* schema start */
  AUTH_SECRET: z.string().min(1),
  AUTH_AUTH0_ID: z.string().min(1),
  AUTH_AUTH0_SECRET: z.string().min(1),
  AUTH_AUTH0_ISSUER: z.string().url(),
  AUTH_AUTH0_AUDIENCE: z.string().min(1),
  QUESTION_BANK_API_URL: z.string().optional(),
  /* schema end */
});

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace NodeJS {
    // eslint-disable-next-line @typescript-eslint/no-empty-interface, @typescript-eslint/no-empty-object-type
    interface ProcessEnv extends z.infer<typeof envSchema> {}
  }
}

export const NODE_ENV = process.env.NODE_ENV;
/* vars start */
export const AUTH_SECRET = process.env.AUTH_SECRET;
export const AUTH_AUTH0_ID = process.env.AUTH_AUTH0_ID;
export const AUTH_AUTH0_SECRET = process.env.AUTH_AUTH0_SECRET;
export const AUTH_AUTH0_ISSUER = process.env.AUTH_AUTH0_ISSUER;
export const AUTH_AUTH0_AUDIENCE = process.env.AUTH_AUTH0_AUDIENCE;
export const QUESTION_BANK_API_URL = process.env.QUESTION_BANK_API_URL;
/* vars end */
