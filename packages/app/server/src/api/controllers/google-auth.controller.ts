import { Prisma } from '@prisma/client';
import { verifyPassword } from '../../util/password.util.js';
import { CONFLICT, REQUEST_FAILED_MESSAGE, UNAUTHORIZED, UNPROCESSABLE_ENTITY } from '@tally/core';

import * as userRepository from '../../db/repositories/user.repository.js';
import { verifyGoogleToken } from '../../services/google-auth.service.js';
import { issueEmailOtp } from '../../services/email-otp.service.js';
import { captureServerError } from '../../monitoring/sentry.js';
import { sendSession } from './user.controller.js';

import type { NextFunction, Request, Response } from 'express';
import type { GoogleAuthResponse, GoogleLoginRequest } from '@tally/core';
import type { GoogleIdentity } from '../../services/google-auth.service.js';

export const verifyGoogle = async (req: Request, res: Response<GoogleAuthResponse>, next: NextFunction) => {
    if (!process.env.GOOGLE_WEB_CLIENT_ID) {
        return res.status(503).json({ success: false, message: 'Google sign-in is unavailable.' });
    }
    if (!req.is('application/json')) {
        return res.status(UNPROCESSABLE_ENTITY).json({ success: false, message: REQUEST_FAILED_MESSAGE });
    }
    try {
        const identity = await verifyGoogleToken(req.body.idToken);
        res.locals.googleIdentity = identity;
        // Rate-limit the verified account, never an email supplied by the client.
        req.body.email = identity.email;
    } catch {
        // A bad Google token is not an expired session. A 401 signs out a user who connects Google in Settings.
        return res.status(UNPROCESSABLE_ENTITY).json({ success: false, message: 'Google sign-in failed' });
    }
    return next();
};

export const connectGoogle = async (req: Request, res: Response) => {
    const identity = res.locals.googleIdentity as GoogleIdentity;
    try {
        const current = await userRepository.getUserByEmail(req.user!.email);
        if (!current || current.id !== req.user!.id || current.sessionVersion !== req.user!.sessionVersion) {
            return res.status(UNAUTHORIZED).json({ success: false, message: 'Sign in again' });
        }
        if (current.googleSubject && current.googleSubject !== identity.subject) {
            return res.status(CONFLICT).json({ success: false, message: 'Google is already connected' });
        }
        const linked = await userRepository.linkGoogle(current, identity, req.user!.sessionId);
        if (!linked) return res.status(UNAUTHORIZED).json({ success: false, message: 'Sign in again' });
        return res.json({ success: true });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return res.status(CONFLICT).json({ success: false, message: 'Google account already in use' });
        }
        throw error;
    }
};

export const googleLogin = async (
    req: Request<Record<string, never>, GoogleAuthResponse, GoogleLoginRequest>,
    res: Response<GoogleAuthResponse>,
) => {
    const identity = res.locals.googleIdentity as GoogleIdentity;
    const { password, rememberMe } = req.body;
    try {
        let user = await userRepository.getUserByGoogleSubject(identity.subject);
        if (!user) {
            const existing = await userRepository.getUserByEmail(identity.email);
            if (existing) {
                if (!existing.password || existing.googleSubject) {
                    return res.status(CONFLICT).json({ success: false, message: 'Use your usual sign-in' });
                }
                if (!password) {
                    return res.status(CONFLICT).json({
                        success: false,
                        code: 'GOOGLE_LINK_REQUIRED',
                        message: 'Enter your Tally password to connect Google.',
                    });
                }
                if (!(await verifyPassword(password, existing.password))) {
                    return res.status(UNAUTHORIZED).json({ success: false, message: 'Password is incorrect.' });
                }
                user = await userRepository.linkGoogle(existing, identity);
                if (!user) {
                    return res.status(UNAUTHORIZED).json({ success: false, message: 'Sign in again' });
                }
            } else {
                user = await userRepository.createGoogleUser(identity.subject, identity.email, identity.emailVerified);
                if (!user.emailVerifiedAt) {
                    void issueEmailOtp(user, 'EMAIL_VERIFICATION').catch((error: unknown) => {
                        captureServerError(error, { req, source: 'googleLogin.emailVerification' });
                    });
                }
            }
        }
        return sendSession(user, rememberMe, res);
    } catch (error: unknown) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            // A concurrent sign-in may have created this identity. Never resolve an email conflict by linking it.
            const user = await userRepository.getUserByGoogleSubject(identity.subject);
            if (user) return sendSession(user, rememberMe, res);
            return res.status(CONFLICT).json({ success: false, message: 'Sign in again' });
        }
        throw error;
    }
};
