import type { ClientCounter } from '@tally/core/client';

const PERIODS = { DAILY: 'today', WEEKLY: 'this week', MONTHLY: 'this month' } as const;

// The line below the count, for example "of 4 today". A counter without a goal or reset has no line.
export function counterProgress(counter: ClientCounter) {
    const period = counter.resetInterval ? PERIODS[counter.resetInterval] : null;
    if (counter.goal == null) return period ? { caption: period, reached: false } : null;
    return {
        caption: period ? `of ${counter.goal} ${period}` : `of ${counter.goal}`,
        reached: counter.count >= counter.goal,
    };
}
