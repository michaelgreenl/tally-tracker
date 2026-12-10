import { z } from 'zod';

import {
    HexColorSchema,
    counterTitleSchema,
    counterValueSchema,
    counterIncrementSchema,
    counterMetricSchema,
    counterGoalSchema,
    resetIntervalSchema,
    resetMinuteSchema,
    resetMonthDaySchema,
    resetWeekdaySchema,
    resetZoneSchema,
} from '@tally/core';

// The reset interval and its time zone are one setting. A request sends both, or neither.
// The other parts of the rule come only with the interval.
const hasWholeResetRule = ({
    resetInterval,
    resetZone,
    resetWeekday,
    resetMonthDay,
    resetMinute,
}: {
    resetInterval?: unknown;
    resetZone?: unknown;
    resetWeekday?: unknown;
    resetMonthDay?: unknown;
    resetMinute?: unknown;
}) =>
    resetInterval === undefined
        ? [resetZone, resetWeekday, resetMonthDay, resetMinute].every((part) => part === undefined)
        : resetZone !== undefined && (resetInterval === null) === (resetZone === null);
const resetRuleError = { path: ['resetZone'], message: 'Send the reset interval and its time zone together.' };

const createCounterBaseSchema = z
    .strictObject({
        id: z.string().uuid('Invalid UUID').optional(),
        title: counterTitleSchema,
        count: counterValueSchema.default(0).optional(),
        color: HexColorSchema.optional(),
        metric: counterMetricSchema.optional(),
        increment: counterIncrementSchema.optional(),
        goal: counterGoalSchema.optional(),
        resetInterval: resetIntervalSchema.optional(),
        resetZone: resetZoneSchema.optional(),
        resetWeekday: resetWeekdaySchema.optional(),
        resetMonthDay: resetMonthDaySchema.optional(),
        resetMinute: resetMinuteSchema.optional(),
    })
    .refine(hasWholeResetRule, resetRuleError);

export const createCounterSchema = z.object({
    body: createCounterBaseSchema,
});

export const deleteCounterSchema = z.object({
    params: z.object({
        counterId: z.string().uuid('Invalid Counter ID'),
    }),
});

export const getCounterSchema = z.object({
    params: z.object({
        counterId: z.string().uuid('Invalid Counter ID'),
    }),
});

export const removeMemberSchema = z.object({
    params: getCounterSchema.shape.params.extend({
        memberId: z.string().uuid('Invalid participant ID'),
    }),
});

export const updateCounterSchema = z.object({
    params: z.object({
        counterId: z.string().uuid('Invalid Counter ID'),
    }),
    body: z
        .strictObject({
            title: counterTitleSchema.optional(),
            color: HexColorSchema.optional().or(z.literal(null)),
            metric: counterMetricSchema.optional(),
            increment: counterIncrementSchema.optional(),
            goal: counterGoalSchema.optional(),
            resetInterval: resetIntervalSchema.optional(),
            resetZone: resetZoneSchema.optional(),
            resetWeekday: resetWeekdaySchema.optional(),
            resetMonthDay: resetMonthDaySchema.optional(),
            resetMinute: resetMinuteSchema.optional(),
            at: z.iso.datetime().optional(),
        })
        .refine(hasWholeResetRule, resetRuleError),
});

export const incrementCounterSchema = z.object({
    params: z.object({
        counterId: z.string().uuid('Invalid Counter ID'),
    }),
    body: z.object({
        amount: counterValueSchema,
        at: z.iso.datetime().optional(),
    }),
});

// A month of the calendar, with the period before it that a goal needs.
const MAX_HISTORY_RANGE = 100 * 24 * 3_600_000;
const MAX_HISTORY_EDITS = 500;
// A save adds one action for each new action or new amount in the editor.
const MAX_HISTORY_ADDS = 100;
const changeIdSchema = z.string().regex(/^\d{1,18}$/, 'Invalid change ID');

export const getChangesSchema = z.object({
    params: z.object({
        counterId: z.string().uuid('Invalid Counter ID'),
    }),
    query: z
        .object({
            from: z.iso.datetime(),
            to: z.iso.datetime(),
        })
        .refine(({ from, to }) => {
            const range = Date.parse(to) - Date.parse(from);
            return range > 0 && range <= MAX_HISTORY_RANGE;
        }, 'Send a time range of 100 days or less.'),
});

export const editChangesSchema = z.object({
    params: z.object({
        counterId: z.string().uuid('Invalid Counter ID'),
    }),
    body: z.strictObject({
        remove: z.array(changeIdSchema).max(MAX_HISTORY_EDITS).optional(),
        move: z
            .array(
                z.strictObject({
                    ids: z.array(changeIdSchema).min(1).max(MAX_HISTORY_EDITS),
                    at: z.iso.datetime(),
                }),
            )
            .max(MAX_HISTORY_EDITS)
            .optional(),
        add: z
            .array(
                z.strictObject({
                    amount: counterValueSchema.refine((amount) => amount !== 0, 'Enter an amount that is not 0.'),
                    at: z.iso.datetime(),
                }),
            )
            .max(MAX_HISTORY_ADDS)
            .optional(),
    }),
});

export const joinCounterSchema = z.object({
    body: z.object({
        inviteCode: z.string(),
    }),
});

export const updateShareSchema = z.object({
    params: z.object({
        counterId: z.string().uuid('Invalid Counter ID'),
    }),
});
