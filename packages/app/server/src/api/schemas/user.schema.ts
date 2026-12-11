import { emailSchema, loginPasswordSchema, passwordSchema, usernameSchema } from '@tally/core';
import { z } from 'zod';

// Accounts store email addresses in lowercase. Each route that takes an account email uses this rule.
const accountEmail = emailSchema.toLowerCase();

export const setUsernameSchema = z.object({ body: z.strictObject({ username: usernameSchema }) });

export const createUserSchema = z.object({
    body: z.object({
        email: accountEmail,
        password: passwordSchema,
        // App build 4 and earlier send a username at sign-up. Newer builds choose it after sign-up.
        username: usernameSchema.optional(),
        rememberMe: z.boolean().optional(),
    }),
});

export const loginSchema = z.object({
    body: z.object({
        email: accountEmail,
        password: loginPasswordSchema,
        rememberMe: z.boolean().optional(),
    }),
});

export const googleLoginSchema = z.object({
    body: z.object({
        idToken: z.string().min(1).max(8192),
        password: loginPasswordSchema.optional(),
        rememberMe: z.boolean().optional(),
    }),
});

export const appleLoginSchema = z.object({
    body: z.object({
        authorizationCode: z.string().min(1).max(8192),
        nonce: z.string().uuid(),
        rememberMe: z.boolean().optional(),
    }),
});

export const appleNotificationSchema = z.object({
    body: z.object({ payload: z.string().min(1).max(16384) }),
});

const refreshTokenBodySchema = z.object({
    body: z
        .object({
            refreshToken: z.string().uuid().optional(),
        })
        .optional(),
});

export const refreshSchema = refreshTokenBodySchema;
export const logoutSchema = z.object({
    body: z.object({ refreshToken: z.string().uuid().optional(), allDevices: z.boolean().optional() }).optional(),
});

const codeSchema = z.string().regex(/^\d{6}$/, 'Code must contain six digits');

export const emailAddressSchema = z.object({
    body: z.object({ email: accountEmail }),
});

export const emailOtpSchema = z.object({
    body: z.object({ email: accountEmail, code: codeSchema }),
});

export const passwordResetSchema = z.object({
    body: z.object({
        email: accountEmail,
        code: codeSchema,
        password: passwordSchema,
    }),
});
