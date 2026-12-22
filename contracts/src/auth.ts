import { z } from 'zod';
import { isoDateTimeSchema } from './common.js';

export const USER_ROLES = ['JOB_SEEKER', 'RECRUITER'] as const;
export const userRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof userRoleSchema>;
export const ALL_USER_ROLES = ['JOB_SEEKER', 'RECRUITER', 'ADMIN'] as const;
export const accountRoleSchema = z.enum(ALL_USER_ROLES);

export const loginSchema = z.object({
  email: z.string().email('Invalid Email'),
  password: z.string().min(2, 'Minimum length 2'),
});
export type LoginInput = z.infer<typeof loginSchema>;
export type loginInput = LoginInput;

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must contain at least 2 characters'),
  email: z.email('Invalid email address'),
  password: z.string().min(8, 'Password must contain atleast 8 characters'),
  role: userRoleSchema,
  companyName: z.string().optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;
export type registerInput = RegisterInput;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const authUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: accountRoleSchema,
  companyName: z.string().nullable().optional(),
  createdAt: isoDateTimeSchema.optional(),
  updatedAt: isoDateTimeSchema.optional(),
  githubProfile: z.unknown().nullish(),
});
export type AuthUser = z.infer<typeof authUserSchema>;

export const tokenPairResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});
export type TokenPairResponse = z.infer<typeof tokenPairResponseSchema>;

export const authResponseSchema = tokenPairResponseSchema.extend({
  user: authUserSchema,
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

export const githubAuthUrlResponseSchema = z.object({
  url: z.string().url(),
});
export type GithubAuthUrlResponse = z.infer<typeof githubAuthUrlResponseSchema>;
