import prisma from '../prisma.js';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import {
    addCounterAmount,
    COUNTER_MAX,
    counterValueSchema,
    countsInPeriod,
    hasResetRule,
    periodStartAt,
    rollCounter,
    withResetRule,
} from '@tally/core';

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
const serializeCounter = <T extends CounterRow>(counter: T, now = Date.now()): SerializedCounter<T> =>
    rollCounter<SerializedCounter<T>>(
        {
            ...counter,
            count: Number(counter.count),
            increment: Number(counter.increment),
            goal: counter.goal === null ? null : Number(counter.goal),
            periodStart: counter.periodStart?.toISOString() ?? null,
        },
        now,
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
            },
            orderBy: {
                updatedAt: 'desc',
            },
        })
        .then((counters) => counters.map((counter) => serializeCounter(counter)));

// Authorization check: user must be the owner OR have an accepted share.
// `now` is the time at which a due reset applies.
export const getByIdOrShare = async (
    { counterId, userId }: { counterId: string; userId: string },
    db: DbClient = prisma,
    now = Date.now(),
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
        .then((counter) => counter && serializeCounter(counter, now));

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

// A new link for a shared counter. The old link stops working.
export const resetInvite = (counterId: string, db: DbClient = prisma) =>
    db.counter.update({ where: { id: counterId }, data: { inviteCode: randomUUID() } });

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
            // The last actions from before History. A member with no change in History shows this one.
            activity: true,
        },
    });
    if (!counter) return null;
    const earlier = new Map(counter.activity.map((action) => [action.userId, action]));
    const members = [counter.owner, ...counter.shares.map((share) => share.user)];
    // The last action of a member is their latest change in History, so both show the same action.
    const latest = await Promise.all(
        members.map((member) =>
            prisma.counterChange.findFirst({
                where: { counterId, userId: member.id },
                orderBy: [{ at: 'desc' }, { id: 'desc' }],
                select: { amount: true, at: true },
            }),
        ),
    );
    return members.map((member, index) => {
        const action = latest[index] ?? earlier.get(member.id);
        return {
            ...member,
            isOwner: member.id === counter.owner.id,
            lastAction: action ? { amount: Number(action.amount), at: action.at.toISOString() } : null,
        };
    });
};

// The time at which a new reset rule starts. A device can send a rule change long after the user
// made it. The rule starts at the time of the change when the server recorded nothing for the
// counter after that time. If not, it starts now.
const ruleTime = async (counterId: string, at: string | undefined, db: DbClient) => {
    const now = Date.now();
    const changedAt = at ? new Date(at) : null;
    if (!changedAt || changedAt.getTime() >= now) return now;
    const [later, saved] = await Promise.all([
        db.counterChange.findFirst({ where: { counterId, at: { gt: changedAt } }, select: { id: true } }),
        db.counter.findUnique({ where: { id: counterId }, select: { periodStart: true } }),
    ]);
    return later || (saved?.periodStart && saved.periodStart > changedAt) ? now : changedAt.getTime();
};

export const put = async (
    {
        counterId,
        userId,
        data: { resetInterval, resetZone, resetWeekday, resetMonthDay, resetMinute, at, ...fields },
    }: {
        counterId: string;
        userId: string;
        data: UpdateCounterRequest;
    },
    db: DbClient = prisma,
) => {
    const changesRule = resetInterval !== undefined && resetZone !== undefined;
    if (changesRule) await lockCounter(counterId, db);
    const changedAt = changesRule ? await ruleTime(counterId, at, db) : Date.now();
    const counter = await getByIdOrShare({ counterId, userId }, db, changedAt);

    if (!counter) return null;

    // A request that does not change the rule leaves these columns as they are.
    const rule = changesRule
        ? withResetRule(counter, { resetInterval, resetZone, resetWeekday, resetMonthDay, resetMinute }, changedAt)
        : undefined;
    // withResetRule keeps a start that is later than the start of the rule's period, because the count can
    // have fewer changes than that period. When the count has exactly the changes from the rule's start, for
    // example after Weekly to Daily and back on one day, the period starts at the rule's start again.
    if (rule && hasResetRule(rule)) {
        const ruleStart = new Date(periodStartAt(rule, changedAt));
        if (rule.periodStart && Date.parse(rule.periodStart) > ruleStart.getTime()) {
            const { _sum } = await db.counterChange.aggregate({
                where: { counterId, at: { gte: ruleStart } },
                _sum: { amount: true },
            });
            if (new Prisma.Decimal(_sum.amount ?? 0).equals(rule.count)) rule.periodStart = ruleStart.toISOString();
        }
    }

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
        amount: sent,
        at,
        knowsResets = true,
    }: {
        counterId: string;
        userId: string;
        amount: number;
        at?: Date;
        // False for an app that does not apply resets.
        knowsResets?: boolean;
    },
    db: DbClient = prisma,
) => {
    await lockCounter(counterId, db);
    // One time for the reset and for the tap, so a tap at the reset time counts in the new period.
    const now = new Date();
    const counter = await getByIdOrShare({ counterId, userId }, db, now.getTime());

    if (!counter) return null;

    // An app that does not apply resets can show the count from before a reset. Its Reset sends
    // that count as a decrease, so a decrease from such an app stops at zero.
    const stale = !knowsResets && counter.resetInterval && sent < 0 && counter.count >= 0;
    const applied = stale ? Math.max(sent, 0 - counter.count) : sent;
    // A device clock can be ahead. Never record a change in the future.
    const changedAt = at && at < now ? at : now;
    const inPeriod = countsInPeriod(counter, changedAt.getTime());
    // The count stops at its limit in the same way. The app already refuses a tap past the limit.
    const amount = inPeriod
        ? Math.min(
              Math.max(applied, addCounterAmount(-COUNTER_MAX, -counter.count)),
              addCounterAmount(COUNTER_MAX, -counter.count),
          )
        : applied;
    if (amount !== 0) {
        // The taps of one member in one minute are one row, as History shows a minute as one action.
        const minute = Math.floor(changedAt.getTime() / 60_000) * 60_000;
        const rows = await db.counterChange.findMany({
            where: { counterId, userId, at: { gte: new Date(minute), lt: new Date(minute + 60_000) } },
            orderBy: { id: 'asc' },
        });
        // A period can start in the middle of a minute. A row from before that start stays apart.
        // A sum past the count limit starts a new row. History adds the rows of one minute.
        const row = rows.find(
            (item) =>
                countsInPeriod(counter, item.at.getTime()) === inPeriod &&
                counterValueSchema.safeParse(addCounterAmount(Number(item.amount), amount)).success,
        );
        const sum = row ? addCounterAmount(Number(row.amount), amount) : amount;
        if (!row) await db.counterChange.create({ data: { counterId, userId, amount, at: changedAt } });
        // A sum of zero is no action.
        else if (sum === 0) await db.counterChange.delete({ where: { id: row.id } });
        else await db.counterChange.update({ where: { id: row.id }, data: { amount: sum } });
    }

    return db.counter
        .update({
            where: { id: counterId },
            // The counter read above has any due reset applied. A late tap stays out of the new period.
            data: {
                count: inPeriod ? addCounterAmount(counter.count, amount) : counter.count,
                periodStart: counter.periodStart,
            },
        })
        .then(serializeCounter);
};

// The most changes that one History answer sends. It is far more than a person makes in the longest range
// that History reads, and it keeps one read small.
export const MAX_HISTORY_CHANGES = 20_000;

// The changes of a counter in a time range, the earliest first. `to` is not in the range.
const readChanges = async (
    { counterId, userId, from, to }: { counterId: string; userId: string; from: Date; to: Date },
    db: DbClient,
) => {
    const counter = await getByIdOrShare({ counterId, userId }, db);

    if (!counter) return null;

    const changes = await db.counterChange.findMany({
        where: { counterId, at: { gte: from, lt: to } },
        orderBy: [{ at: 'asc' }, { id: 'asc' }],
        select: { id: true, amount: true, at: true, userId: true },
        take: MAX_HISTORY_CHANGES + 1,
    });
    if (changes.length > MAX_HISTORY_CHANGES) return 'too-large' as const;
    // The members of a shared counter see who made each change. The answer has each name once.
    const members =
        counter.type === 'SHARED'
            ? await db.user.findMany({
                  where: { id: { in: [...new Set(changes.flatMap(({ userId }) => (userId ? [userId] : [])))] } },
                  select: { id: true, username: true },
              })
            : null;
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
            ...(members && { userId: change.userId }),
        })),
        ...(members && { usernames: Object.fromEntries(members.map(({ id, username }) => [id, username])) }),
        countBefore: later ? addCounterAmount(counter.count, -Number(later._sum.amount ?? 0)) : null,
    };
};

// One snapshot holds the count, the changes, and the later sum, so a tap between two reads does not change
// countBefore.
export const getChanges = (input: Parameters<typeof readChanges>[0]) =>
    prisma.$transaction((db) => readChanges(input, db), { isolationLevel: 'RepeatableRead' });

// Deletes, moves, and adds changes in the history of a counter, and corrects the count.
// A member edits only their own changes. The owner edits each change. `forbidden` is the answer
// to a member who sends a change of another member.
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
    // One time for the reset and for the changes, so a change at the reset time counts in the new period.
    const now = new Date();
    const counter = await getByIdOrShare({ counterId, userId }, db, now.getTime());

    if (!counter) return null;

    // A device clock can be ahead. Never record a change in the future.
    const past = (at: Date) => (at < now ? at : now);
    // The count has only the changes of the current period. The counter read above has any due reset applied.
    const counted = (amount: number, at: Date) => (countsInPeriod(counter, at.getTime()) ? amount : 0);

    const rows = await db.counterChange.findMany({
        where: { counterId, id: { in: [...remove, ...move.flatMap((item) => item.ids)] } },
    });
    if (counter.userId !== userId && rows.some((row) => row.userId !== userId)) return 'forbidden' as const;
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

    // A count past its limit does not fit the database. The error ends the transaction with no change.
    if (!counterValueSchema.safeParse(count).success) {
        throw Object.assign(new Error('Count past its limit'), { status: 422 });
    }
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
