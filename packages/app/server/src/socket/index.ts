/**
 * Each user joins a room keyed by their own userId. The server targets specific
 * participants when broadcasting, rather than using counter-scoped rooms.
 * This avoids room management complexity and prevents data leaking to unauthorized users.
 */

import { Server } from 'socket.io';
import { parse as parseCookie } from 'cookie';
import { socketCorsOpts } from '../config/cors.config.js';
import * as userRepository from '../db/repositories/user.repository.js';
import jsonwebtoken from 'jsonwebtoken';
import jwtUtil from '../util/jwt.util.js';
import { schedulePresence } from './presence.js';

import { Server as HttpServer } from 'http';
import type { Socket } from 'socket.io';

const ACCESS_TOKEN_COOKIE = 'access_token';
const REFRESH_TOKEN_COOKIE = 'refresh_token';
const AUTH_ERROR = 'Not authenticated';
const INVALID_TOKEN_ERROR = 'Invalid token';
// The app connects again after these two answers: at once after a session check for an expired token, and after
// growing delays for a database failure. It does not try again after other refusals.
const EXPIRED_TOKEN_ERROR = 'Expired token';
const RETRY_ERROR = 'Try again';

type SocketAuthPayload = {
    token?: unknown;
    userId?: unknown;
};

const getHeaderValue = (value: string | string[] | undefined) => {
    if (Array.isArray(value)) return value[0];

    return value;
};

const getCookieToken = (cookieHeader: string | undefined, name = ACCESS_TOKEN_COOKIE) => {
    if (!cookieHeader) return undefined;

    const token = parseCookie(cookieHeader)[name];
    return token || undefined;
};

const getBearerToken = (authorizationHeader: string | undefined) => {
    if (!authorizationHeader?.startsWith('Bearer ')) return undefined;

    const token = authorizationHeader.slice('Bearer '.length).trim();
    return token || undefined;
};

const getAuthToken = (socket: Socket) => {
    const auth = socket.handshake.auth as SocketAuthPayload | undefined;
    if (typeof auth?.token === 'string' && auth.token) return auth.token;
    const bearerToken = getBearerToken(getHeaderValue(socket.handshake.headers.authorization));
    if (bearerToken) return bearerToken;
    return getCookieToken(getHeaderValue(socket.handshake.headers.cookie));
};

const getVerifiedUserId = async (token: string) => {
    const decoded = jwtUtil.verify(token);
    // A database failure does not prove that the token is bad.
    const user = await userRepository.getUserAuthById(decoded.id, decoded.sessionId).catch(() => {
        throw new Error(RETRY_ERROR);
    });
    if (!user || user.sessionVersion !== decoded.sessionVersion) throw new Error(INVALID_TOKEN_ERROR);

    return {
        userId: decoded.id,
        sessionVersion: decoded.sessionVersion,
        sessionId: decoded.sessionId,
        expiresAt: decoded.exp * 1000,
    };
};

const authenticateSocket = async (socket: Socket, next: (error?: Error) => void) => {
    const token = getAuthToken(socket);

    if (!token) {
        // A browser drops the access cookie when its token expires, and keeps the refresh cookie.
        const refreshCookie = getCookieToken(getHeaderValue(socket.handshake.headers.cookie), REFRESH_TOKEN_COOKIE);
        return next(new Error(refreshCookie ? EXPIRED_TOKEN_ERROR : AUTH_ERROR));
    }

    try {
        const verified = await getVerifiedUserId(token);
        const expectedUserId = (socket.handshake.auth as SocketAuthPayload)?.userId;
        if (expectedUserId && expectedUserId !== verified.userId) throw new Error(INVALID_TOKEN_ERROR);
        Object.assign(socket.data, verified);
        return next();
    } catch (error) {
        if (error instanceof jsonwebtoken.TokenExpiredError) return next(new Error(EXPIRED_TOKEN_ERROR));
        const retry = error instanceof Error && error.message === RETRY_ERROR;
        return next(new Error(retry ? RETRY_ERROR : INVALID_TOKEN_ERROR));
    }
};

const initializeIO = (httpServer: HttpServer) => {
    const io = new Server(httpServer, {
        cors: socketCorsOpts,
    });

    io.use(authenticateSocket);

    io.on('connection', (socket) => {
        const userId = socket.data.userId as string;
        // Room admission and revocation use the same lock; a late handshake cannot rejoin after logout.
        void userRepository
            .withLockedUser(userId, async (user, tx) => {
                if (
                    !socket.connected ||
                    !user ||
                    user.sessionVersion !== socket.data.sessionVersion ||
                    socket.data.expiresAt <= Date.now() ||
                    !(await userRepository.getUserAuthById(userId, socket.data.sessionId, tx))
                ) {
                    socket.disconnect(true);
                    return;
                }
                await socket.join(userId);
                socket.data.active = false;
                const changed = () => schedulePresence(io, userId);
                socket.on('presence', (active: unknown) => {
                    if (typeof active !== 'boolean' || socket.data.active === active) return;
                    socket.data.active = active;
                    changed();
                });
                socket.once('disconnect', () => {
                    if (socket.data.active) changed();
                });
                socket.emit('session-ready');
                const expiry = setTimeout(() => socket.disconnect(true), socket.data.expiresAt - Date.now());
                expiry.unref();
                socket.once('disconnect', () => clearTimeout(expiry));
            })
            .catch(() => socket.disconnect(true));
    });

    return io;
};

export default initializeIO;
