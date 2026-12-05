import prisma from '../prisma.js';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { addCounterAmount, countsInPeriod, rollCounter, supportsResets, withResetRule } from '@tally/core';

import type {
    ShareStatusType,
    CounterTypeType as CounterType,
    CounterMember,
    ResetIntervalType,
    ResetRule,
    UpdateCounterRequest,
} from '@tally/core';

type DbClient = typeof prisma | Prisma.TransactionClient;

type CounterRow = {
    count: Prisma.Decimal;
    increment: Prisma.Decimal;
    goal: Prisma.Decimal | null;
    resetInterval: ResetIntervalType | null;
    resetZone: string | null;
    resetWeekday: number | null;
    resetMonthDay: number | null;
    resetMinute: number | null;
    periodStart: Date | null;
};

type SerializedCounter<T> = Omit<T, 'count' | 'increment' | 'goal' | 'periodStart'> & {
    count: number;
    increment: number;
    goal: number | null;
    periodStart: string | null;
};

// A reset that is due shows in every response. The next count change saves it.
const serializeCounter = <T extends CounterRow>(counter: T): SerializedCounter<T> =>
    rollCounter<SerializedCounter<T>>(
        {
            ...counter,
            count: Number(counter.count),
            increment: Number(counter.increment),
            goal: counter.goal === null ? null : Number(counter.goal),
            periodStart: counter.periodStart?.toISOString() ?? null,
        },
        Date.now(),
    );

// A reset reads the count and writes it again. The lock makes a concurrent tap wait.
const lockCounter = (counterId: string, db: DbClient) =>
    db.$queryRaw`SELECT id FROM counters WHERE id = ${counterId} FOR NO KEY UPDATE`;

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
        ...resetRule
    }: ResetRule & {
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
    const rule = withResetRule({ count: count ?? 0 }, resetRule, Date.now());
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
                resetInterval: rule.resetInterval,
                resetZone: rule.resetZone,
                resetWeekday: rule.resetWeekday,
                resetMonthDay: rule.resetMonthDay,
                resetMinute: rule.resetMinute,
                periodStart: rule.periodStart,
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

// The users who are signed in on a device with an app that does not show resets.
const usersBehind = async (userIds: string[], db: DbClient = prisma) => {
    const sessions = await db.refreshToken.findMany({
        where: { userId: { in: userIds }, rotatedAt: null, expiresAt: { gt: new Date() } },
        select: { userId: true, appVersion: true },
    });
    return new Set(sessions.filter((session) => !supportsResets(session.appVersion)).map((session) => session.userId));
};

// The members whose devices stop the first reset rule of a shared counter. Empty when the rule can start.
// A counter that has a rule can change it or remove it: its members have that rule now.
export const resetBlockers = async (
    { counterId, userId }: { counterId: string; userId: string },
    db: DbClient = prisma,
) => {
    await lockCounter(counterId, db);
    const counter = await db.counter.findFirst({
        where: {
            id: counterId,
            type: 'SHARED',
            resetInterval: null,
            OR: [{ userId }, { shares: { some: { userId, status: 'ACCEPTED' } } }],
        },
        select: {
            owner: { select: { id: true, username: true } },
            shares: { where: { status: 'ACCEPTED' }, select: { user: { select: { id: true, username: true } } } },
        },
    });
    if (!counter) return [];
    const members = [counter.owner, ...counter.shares.map((share) => share.user)];
    const behind = await usersBehind(
        members.map((member) => member.id),
        db,
    );
    return members.filter((member) => behind.has(member.id));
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
    const members = [counter.owner, ...counter.shares.map((share) => share.user)];
    const behind = await usersBehind(members.map((member) => member.id));
    return members.map((member) => {
        const action = actions.get(member.id);
        return {
            ...member,
            isOwner: member.id === counter.owner.id,
            needsUpdate: behind.has(member.id),
            lastAction: action ? { amount: Number(action.amount), at: action.at.toISOString() } : null,
        };
    });
};

export const put = async (
    {
        counterId,
        userId,
        data: { resetInterval, resetZone, resetWeekday, resetMonthDay, resetMinute, ...fields },
    }: {
        counterId: string;
        userId: string;
        data: UpdateCounterRequest;
    },
    db: DbClient = prisma,
) => {
    const changesRule = resetInterval !== undefined && resetZone !== undefined;
    if (changesRule) await lockCounter(counterId, db);
    const counter = await getByIdOrShare({ counterId, userId }, db);

    if (!counter) return null;

    // A request that does not change the rule leaves these columns as they are.
    const rule = changesRule
        ? withResetRule(counter, { resetInterval, resetZone, resetWeekday, resetMonthDay, resetMinute }, Date.now())
        : undefined;

    return db.counter
        .update({
            where: { id: counterId },
            data: {
                ...fields,
                resetInterval: rule?.resetInterval,
                resetZone: rule?.resetZone,
                resetWeekday: rule?.resetWeekday,
                resetMonthDay: rule?.resetMonthDay,
                resetMinute: rule?.resetMinute,
                count: rule?.count,
                periodStart: rule?.periodStart,
            },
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
    await lockCounter(counterId, db);
    const counter = await getByIdOrShare({ counterId, userId }, db);

    if (!counter) return null;

    const now = new Date();
    // A device clock can be ahead. Never record a change in the future.
    const changedAt = at && at < now ? at : now;
    if (amount !== 0) await db.counterChange.create({ data: { counterId, userId, amount, at: changedAt } });

    return db.counter
        .update({
            where: { id: counterId },
            data: counter.periodStart
                ? {
                      // The counter read above has any due reset applied. A late tap stays out of the new period.
                      count: countsInPeriod(counter, changedAt.getTime())
                          ? addCounterAmount(counter.count, amount)
                          : counter.count,
                      periodStart: counter.periodStart,
                  }
                : // Atomic increment avoids race conditions on concurrent shared counter updates
                  { count: { increment: amount } },
        })
        .then(serializeCounter);
};

// The changes of a counter in a time range, the earliest first. `to` is not in the range.
export const getChanges = async (
    { counterId, userId, from, to }: { counterId: string; userId: string; from: Date; to: Date },
    db: DbClient = prisma,
) => {
    const counter = await getByIdOrShare({ counterId, userId }, db);

    if (!counter) return null;

    const changes = await db.counterChange.findMany({
        where: { counterId, at: { gte: from, lt: to } },
        orderBy: [{ at: 'asc' }, { id: 'asc' }],
        select: { id: true, amount: true, at: true },
    });
    // A counter with no reset has one running count: the count now, without the changes from `from` on.
    // After its reset rule went away, the count has only the changes from its period start on.
    const start = counter.periodStart && new Date(counter.periodStart) > from ? new Date(counter.periodStart) : from;
    const later = counter.resetInterval
        ? null
        : await db.counterChange.aggregate({ where: { counterId, at: { gte: start } }, _sum: { amount: true } });

    return {
        changes: changes.map((change) => ({
            id: String(change.id),
            amount: Number(change.amount),
            at: change.at.toISOString(),
        })),
        countBefore: later ? addCounterAmount(counter.count, -Number(later._sum.amount ?? 0)) : null,
    };
};

// Deletes, moves, and adds changes in the history of a counter, and corrects the count.
// Members can edit each change of a shared counter, as they can change its count.
export const editChanges = async (
    {
        counterId,
        userId,
        remove,
        move,
        add,
    }: {
        counterId: string;
        userId: string;
        remove: bigint[];
        move: { ids: bigint[]; at: Date }[];
        add: { amount: number; at: Date }[];
    },
    db: DbClient = prisma,
) => {
    await lockCounter(counterId, db);
    const counter = await getByIdOrShare({ counterId, userId }, db);

    if (!counter) return null;

    const now = new Date();
    // A device clock can be ahead. Never record a change in the future.
    const past = (at: Date) => (at < now ? at : now);
    // The count has only the changes of the current period. The counter read above has any due reset applied.
    const counted = (amount: number, at: Date) => (countsInPeriod(counter, at.getTime()) ? amount : 0);

    const rows = await db.counterChange.findMany({
        where: { counterId, id: { in: [...remove, ...move.flatMap((item) => item.ids)] } },
    });
    const amounts = new Map(rows.map((row) => [row.id, { amount: Number(row.amount), at: row.at }]));
    let count = counter.count;

    for (const id of remove) {
        // Another member can delete a change first. Then it is not in the count.
        const row = amounts.get(id);
        if (row) count = addCounterAmount(count, -counted(row.amount, row.at));
        amounts.delete(id);
    }
    await db.counterChange.deleteMany({ where: { counterId, id: { in: remove } } });

    for (const { ids, at } of move) {
        for (const id of ids) {
            const row = amounts.get(id);
            if (!row) continue;
            count = addCounterAmount(count, counted(row.amount, past(at)) - counted(row.amount, row.at));
            row.at = past(at);
        }
        await db.counterChange.updateMany({ where: { counterId, id: { in: ids } }, data: { at: past(at) } });
    }

    for (const { amount, at } of add) count = addCounterAmount(count, counted(amount, past(at)));
    await db.counterChange.createMany({
        data: add.map(({ amount, at }) => ({ counterId, userId, amount, at: past(at) })),
    });

    return db.counter
        .update({ where: { id: counterId }, data: { count, periodStart: counter.periodStart } })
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
