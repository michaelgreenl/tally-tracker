import type { ClientCounter } from '@tally/core/client';

// The line below the count, for example "of 4". A counter without a goal has no line.
export function counterProgress(counter: ClientCounter) {
    if (counter.goal == null) return null;
    return { caption: `of ${counter.goal}`, reached: counter.count >= counter.goal };
}
