import prisma from '../prisma.js';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import {
    addCounterAmount,
    COUNTER_MAX,
    counterValueSchema,
    countsInPeriod,
    hasResetRule,
    nextResetAt,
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

// The counters that an account can see: it owns them, or it has an accepted share of them.
const memberOf = (userId: string): Prisma.CounterWhereInput => ({
    OR: [{ userId }, { shares: { some: { userId, status: 'ACCEPTED' } } }],
});

// Returns owned counters + counters shared with this user (ACCEPTED status)
export const getAllByUser = async (userId: string) =>
    prisma.counter
        .findMany({
            where: memberOf(userId),
            include: {
                shares: true,
            },
            orderBy: {
                updatedAt: 'desc',
            },
        })
        .then((counters) => counters.map((counter) => serializeCounter(counter)));

// Authorization check: user must be the owner OR have an accepted share.
const findSaved = ({ counterId, userId }: { counterId: string; userId: string }, db: DbClient) =>
    db.counter.findFirst({ where: { id: counterId, ...memberOf(userId) } });

// `now` is the time at which a due reset applies.
export const getByIdOrShare = async (
    input: { counterId: string; userId: string },
    db: DbClient = prisma,
    now = Date.now(),
) => {
    const counter = await findSaved(input, db);
    return counter && serializeCounter(counter, now);
};

// The scheduled reset that ended the saved period, as a row of History. Null when no reset is due. A reset that
// had nothing to clear gets no row.
const dueReset = (saved: ResetRule & { count: Prisma.Decimal; periodStart: Date | null }, now: number) => {
    if (!saved.periodStart || saved.count.isZero() || !hasResetRule(saved)) return null;
    const at = nextResetAt(saved, saved.periodStart.getTime());
    return at <= now ? { amount: saved.count.negated(), at: new Date(at), reset: true } : null;
};

// Reads a counter to change its count. A reset that is due is saved first, with its row. Needs the lock.
const getForChange = async (input: { counterId: string; userId: string }, db: DbClient, now: number) => {
    const saved = await findSaved(input, db);
    if (!saved) return null;
    const counter = serializeCounter(saved, now);
    const reset = dueReset(saved, now);
    if (reset) {
        await db.counterChange.create({ data: { counterId: saved.id, ...reset } });
        await db.counter.update({ where: { id: saved.id }, data: { count: 0, periodStart: counter.periodStart } });
    }
    return counter;
};

const withinLimit = (amount: number) => Math.min(Math.max(amount, -COUNTER_MAX), COUNTER_MAX);

// Puts an amount at its time, and returns the part that the count now gets. A reset after that time cleared this
// amount too, so the amount of the reset changes and the count stays. A new change can be the first one of a period
// that ended. Its reset had nothing to clear until now, so it gets its row.
const settle = async (
    counter: ResetRule & { id: string; count: number; periodStart: string | null },
    amount: number,
    at: Date,
    isNew: boolean,
    db: DbClient,
) => {
    const end = hasResetRule(counter) ? nextResetAt(counter, at.getTime()) : null;
    const reset = await db.counterChange.findFirst({
        where: { counterId: counter.id, reset: true, at: { gt: at, ...(end && { lte: new Date(end) }) } },
        orderBy: [{ at: 'asc' }, { id: 'asc' }],
    });
    if (reset) {
        const cleared = withinLimit(addCounterAmount(Number(reset.amount), -amount));
        if (cleared === 0 && !reset.userId) await db.counterChange.delete({ where: { id: reset.id } });
        else await db.counterChange.update({ where: { id: reset.id }, data: { amount: cleared } });
        return 0;
    }
    if (countsInPeriod(counter, at.getTime())) return amount;
    if (isNew && end && end <= Date.now()) {
        await db.counterChange.create({
            data: { counterId: counter.id, amount: -amount, at: new Date(end), reset: true },
        });
    }
    return 0;
};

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
        where: { type: 'SHARED', ...memberOf(userId) },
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
        where: { id: counterId, type: 'SHARED', ...memberOf(userId) },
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
    const counter = await (changesRule ? getForChange : getByIdOrShare)({ counterId, userId }, db, changedAt);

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
                // The reset at the start cleared the period before it.
                where: { counterId, at: { gte: ruleStart }, NOT: { reset: true, at: ruleStart } },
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
        reset = false,
        knowsResets = true,
    }: {
        counterId: string;
        userId: string;
        amount: number;
        at?: Date;
        // The user reset the counter.
        reset?: boolean;
        // False for an app that does not apply resets.
        knowsResets?: boolean;
    },
    db: DbClient = prisma,
) => {
    await lockCounter(counterId, db);
    // One time for the reset and for the tap, so a tap at the reset time counts in the new period.
    const now = new Date();
    const counter = await getForChange({ counterId, userId }, db, now.getTime());

    if (!counter) return null;

    // An app that does not apply resets can show the count from before a reset. Its Reset sends
    // that count as a decrease, so a decrease from such an app stops at zero.
    const stale = !knowsResets && counter.resetInterval && sent < 0 && counter.count >= 0;
    let applied = stale ? Math.max(sent, 0 - counter.count) : sent;
    // A device clock can be ahead. Never record a change in the future.
    const changedAt = at && at < now ? at : now;
    const inPeriod = countsInPeriod(counter, changedAt.getTime());
    if (reset && inPeriod) {
        // The device can miss taps of other members. The reset clears the count that the counter had at that time.
        const { _sum } = await db.counterChange.aggregate({
            where: { counterId, at: { gte: changedAt } },
            _sum: { amount: true },
        });
        applied = addCounterAmount(Number(_sum.amount ?? 0), -counter.count);
    }
    // The count stops at its limit in the same way. The app already refuses a tap past the limit.
    const amount = inPeriod
        ? Math.min(
              Math.max(applied, addCounterAmount(-COUNTER_MAX, -counter.count)),
              addCounterAmount(COUNTER_MAX, -counter.count),
          )
        : applied;
    let counted = 0;
    if (amount !== 0) {
        counted = await settle(counter, amount, changedAt, true, db);
        // The taps of one member in one minute are one row, as History shows a minute as one action.
        const minute = Math.floor(changedAt.getTime() / 60_000) * 60_000;
        const rows = await db.counterChange.findMany({
            where: {
                counterId,
                at: { gte: new Date(minute), lt: new Date(minute + 60_000) },
                OR: [{ userId }, { reset: true }],
            },
            orderBy: { id: 'asc' },
        });
        // A tap after a reset is a new row, so History shows the two in their order.
        const resets = rows.filter((item) => item.reset);
        // A period can start in the middle of a minute. A row from before that start stays apart.
        // A sum past the count limit starts a new row. History adds the rows of one minute.
        const row = rows.find(
            (item) =>
                !reset &&
                !item.reset &&
                resets.every(({ at }) => item.at < at === changedAt < at) &&
                countsInPeriod(counter, item.at.getTime()) === inPeriod &&
                counterValueSchema.safeParse(addCounterAmount(Number(item.amount), amount)).success,
        );
        const sum = row ? addCounterAmount(Number(row.amount), amount) : amount;
        if (!row) await db.counterChange.create({ data: { counterId, userId, amount, at: changedAt, reset } });
        // A sum of zero is no action.
        else if (sum === 0) await db.counterChange.delete({ where: { id: row.id } });
        else await db.counterChange.update({ where: { id: row.id }, data: { amount: sum } });
    }

    return db.counter
        .update({
            where: { id: counterId },
            // The counter read above has any due reset applied. A late tap stays out of the new period.
            data: {
                count: addCounterAmount(counter.count, counted),
                periodStart: counter.periodStart,
            },
        })
        .then(serializeCounter);
};

// The most changes that one History answer sends, which keeps one read small. A range with more changes sends the
// rest in more answers.
export const MAX_HISTORY_CHANGES = 20_000;

// The changes of a counter in a time range, the earliest first. `to` is not in the range. `after` continues a
// range from the last change of the answer before: `from` is the time of that change, and `after` is its ID.
const readChanges = async (
    { counterId, userId, from, to, after }: { counterId: string; userId: string; from: Date; to: Date; after?: bigint },
    db: DbClient,
) => {
    const now = Date.now();
    const saved = await findSaved({ counterId, userId }, db);

    if (!saved) return null;

    const counter = serializeCounter(saved, now);
    const rows = await db.counterChange.findMany({
        where: {
            counterId,
            at: { gte: from, lt: to },
            ...(after !== undefined && { NOT: { at: from, id: { lte: after } } }),
        },
        orderBy: [{ at: 'asc' }, { id: 'asc' }],
        select: { id: true, amount: true, at: true, userId: true, reset: true },
        take: MAX_HISTORY_CHANGES + 1,
    });
    const changes: (Omit<(typeof rows)[number], 'id'> & { id: bigint | string })[] = rows.slice(0, MAX_HISTORY_CHANGES);
    // A reset that is due gets its row at the next count change. Until then, the answer adds it.
    const due = dueReset(saved, now);
    if (due && due.at >= from && due.at < to && rows.length <= MAX_HISTORY_CHANGES) {
        const next = changes.findIndex(({ at }) => at >= due.at);
        changes.splice(next < 0 ? changes.length : next, 0, { ...due, id: 'due', userId: null });
    }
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
        : await db.counterChange.aggregate({
              where: {
                  counterId,
                  at: { gte: start },
                  // The reset at the period start cleared the period before it.
                  ...(counter.periodStart && { NOT: { reset: true, at: counter.periodStart } }),
              },
              _sum: { amount: true },
          });

    return {
        changes: changes.map((change) => ({
            id: String(change.id),
            amount: Number(change.amount),
            at: change.at.toISOString(),
            ...(members && { userId: change.userId }),
            ...(change.reset && { reset: change.userId ? ('MANUAL' as const) : ('SCHEDULED' as const) }),
        })),
        ...(members && { usernames: Object.fromEntries(members.map(({ id, username }) => [id, username])) }),
        countBefore: later ? addCounterAmount(counter.count, -Number(later._sum.amount ?? 0)) : null,
        ...(rows.length > MAX_HISTORY_CHANGES && { more: true as const }),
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
    const counter = await getForChange({ counterId, userId }, db, now.getTime());

    if (!counter) return null;

    // A device clock can be ahead. Never record a change in the future.
    const past = (at: Date) => (at < now ? at : now);

    const rows = await db.counterChange.findMany({
        where: {
            counterId,
            id: { in: [...remove, ...move.flatMap((item) => item.ids)] },
            // A reset of the rule does not change.
            NOT: { reset: true, userId: null },
        },
    });
    if (counter.userId !== userId && rows.some((row) => row.userId !== userId)) return 'forbidden' as const;
    const amounts = new Map(rows.map((row) => [row.id, { amount: Number(row.amount), at: row.at, reset: row.reset }]));
    let count = counter.count;
    const record = async (amount: number, at: Date, isNew: boolean) => {
        count = addCounterAmount(count, await settle(counter, amount, at, isNew, db));
    };

    // Another member can delete a change first. Then it is not in the count.
    const removed = remove.filter((id) => amounts.has(id));
    // A reset that goes away clears nothing more, so all rows go before the amounts change.
    await db.counterChange.deleteMany({ where: { counterId, id: { in: removed } } });
    for (const id of removed) {
        const row = amounts.get(id);
        if (row) await record(-row.amount, row.at, false);
        amounts.delete(id);
    }

    for (const { ids, at } of move) {
        // A reset keeps its time.
        const moved = ids.filter((id) => amounts.get(id)?.reset === false);
        for (const id of moved) {
            const row = amounts.get(id);
            if (!row) continue;
            await record(-row.amount, row.at, false);
            await record(row.amount, past(at), true);
            row.at = past(at);
        }
        await db.counterChange.updateMany({ where: { counterId, id: { in: moved } }, data: { at: past(at) } });
    }

    for (const { amount, at } of add) await record(amount, past(at), true);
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
