import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { REQUEST_FAILED_MESSAGE } from '@tally/core';
import { loginRateLimitStore } from '../db/login-rate-limit.store.js';
import { readAccessToken } from '../util/access-token.util.js';
import jwtUtil from '../util/jwt.util.js';

import { Request } from 'express';

const skip = (_req: Request) => process.env.NODE_ENV === 'development';

// A signed-in request counts for its account, so people on one network do not share one limit. Other requests, and
// requests with a token that is not valid, count for their IP.
const accountOrIp = (req: Request) => {
    const token = readAccessToken(req);
    try {
        const payload = token && jwtUtil.verify(token);
        if (typeof payload === 'object' && typeof payload.id === 'string') return `user:${payload.id}`;
    } catch {
        // The IP key below applies.
    }
    return ipKeyGenerator(req.ip ?? '');
};

export const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    // Version 1.1.0 sends about 4 requests for each tap, and people behind one network share an IP.
    max: 6000,
    // No message: each app version shows its usual text for a failed request.
    message: { success: false },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: accountOrIp,
    skip,
});

// Sign-ups and code requests from one network, for example a home or a school. The email code controller also limits
// the codes that each account gets.
export const emailAuthLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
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
