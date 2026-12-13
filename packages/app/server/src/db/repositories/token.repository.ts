import prisma from '../prisma.js';
import { nextRefreshToken, refreshTokenRowId } from '../../util/refresh-token.util.js';
import { withLockedUser } from './user.repository.js';

const get = async (refreshToken: string) =>
    prisma.refreshToken.findUnique({
        where: { id: refreshTokenRowId(refreshToken) },
    });

// `appVersion` is the version that the refresh request reports. Without one, the session keeps its last version.
export const rotate = async (
    refreshToken: string,
    expiresAt: Date,
    expectedUserId?: string,
    appVersion?: string | null,
) => {
    const id = refreshTokenRowId(refreshToken);
    const initial = await get(refreshToken);
    if (!initial || (expectedUserId && initial.userId !== expectedUserId)) return null;
    return withLockedUser(initial.userId, async (user, tx) => {
        const now = new Date();
        const token = await tx.refreshToken.findUnique({ where: { id } });
        if (!user || !token || token.expiresAt <= now) return null;
        const next = nextRefreshToken(refreshToken);
        if (token.rotatedAt) {
            // A lost response can retry briefly, but cannot extend the grace or rotate twice.
            const replacement =
                token.replacementId === refreshTokenRowId(next) && now.getTime() - token.rotatedAt.getTime() <= 30_000
                    ? await tx.refreshToken.findUnique({ where: { id: token.replacementId } })
                    : null;
            if (replacement?.userId === user.id && !replacement.rotatedAt && replacement.expiresAt > now) {
                return { user, token: replacement, refreshToken: next };
            }
            // Any other use of an old token can come from a copy that an attacker has. End the session for all copies.
            await tx.refreshToken.deleteMany({ where: { userId: user.id, sessionId: token.sessionId } });
            return null;
        }
        const replacement = await tx.refreshToken.create({
            data: {
                id: refreshTokenRowId(next),
                userId: user.id,
                sessionId: token.sessionId,
                expiresAt,
                appVersion: appVersion ?? token.appVersion,
            },
        });
        await tx.refreshToken.update({ where: { id }, data: { rotatedAt: now, replacementId: replacement.id } });
        return { user, token: replacement, refreshToken: next };
    });
};

// Saves the app version that a device session reports when the app starts.
export const reportAppVersion = async (userId: string, sessionId: string, appVersion: string | null) => {
    if (!appVersion) return;
    await prisma.refreshToken.updateMany({ where: { userId, sessionId, rotatedAt: null }, data: { appVersion } });
};

export const revokeSession = async (
    access: { id: string; sessionVersion: number; sessionId: string } | null,
    refreshId?: string,
    expectedUserId?: string,
    allDevices = false,
) => {
    const initial = refreshId ? await get(refreshId) : null;
    const userId = access?.id || initial?.userId;
    if (!userId) return null;
    if (expectedUserId && expectedUserId !== userId) throw Object.assign(new Error('Account changed'), { status: 401 });
    return withLockedUser(userId, async (user, tx) => {
        if (!user) return null;
        const refresh = refreshId
            ? await tx.refreshToken.findUnique({ where: { id: refreshTokenRowId(refreshId) } })
            : null;
        const validRefresh = refresh?.userId === userId && refresh.expiresAt > new Date();
        const sessionId =
            access?.sessionVersion === user.sessionVersion ? access.sessionId : validRefresh ? refresh.sessionId : null;
        if (!sessionId) return null;
        const active = await tx.refreshToken.findFirst({
            where: { userId, sessionId, rotatedAt: null, expiresAt: { gt: new Date() } },
        });
        if (!active) return null;
        if (allDevices) {
            const revoked = await tx.user.update({ where: { id: userId }, data: { sessionVersion: { increment: 1 } } });
            await tx.refreshToken.deleteMany({ where: { userId } });
            return { userId, sessionVersion: revoked.sessionVersion, sessionId: null };
        }
        await tx.refreshToken.deleteMany({ where: { userId, sessionId } });
        return { userId, sessionVersion: user.sessionVersion, sessionId };
    });
};

export const deleteExpired = async () => {
    const { count } = await prisma.refreshToken.deleteMany({
        where: {
            expiresAt: { lt: new Date() },
        },
    });
    return count;
};
