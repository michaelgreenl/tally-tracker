import { CREATED, UNAUTHORIZED, NOT_FOUND, UNPROCESSABLE_ENTITY, CONFLICT, REQUEST_FAILED_MESSAGE } from '@tally/core';
import * as userRepository from '../../db/repositories/user.repository.js';
import { getSharedParticipantIds } from '../../db/repositories/counter.repository.js';
import * as tokenRepository from '../../db/repositories/token.repository.js';
import {
    accessCookieConfig,
    shortAccessCookieConfig,
    refreshCookieConfig,
    clearCookieConfig,
} from '../../config/cookie.config.js';
import { captureServerError } from '../../monitoring/sentry.js';
import { issueEmailOtp } from '../../services/email-otp.service.js';
import { appVersionOf } from '../../util/app-version.util.js';
import jwt from '../../util/jwt.util.js';
import { hashPassword, verifyPassword } from '../../util/password.util.js';
import { Prisma } from '@prisma/client';

import type { Request, Response } from 'express';
import type { ApiResponse, AuthResponse, ClientUser, SignInMethods } from '@tally/core';
import type { AuthRequest, RefreshRequest } from '@tally/core';
import type { User } from '@prisma/client';
import type { Server } from 'socket.io';

const REFRESH_TOKEN_TTL = 30 * 24 * 60 * 60 * 1000; // 30d
// Unknown accounts still pay the password-hashing cost.
const DUMMY_PASSWORD_HASH = `scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(128)}`;

const toClientUser = (user: Pick<User, 'id' | 'email' | 'username' | 'tier' | 'emailVerifiedAt'>): ClientUser => ({
    id: user.id,
    email: user.email,
    username: user.username,
    tier: user.tier,
    emailVerified: Boolean(user.emailVerifiedAt),
});

export const usernameAvailability = async (req: Request, res: Response<ApiResponse<{ available: boolean }>>) => {
    const available = await userRepository.isUsernameAvailable(req.body.username);
    res.json({ success: true, data: { available } });
};

export const setUsername = async (req: Request, res: Response<AuthResponse>) => {
    try {
        const user = await userRepository.setUsername(req.user!.id, req.body.username);
        if (!user) return res.status(UNAUTHORIZED).json({ success: false, message: 'Sign in again' });
        const participants = await getSharedParticipantIds(user.id);
        (req.app.get('io') as Server | undefined)?.to(participants).emit('counters-changed');
        return res.json({ success: true, data: { user: toClientUser(user) } });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return res.status(CONFLICT).json({ success: false, message: 'That username is taken.' });
        }
        throw error;
    }
};

// Access token is validated by the jwt middleware before reaching here.
// Just look up the user and return their data.
export const checkAuth = async (req: Request, res: Response<AuthResponse>) => {
    const userId = req.user?.id;

    if (!userId) {
        return res.status(UNAUTHORIZED).json({ success: false, message: 'Not authenticated' });
    }

    const user = await userRepository.getUserById(userId);
    if (!user) {
        return res.status(NOT_FOUND).json({ success: false, message: REQUEST_FAILED_MESSAGE });
    }
    // The app calls this when it starts, so an updated app reports its new version here.
    await tokenRepository.reportAppVersion(userId, req.user!.sessionId, appVersionOf(req));

    res.json({
        success: true,
        data: { user: toClientUser(user) },
    });
};

export const signInMethods = async (req: Request, res: Response<ApiResponse<SignInMethods>>) => {
    const methods = await userRepository.getSignInMethods(req.user!.id);
    if (!methods) return res.status(UNAUTHORIZED).json({ success: false, message: 'Sign in again' });
    res.json({ success: true, data: methods });
};

const sanitizeEmail = (email: string): string => {
    return email.trim().toLowerCase();
};

export const post = async (
    req: Request<Record<string, never>, AuthResponse, AuthRequest & { username?: string }>,
    res: Response<AuthResponse>,
) => {
    try {
        const { email, password, username, rememberMe } = req.body;

        const sanitizedEmail = sanitizeEmail(email);

        const hash = await hashPassword(password);
        // New accounts choose a username after sign-up, like Google and Apple accounts. Build 4 still sends one here.
        const user = await userRepository.createUser({ email: sanitizedEmail, password: hash, username });
        void issueEmailOtp(user, 'EMAIL_VERIFICATION').catch((error: unknown) => {
            captureServerError(error, { req, source: 'user.post.emailVerification' });
        });

        // Sign the new account in. Login does not require a verified email; sharing, joining, and billing do.
        res.status(CREATED);
        await sendSession(user, rememberMe, res);
    } catch (error: unknown) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            if (req.body.username && !(await userRepository.isUsernameAvailable(req.body.username))) {
                return res.status(CONFLICT).json({ success: false, message: 'That username is taken.' });
            }
            // P2002 = unique constraint violation
            res.status(UNPROCESSABLE_ENTITY).json({
                success: false,
                message: 'Account is already in use.',
            });
        } else {
            throw error;
        }
    }
};

// Returns tokens both as cookies (web) and in the response body (native).
// See: docs/diagrams/sequence/auth/login.md
export const login = async (
    req: Request<Record<string, never>, AuthResponse, AuthRequest>,
    res: Response<AuthResponse>,
) => {
    const { email, password, rememberMe } = req.body;

    const sanitizedEmail = sanitizeEmail(email);
    const user = await userRepository.getUserByEmail(sanitizedEmail);

    const match = await verifyPassword(password, user?.password ?? DUMMY_PASSWORD_HASH);
    if (!user?.password || !match) {
        return res.status(UNAUTHORIZED).json({ success: false, message: 'Wrong email or password' });
    }

    return sendSession(user, rememberMe, res);
};

export const sendSession = async (user: User, rememberMe: boolean | undefined, res: Response<AuthResponse>) => {
    const credentials = await userRepository.withLockedUser(user.id, async (current, tx) => {
        if (
            !current ||
            current.password !== user.password ||
            current.googleSubject !== user.googleSubject ||
            current.appleSubject !== user.appleSubject ||
            current.sessionVersion !== user.sessionVersion
        )
            return null;
        // Even a non-remembered login needs its own revocable session. Its refresh secret stays on the server.
        const token = await tx.refreshToken.create({
            data: {
                userId: user.id,
                expiresAt: new Date(Date.now() + (rememberMe ? REFRESH_TOKEN_TTL : 24 * 60 * 60 * 1000)),
                appVersion: appVersionOf(res.req),
            },
        });
        const accessToken = jwt.sign(
            {
                id: current.id,
                sessionVersion: current.sessionVersion,
                sessionId: token.sessionId,
            },
            // A remembered session gets the default lifetime, the same as a refreshed token.
            rememberMe ? undefined : '1d',
        );
        return { user: toClientUser(current), accessToken, refreshToken: rememberMe ? token.id : undefined };
    });
    if (!credentials) return res.status(UNAUTHORIZED).json({ success: false, message: 'Sign in again' });
    const { accessToken, refreshToken } = credentials;

    if (rememberMe) {
        res.cookie('access_token', accessToken, shortAccessCookieConfig);
        res.cookie('refresh_token', refreshToken, refreshCookieConfig);
    } else {
        res.cookie('access_token', accessToken, accessCookieConfig);
        res.clearCookie('refresh_token', clearCookieConfig);
    }

    res.json({ success: true, data: credentials });
};

// See: docs/diagrams/sequence/auth/token-refresh.md
export const refresh = async (
    req: Request<Record<string, never>, AuthResponse, RefreshRequest>,
    res: Response<AuthResponse>,
) => {
    // Web sends refresh token via cookie, native sends it in the body
    const refreshTokenId = req.body?.refreshToken || req.cookies?.refresh_token;

    if (!refreshTokenId) {
        return res.status(UNAUTHORIZED).json({ success: false, message: 'No refresh token provided' });
    }

    const rotated = await tokenRepository.rotate(
        refreshTokenId,
        new Date(Date.now() + REFRESH_TOKEN_TTL),
        req.get('X-Account-Id'),
        appVersionOf(req),
    );
    if (!rotated) {
        return res.status(UNAUTHORIZED).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    const { user, token: newTokenRecord } = rotated;
    const accessToken = jwt.sign({
        id: user.id,
        sessionVersion: user.sessionVersion,
        sessionId: newTokenRecord.sessionId,
    });

    res.cookie('access_token', accessToken, shortAccessCookieConfig);
    res.cookie('refresh_token', newTokenRecord.id, refreshCookieConfig);

    res.json({
        success: true,
        data: { accessToken, refreshToken: newTokenRecord.id },
    });
};

// Accept either credential. Non-remembered web sessions have no refresh cookie.
export const logout = async (req: Request, res: Response<AuthResponse>) => {
    try {
        const refreshTokenId = req.body?.refreshToken || req.cookies?.refresh_token;
        const token = req.headers.authorization?.startsWith('Bearer ')
            ? req.headers.authorization.slice(7)
            : req.cookies?.access_token;
        let access: { id: string; sessionVersion: number; sessionId: string } | null = null;
        if (token) {
            try {
                const decoded = jwt.verify(token);
                if (
                    typeof decoded !== 'string' &&
                    typeof decoded.id === 'string' &&
                    typeof decoded.sessionVersion === 'number' &&
                    typeof decoded.sessionId === 'string'
                ) {
                    access = { id: decoded.id, sessionVersion: decoded.sessionVersion, sessionId: decoded.sessionId };
                }
            } catch {
                /* A valid refresh token can still revoke an expired access session. */
            }
        }
        const revoked = await tokenRepository.revokeSession(
            access,
            refreshTokenId,
            req.get('X-Account-Id'),
            req.body?.allDevices === true,
        );
        const io = req.app.get('io') as Server | undefined;
        if (revoked && io) {
            const sockets = await io.in(revoked.userId).fetchSockets();
            for (const socket of sockets) {
                if (
                    revoked.sessionId
                        ? socket.data.sessionId === revoked.sessionId
                        : socket.data.sessionVersion < revoked.sessionVersion
                )
                    socket.disconnect(true);
            }
        }

        res.clearCookie('access_token', clearCookieConfig);
        res.clearCookie('refresh_token', clearCookieConfig);

        res.json({ success: true });
    } catch (error: unknown) {
        if (error instanceof Error && 'status' in error && error.status === UNAUTHORIZED) {
            return res.status(UNAUTHORIZED).json({ success: false, message: 'Account changed' });
        }
        throw error;
    }
};

export const remove = async (req: Request, res: Response<AuthResponse>) => {
    const userId = req.user?.id;

    if (typeof userId !== 'string') {
        return res.status(UNAUTHORIZED).json({ success: false, message: 'Not authenticated' });
    }

    const participants = await getSharedParticipantIds(userId);
    await userRepository.deleteAccount(userId);
    const io = req.app.get('io') as Server | undefined;
    io?.in(userId).disconnectSockets(true);
    io?.to(participants).emit('counters-changed');

    res.clearCookie('access_token', clearCookieConfig);
    res.clearCookie('refresh_token', clearCookieConfig);

    res.json({ success: true });
};
