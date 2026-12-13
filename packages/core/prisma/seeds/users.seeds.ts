import { PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';

// Seed accounts skip the username step. The key matches the server's case-insensitive username key.
const withUsername = (username: string) => ({
    username,
    usernameKey: createHash('sha256').update(username.toLowerCase()).digest('hex'),
});

export const seedUsers = async (prisma: PrismaClient) => {
    // The hash of "password123" in the format of the server's password util.
    const password =
        'scrypt-v1$c5630067fef4217172f9bcc7c80c3ca2$96241d18cbd122b115649b2d26e9675ecc798b5daa26e05a997036de5bfbf921000ef8ab04f461040619075e504bdd479b09ce5cf4a5cb9c59a319a7f99a520e';
    const emailVerifiedAt = new Date();

    await prisma.user.upsert({
        where: { email: 'admin@example.com' },
        update: {
            ...withUsername('admin'),
            tier: 'PREMIUM',
            emailVerifiedAt,
        },
        create: {
            email: 'admin@example.com',
            ...withUsername('admin'),
            password: password,
            tier: 'PREMIUM',
            emailVerifiedAt,
        },
    });

    await prisma.user.upsert({
        where: { email: 'alice@example.com' },
        update: {
            ...withUsername('alice'),
            tier: 'PREMIUM',
            emailVerifiedAt,
        },
        create: {
            email: 'alice@example.com',
            ...withUsername('alice'),
            password: password,
            tier: 'PREMIUM',
            emailVerifiedAt,
        },
    });

    await prisma.user.upsert({
        where: { email: 'joe@example.com' },
        update: {
            ...withUsername('joe'),
            tier: 'BASIC',
            emailVerifiedAt,
        },
        create: {
            email: 'joe@example.com',
            ...withUsername('joe'),
            password: password,
            tier: 'BASIC',
            emailVerifiedAt,
        },
    });
};
