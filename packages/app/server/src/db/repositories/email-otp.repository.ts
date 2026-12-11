import prisma from '../prisma.js';

import type { EmailOtpPurpose, Prisma } from '@prisma/client';

const MAX_ATTEMPTS = 5;

type PasswordResetResult = 'RESET' | 'INVALID_CODE' | 'REUSED_PASSWORD';

class ReusedPasswordError extends Error {}

export const issue = (userId: string, purpose: EmailOtpPurpose, digest: string, expiresAt: Date) => {
    const createdAt = new Date();

    return prisma.emailOtp.upsert({
        where: { userId_purpose: { userId, purpose } },
        create: { userId, purpose, digest, expiresAt },
        update: { digest, expiresAt, createdAt, consumedAt: null, attempts: 0 },
    });
};

const verifyCode = async (
    userId: string,
    purpose: EmailOtpPurpose,
    digest: string,
    onConsume?: (tx: Prisma.TransactionClient, now: Date) => Promise<unknown>,
) =>
    prisma.$transaction(async (tx) => {
        // Parallel guesses wait here. Each guess then sees the attempts of the guesses before it.
        await tx.$queryRaw`SELECT id FROM email_otps WHERE user_id = ${userId}::uuid FOR UPDATE`;
        const now = new Date();
        const activeCode = {
            userId,
            purpose,
            consumedAt: null,
            expiresAt: { gt: now },
            attempts: { lt: MAX_ATTEMPTS },
        } as const;
        const verified = await tx.emailOtp.updateMany({
            where: { ...activeCode, digest },
            // Check under a row lock, but keep reset codes usable until the password is saved.
            data: { consumedAt: onConsume ? now : null },
        });

        if (verified.count === 1) {
            await onConsume?.(tx, now);
            return true;
        }

        await tx.emailOtp.updateMany({
            where: activeCode,
            data: { attempts: { increment: 1 } },
        });
        return false;
    });

export const verifyEmail = (userId: string, digest: string) =>
    verifyCode(userId, 'EMAIL_VERIFICATION', digest, (tx, now) =>
        tx.user.update({
            where: { id: userId },
            data: { emailVerifiedAt: now },
        }),
    );

export const verifyPasswordResetCode = (userId: string, digest: string) => verifyCode(userId, 'PASSWORD_RESET', digest);

export const resetPassword = async (
    userId: string,
    digest: string,
    password: string,
    reusesPassword: boolean,
): Promise<PasswordResetResult> => {
    try {
        const reset = await verifyCode(userId, 'PASSWORD_RESET', digest, async (tx, now) => {
            if (reusesPassword) throw new ReusedPasswordError();

            await tx.user.update({
                where: { id: userId },
                data: { password, sessionVersion: { increment: 1 } },
            });
            await tx.refreshToken.deleteMany({ where: { userId } });
            // The code proves the address. A Google or Apple link that someone added before that proof goes away.
            await tx.user.updateMany({
                where: { id: userId, emailVerifiedAt: null },
                data: {
                    emailVerifiedAt: now,
                    googleSubject: null,
                    appleSubject: null,
                    appleRefreshToken: null,
                    appleCredentialUpdatedAt: null,
                },
            });
        });

        return reset ? 'RESET' : 'INVALID_CODE';
    } catch (error: unknown) {
        if (error instanceof ReusedPasswordError) return 'REUSED_PASSWORD';
        throw error;
    }
};
