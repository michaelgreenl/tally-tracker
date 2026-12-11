import { FORBIDDEN } from '@tally/core';
import type { RequestHandler } from 'express';

// The answer to a request that needs a verified email address. Share sends it too.
export const EMAIL_VERIFICATION_REQUIRED_BODY = {
    success: false,
    code: 'EMAIL_VERIFICATION_REQUIRED',
    message: 'Verify your email first',
} as const;

// Authentication loads this value from the database, not from a token or client profile.
export const verifiedEmail: RequestHandler = (req, res, next) => {
    if (!req.user?.emailVerifiedAt) {
        res.status(FORBIDDEN).json(EMAIL_VERIFICATION_REQUIRED_BODY);
        return;
    }
    next();
};
