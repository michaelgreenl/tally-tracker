import prisma from '../prisma.js';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import type { ShareStatusType, CounterTypeType as CounterType, CounterMember } from '@tally/core';

type DbClient = typeof prisma | Prisma.TransactionClient;

const serializeCounter = <T extends { count: Prisma.Decimal; increment: Prisma.Decimal; goal: Prisma.Decimal | null }>(
    counter: T,
): Omit<T, 'count' | 'increment' | 'goal'> & { count: number; increment: number; goal: number | null } => ({
    ...counter,
    count: Number(counter.count),
    increment: Number(counter.increment),
    goal: counter.goal === null ? null : Number(counter.goal),
});

export const post = async (
    {
        id,
        userId,
        title,
        count,
        color,
        metric,
        increment,
        goal,
    }: {
        id?: string; // Client-generated UUID for optimistic/offline creation
        userId: string;
        title: string;
        count?: number;
        color?: string;
        metric?: string | null;
        increment?: number;
        goal?: number | null;
    },
    db: DbClient = prisma,
) => {
    return db.counter
        .create({
            data: {
                id,
                userId,
                title,
                count,
                color,
                metric,
                increment,
                goal,
            },
        })
        .then(serializeCounter);
};

export const remove = async ({ counterId, userId }: { counterId: string; userId: string }, db: DbClient = prisma) => {
    const result = await db.counter.deleteMany({ where: { id: counterId, userId: userId } });

    return result.count > 0;
};

// Returns owned counters + counters shared with this user (ACCEPTED status)
export const getAllByUser = async (userId: string) =>
    prisma.counter
        .findMany({
            where: {
                OR: [
                    { userId: userId },
                    {
                        shares: {
                            some: {
                                userId: userId,
                                status: 'ACCEPTED' as ShareStatusType,
                            },
                        },
                    },
                ],
            },
            include: {
                shares: true,
                owner: {
                    select: { email: true, id: true },
                },
            },
            orderBy: {
                updatedAt: 'desc',
            },
        })
        .then((counters) => counters.map(serializeCounter));

// Authorization check: user must be the owner OR have an accepted share
export const getByIdOrShare = async (
    { counterId, userId }: { counterId: string; userId: string },
    db: DbClient = prisma,
) =>
    await db.counter
        .findFirst({
            where: {
                id: counterId,
                OR: [
                    { userId: userId },
                    {
                        shares: {
                            some: {
                                userId: userId,
                                status: 'ACCEPTED' as ShareStatusType,
                            },
                        },
                    },
                ],
            },
        })
        .then((counter) => counter && serializeCounter(counter));

export const share = async (input: { counterId: string; userId: string }, db: DbClient = prisma) => {
    const counter = await getByIdOrShare(input, db);
    if (!counter || counter.inviteCode) return counter;

    // A concurrent request must reuse the first link, not replace it.
    await db.counter.updateMany({
        where: { id: counter.id, inviteCode: null },
        data: { type: 'SHARED', inviteCode: randomUUID() },
    });
    return getByIdOrShare(input, db);
};

// Returns all user IDs that should receive socket broadcasts for this counter
export const getParticipants = async (counterId: string, db: DbClient = prisma) => {
    const counter = await db.counter.findUnique({
        where: { id: counterId },
        select: {
            userId: true,
            shares: {
                where: { status: 'ACCEPTED' as ShareStatusType },
                select: { userId: true },
            },
        },
    });

    if (!counter) return [];

    const ownerId = counter.userId;
    const sharedIds = counter.shares.map((s) => s.userId);

    return [ownerId, ...sharedIds];
};

export const getSharedParticipantIds = async (userId: string) => {
    const counters = await prisma.counter.findMany({
        where: {
            type: 'SHARED',
            OR: [{ userId }, { shares: { some: { userId, status: 'ACCEPTED' } } }],
        },
        select: { userId: true, shares: { where: { status: 'ACCEPTED' }, select: { userId: true } } },
    });
    return [
        ...new Set([
            userId,
            ...counters.flatMap((counter) => [counter.userId, ...counter.shares.map((share) => share.userId)]),
        ]),
    ];
};

export const getMembers = async (counterId: string, userId: string): Promise<CounterMember[] | null> => {
    const counter = await prisma.counter.findFirst({
        where: {
            id: counterId,
            type: 'SHARED',
            OR: [{ userId }, { shares: { some: { userId, status: 'ACCEPTED' } } }],
        },
        select: {
            owner: { select: { id: true, username: true } },
            shares: {
                where: { status: 'ACCEPTED' },
                orderBy: { createdAt: 'asc' },
                select: { user: { select: { id: true, username: true } } },
            },
            activity: true,
        },
    });
    if (!counter) return null;
    const actions = new Map(counter.activity.map((action) => [action.userId, action]));
    return [counter.owner, ...counter.shares.map((share) => share.user)].map((member) => {
        const action = actions.get(member.id);
        return {
            ...member,
            isOwner: member.id === counter.owner.id,
            lastAction: action ? { amount: Number(action.amount), at: action.at.toISOString() } : null,
        };
    });
};

export const put = async (
    {
        counterId,
        userId,
        data,
    }: {
        counterId: string;
        userId: string;
        data: Prisma.CounterUpdateInput;
    },
    db: DbClient = prisma,
) => {
    const counter = await getByIdOrShare({ counterId, userId }, db);

    if (!counter) return null;

    return db.counter
        .update({
            where: { id: counterId },
            data,
        })
        .then(serializeCounter);
};

export const increment = async (
    {
        counterId,
        userId,
        amount,
        at,
    }: {
        counterId: string;
        userId: string;
        amount: number;
        at?: Date;
    },
    db: DbClient = prisma,
) => {
    const counter = await getByIdOrShare({ counterId, userId }, db);

    if (!counter) return null;

    if (amount !== 0) {
        const now = new Date();
        // A device clock can be ahead. Never record a change in the future.
        await db.counterChange.create({ data: { counterId, userId, amount, at: at && at < now ? at : now } });
    }

    // Atomic increment avoids race conditions on concurrent shared counter updates
    return db.counter
        .update({
            where: { id: counterId },
            data: {
                count: {
                    increment: amount,
                },
            },
        })
        .then(serializeCounter);
};

export const join = (inviteCode: string, db: DbClient = prisma) =>
    db.counter
        .findFirst({
            where: {
                inviteCode,
                type: 'SHARED' as CounterType,
            },
            include: {
                shares: true,
            },
        })
        .then((counter) => counter && serializeCounter(counter));

export const countAcceptedJoinedSharesByUserId = (userId: string, db: DbClient = prisma) =>
    db.counterShare.count({
        where: {
            userId,
            status: 'ACCEPTED' as ShareStatusType,
        },
    });

export const createShare = (
    {
        counterId,
        userId,
        status,
    }: {
        counterId: string;
        userId: string;
        status: ShareStatusType;
    },
    db: DbClient = prisma,
) =>
    db.counterShare.create({
        data: {
            counterId,
            userId,
            status,
        },
    });

// Uses the compound unique (counterId, userId) to target the specific share record
export const updateShare = (
    {
        counterId,
        userId,
        status,
    }: {
        counterId: string;
        userId: string;
        status: ShareStatusType;
    },
    db: DbClient = prisma,
) =>
    db.counterShare.update({
        where: {
            counterId_userId: {
                counterId,
                userId,
            },
        },
        data: {
            status,
        },
    });
