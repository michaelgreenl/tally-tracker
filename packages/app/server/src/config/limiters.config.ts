import 'dotenv/config';
import rateLimit from 'express-rate-limit';
import { OK, REQUEST_FAILED_MESSAGE } from '@tally/core';
import { loginRateLimitStore } from '../db/login-rate-limit.store.js';
import { REQUEST_MESSAGE } from '../api/controllers/email-auth.controller.js';

import { Request } from 'express';

const skip = (_req: Request) => process.env.NODE_ENV === 'development';

export const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1500,
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    skip,
});

export const emailAuthLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: { success: false, message: 'Too many attempts' },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (_req: Request) => process.env.NODE_ENV !== 'production',
});

const loginOptions = {
    windowMs: 15 * 60 * 1000,
    message: { success: false, message: 'Too many attempts' },
    standardHeaders: true,
    legacyHeaders: false,
    skip: (_req: Request) => process.env.NODE_ENV !== 'production',
};

export const loginIpLimiter = rateLimit({
    ...loginOptions,
    limit: 30,
    store: loginRateLimitStore('login-ip'),
});

// Code requests for one address, from any IP. Past the limit no code goes out, but the answer stays the same:
// it shows no account, and the person can still use the newest code in their inbox.
export const emailCodeLimiter = rateLimit({
    ...loginOptions,
    limit: 3,
    keyGenerator: (req) => String(req.body.email).trim().toLowerCase(),
    store: loginRateLimitStore('email-code'),
    statusCode: OK,
    message: { success: true, message: REQUEST_MESSAGE },
});

// History saves of one account: far more than a person makes in 15 minutes. Past the limit, the app shows
// its usual message for a failed save.
export const historyEditLimiter = rateLimit({
    ...loginOptions,
    limit: 100,
    keyGenerator: (req) => req.user!.id,
    store: loginRateLimitStore('history-edit'),
    message: { success: false, message: REQUEST_FAILED_MESSAGE },
});

export const loginAccountLimiter = rateLimit({
    ...loginOptions,
    limit: 10,
    keyGenerator: (req) => req.body.email,
    store: loginRateLimitStore('login-account'),
});
