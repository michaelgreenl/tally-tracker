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
