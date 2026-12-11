import { OK, SERVER_ERROR, UNPROCESSABLE_ENTITY } from '@tally/core';
import { hashPassword, verifyPassword } from '../../util/password.util.js';

import * as emailOtpRepository from '../../db/repositories/email-otp.repository.js';
import * as userRepository from '../../db/repositories/user.repository.js';
import { captureServerError } from '../../monitoring/sentry.js';
import { digestEmailOtp, issueEmailOtp, OTP_TTL_MS } from '../../services/email-otp.service.js';
import { loginRateLimitStore } from '../../db/login-rate-limit.store.js';

import type { AuthResponse, EmailAddressRequest, EmailOtpRequest, PasswordResetRequest } from '@tally/core';
import type { Options } from 'express-rate-limit';
import type { Request, Response } from 'express';

export const REQUEST_MESSAGE = 'Check your email';
const INVALID_CODE_MESSAGE = 'Wrong or expired code';
const REUSED_PASSWORD_MESSAGE = 'Use a new password';
const normalizeEmail = (email: string) => email.trim().toLowerCase();

// Codes that go out to one account for one purpose, from any IP. Past the limit no code goes out, but the
// answer stays the same, so it shows no account. The window is the life of a code, so the newest code
// works until more codes can go out.
const CODE_LIMIT = 3;
const sentCodes = loginRateLimitStore('email-code');
sentCodes.init?.({ windowMs: OTP_TTL_MS } as Options);

const requestCode = async (
    req: Request<Record<string, never>, AuthResponse, EmailAddressRequest>,
    res: Response<AuthResponse>,
    purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET',
) => {
    try {
        const user = await userRepository.getUserByEmail(normalizeEmail(req.body.email));
        const shouldSend = user && (purpose !== 'EMAIL_VERIFICATION' || !user.emailVerifiedAt);

        if (shouldSend) {
            // The count runs after the answer, so the time of the answer shows no account either.
            void (async () => {
                const limited = process.env.NODE_ENV === 'production';
                if (limited && (await sentCodes.increment(`${purpose}:${user.id}`)).totalHits > CODE_LIMIT) return;
                await issueEmailOtp(user, purpose);
            })().catch((error: unknown) => {
                captureServerError(error, { req, source: `emailAuth.request.${purpose}` });
            });
        }

        return res.status(OK).json({ success: true, message: REQUEST_MESSAGE });
    } catch (error: unknown) {
        captureServerError(error, { req, source: `emailAuth.request.${purpose}` });
        return res.status(OK).json({ success: true, message: REQUEST_MESSAGE });
    }
};

export const requestEmailVerification = (
    req: Request<Record<string, never>, AuthResponse, EmailAddressRequest>,
    res: Response<AuthResponse>,
) => requestCode(req, res, 'EMAIL_VERIFICATION');

export const requestPasswordReset = (
    req: Request<Record<string, never>, AuthResponse, EmailAddressRequest>,
    res: Response<AuthResponse>,
) => requestCode(req, res, 'PASSWORD_RESET');

const verifyCode = async (
    req: Request<Record<string, never>, AuthResponse, EmailOtpRequest>,
    res: Response<AuthResponse>,
    purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET',
) => {
    try {
        const user = await userRepository.getUserByEmail(normalizeEmail(req.body.email));
        if (!user) {
            return res.status(UNPROCESSABLE_ENTITY).json({ success: false, message: INVALID_CODE_MESSAGE });
        }

        const digest = digestEmailOtp(user.id, purpose, req.body.code);
        const verified = await (purpose === 'EMAIL_VERIFICATION'
            ? emailOtpRepository.verifyEmail(user.id, digest)
            : emailOtpRepository.verifyPasswordResetCode(user.id, digest));
        if (!verified) {
            return res.status(UNPROCESSABLE_ENTITY).json({ success: false, message: INVALID_CODE_MESSAGE });
        }

        return res.status(OK).json({ success: true });
    } catch (error: unknown) {
        captureServerError(error, { req, source: `emailAuth.verify.${purpose}` });
        return res.status(SERVER_ERROR).json({ success: false, message: 'Code verification failed.' });
    }
};

export const verifyEmail = (
    req: Request<Record<string, never>, AuthResponse, EmailOtpRequest>,
    res: Response<AuthResponse>,
) => verifyCode(req, res, 'EMAIL_VERIFICATION');

export const verifyPasswordResetCode = (
    req: Request<Record<string, never>, AuthResponse, EmailOtpRequest>,
    res: Response<AuthResponse>,
) => verifyCode(req, res, 'PASSWORD_RESET');

export const resetPassword = async (
    req: Request<Record<string, never>, AuthResponse, PasswordResetRequest>,
    res: Response<AuthResponse>,
) => {
    try {
        const user = await userRepository.getUserByEmail(normalizeEmail(req.body.email));
        if (!user) {
            return res.status(UNPROCESSABLE_ENTITY).json({ success: false, message: INVALID_CODE_MESSAGE });
        }

        const digest = digestEmailOtp(user.id, 'PASSWORD_RESET', req.body.code);
        // A wrong code costs no password hashing. It counts as one wrong guess.
        if (!(await emailOtpRepository.verifyPasswordResetCode(user.id, digest))) {
            return res.status(UNPROCESSABLE_ENTITY).json({ success: false, message: INVALID_CODE_MESSAGE });
        }
        const [reusesPassword, password] = await Promise.all([
            user.password ? verifyPassword(req.body.password, user.password) : false,
            hashPassword(req.body.password),
        ]);
        const reset = await emailOtpRepository.resetPassword(user.id, digest, password, reusesPassword);
        if (reset === 'INVALID_CODE') {
            return res.status(UNPROCESSABLE_ENTITY).json({ success: false, message: INVALID_CODE_MESSAGE });
        }
        if (reset === 'REUSED_PASSWORD') {
            return res.status(UNPROCESSABLE_ENTITY).json({ success: false, message: REUSED_PASSWORD_MESSAGE });
        }

        const io = req.app.get('io');
        io?.in(user.id).disconnectSockets(true);
        return res.status(OK).json({ success: true });
    } catch (error: unknown) {
        captureServerError(error, { req, source: 'emailAuth.resetPassword' });
        return res.status(SERVER_ERROR).json({ success: false, message: 'Password reset failed.' });
    }
};
