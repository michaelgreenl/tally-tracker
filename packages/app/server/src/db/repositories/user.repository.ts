import prisma from '../prisma.js';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { User } from '@prisma/client';
import { revokeAppleToken } from '../../services/apple-auth.service.js';
import type { AppleIdentity } from '../../services/apple-auth.service.js';
import type { GoogleIdentity } from '../../services/google-auth.service.js';

type DbClient = typeof prisma | Prisma.TransactionClient;

// Login, refresh, logout, and socket admission share this lock and session version.
export const withLockedUser = <T>(
    userId: string,
    action: (user: User | null, tx: Prisma.TransactionClient) => Promise<T>,
) =>
    prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
        const user = withCurrentTier(await tx.user.findUnique({ where: { id: userId } }));
        return action(user, tx);
    });

const userSelectSchema = {
    id: true,
    email: true,
    username: true,
    tier: true,
    premiumExpiresAt: true,
    billingSandbox: true,
    emailVerifiedAt: true,
    createdAt: true,
    updatedAt: true,
};

// An expired cached grant cannot keep access when a webhook is delayed or missed.
const withCurrentTier = <T extends Pick<User, 'tier' | 'premiumExpiresAt' | 'billingSandbox'>>(
    user: T | null,
): T | null =>
    user?.tier === 'PREMIUM' &&
    ((user.premiumExpiresAt && user.premiumExpiresAt.getTime() <= Date.now()) ||
        (user.billingSandbox && process.env.REVENUECAT_ALLOW_SANDBOX !== 'true'))
        ? { ...user, tier: 'BASIC' }
        : user;

// A fixed-size key keeps long usernames within PostgreSQL's unique-index limit.
const usernameKey = (username: string) => createHash('sha256').update(username.toLowerCase()).digest('hex');

export const isUsernameAvailable = async (username: string) =>
    !(await prisma.user.findUnique({ where: { usernameKey: usernameKey(username) }, select: { id: true } }));

export const createUser = async ({
    email,
    password,
    username,
}: {
    email: string;
    password: string;
    username?: string;
}) =>
    prisma.user.create({
        data: { email, password, ...(username && { username, usernameKey: usernameKey(username) }) },
    });

export const setUsername = (userId: string, username: string) =>
    withLockedUser(userId, async (user, tx) => {
        if (!user) return null;
        if (user.username) return user;
        return tx.user.update({ where: { id: userId }, data: { username, usernameKey: usernameKey(username) } });
    });

// The Apple request can take 8 s, so this transaction gets more time than the default 5 s.
export const deleteAccount = async (userId: string) =>
    prisma.$transaction(
        async (tx) => {
            await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
            const user = await tx.user.findUnique({ where: { id: userId } });
            // Keep the account and encrypted token if Apple is unavailable, so deletion can be retried.
            if (user?.appleSubject && user.appleRefreshToken) {
                await revokeAppleToken(user.appleSubject, user.appleRefreshToken);
            }
            const idempotencyLogs = await tx.idempotencyLog.deleteMany({
                where: { userId },
            });

            const users = await tx.user.deleteMany({
                where: { id: userId },
            });

            return {
                deleted: users.count > 0,
                idempotencyLogsDeleted: idempotencyLogs.count,
            };
        },
        { timeout: 10_000 },
    );

export const getUserById = (userId: string) =>
    prisma.user
        .findUnique({
            where: {
                id: userId,
            },
            select: {
                ...userSelectSchema,
                sharedCounters: {
                    select: { status: true, counter: true },
                },
            },
        })
        .then(withCurrentTier);

export const getUserTierById = (userId: string, db: DbClient = prisma) =>
    db.user
        .findUnique({
            where: {
                id: userId,
            },
            select: {
                id: true,
                tier: true,
                premiumExpiresAt: true,
                billingSandbox: true,
            },
        })
        .then((user) => {
            const current = withCurrentTier(user);
            return current ? { id: current.id, tier: current.tier } : null;
        });

export const getUserByEmail = (email: string) =>
    prisma.user
        .findUnique({
            where: {
                email,
            },
        })
        .then(withCurrentTier);

export const getUserByGoogleSubject = (googleSubject: string) =>
    prisma.user.findUnique({ where: { googleSubject } }).then(withCurrentTier);

export const getUserByAppleSubject = (appleSubject: string) =>
    prisma.user.findUnique({ where: { appleSubject } }).then(withCurrentTier);

export const getSignInMethods = async (userId: string) => {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { googleSubject: true, appleSubject: true },
    });
    // After Apple consent ends, the account keeps its Apple ID. Only that Apple ID can connect or sign in.
    return user ? { google: Boolean(user.googleSubject), apple: Boolean(user.appleSubject) } : null;
};

export const createAppleUser = (identity: AppleIdentity & { email: string }) =>
    prisma.user.create({
        data: {
            email: identity.email,
            emailVerifiedAt: new Date(),
            appleSubject: identity.subject,
            appleRefreshToken: identity.refreshToken,
            appleCredentialUpdatedAt: identity.authenticatedAt,
        },
    });

export const saveAppleIdentity = (user: User, identity: AppleIdentity, sessionId?: string) =>
    withLockedUser(user.id, async (current, tx) => {
        if (
            !current ||
            current.sessionVersion !== user.sessionVersion ||
            current.password !== user.password ||
            current.appleSubject !== user.appleSubject ||
            (current.appleSubject && current.appleSubject !== identity.subject) ||
            (sessionId !== undefined && !(await getUserAuthById(user.id, sessionId, tx)))
        )
            return null;
        // Apple timestamps use seconds. Revocation wins ties with an in-flight authorization.
        if (
            current.appleCredentialUpdatedAt &&
            (current.appleRefreshToken
                ? current.appleCredentialUpdatedAt > identity.authenticatedAt
                : current.appleCredentialUpdatedAt >= identity.authenticatedAt)
        )
            return null;
        return tx.user.update({
            where: { id: user.id },
            data: {
                appleSubject: identity.subject,
                appleRefreshToken: identity.refreshToken,
                appleCredentialUpdatedAt: identity.authenticatedAt,
                emailVerifiedAt:
                    current.emailVerifiedAt ??
                    (current.email === identity.email && identity.emailVerified ? new Date() : null),
            },
        });
    });

export const revokeAppleIdentity = async (subject: string, eventTime: number) => {
    const user = await getUserByAppleSubject(subject);
    if (!user) return null;
    return withLockedUser(user.id, async (current, tx) => {
        if (
            !current ||
            current.appleSubject !== subject ||
            (current.appleCredentialUpdatedAt && current.appleCredentialUpdatedAt.getTime() > eventTime * 1000)
        )
            return null;
        const updated = await tx.user.update({
            where: { id: user.id },
            data: {
                appleRefreshToken: null,
                appleCredentialUpdatedAt: new Date(eventTime * 1000),
                ...(current.appleRefreshToken ? { sessionVersion: { increment: 1 } } : {}),
            },
        });
        if (!current.appleRefreshToken) return null;
        await tx.refreshToken.deleteMany({ where: { userId: user.id } });
        return updated;
    });
};

export const createGoogleUser = (googleSubject: string, email: string, emailVerified: boolean) =>
    prisma.user.create({
        data: { googleSubject, email, emailVerifiedAt: emailVerified ? new Date() : null },
    });

export const linkGoogle = (user: User, identity: GoogleIdentity, sessionId?: string) =>
    withLockedUser(user.id, async (current, tx) => {
        if (
            !current ||
            current.password !== user.password ||
            current.sessionVersion !== user.sessionVersion ||
            current.email !== user.email ||
            (current.googleSubject && current.googleSubject !== identity.subject) ||
            (sessionId !== undefined && !(await getUserAuthById(user.id, sessionId, tx)))
        )
            return null;
        return tx.user.update({
            where: { id: user.id },
            data: {
                googleSubject: identity.subject,
                emailVerifiedAt:
                    current.emailVerifiedAt ??
                    (current.email === identity.email && identity.emailVerified ? new Date() : null),
            },
        });
    });

export const updateBillingEntitlement = (
    userId: string,
    data: Pick<User, 'tier' | 'premiumExpiresAt' | 'billingSandbox'> & { billingCheckedAt: Date },
) =>
    prisma.user.updateMany({
        where: {
            id: userId,
            OR: [{ billingCheckedAt: null }, { billingCheckedAt: { lt: data.billingCheckedAt } }],
        },
        data,
    });

export const getUserAuthById = (userId: string, sessionId?: string, db: DbClient = prisma) =>
    db.user.findUnique({
        where: {
            id: userId,
            ...(sessionId === undefined
                ? {}
                : {
                      refreshTokens: { some: { sessionId, rotatedAt: null, expiresAt: { gt: new Date() } } },
                  }),
        },
        select: { id: true, email: true, sessionVersion: true, emailVerifiedAt: true },
    });
