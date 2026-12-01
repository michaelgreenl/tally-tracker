import { expect, it } from 'vitest';

import { reminderRequests } from '../../utils/reminders';

import type { ClientCounter } from '@tally/core/client';

const counter = (id: string, title: string) => ({ id, title }) as ClientCounter;

it('uses one request for each time of a daily reminder, and for each time on each chosen weekday', () => {
    const requests = reminderRequests([counter('a', 'Water'), counter('b', 'Steps'), counter('c', 'Books')], {
        // Two equal times make one request.
        a: { times: [780, 570, 780], weekdays: [1, 2, 3, 4, 5, 6, 7] },
        b: { times: [1080], weekdays: [6, 2] },
        // A deleted counter keeps its saved reminder, but gets no request.
        deleted: { times: [420], weekdays: [1] },
    });
    expect(requests).toEqual([
        { identifier: 'reminder-a-daily-570', counterId: 'a', title: 'Water', weekday: null, hour: 9, minute: 30 },
        { identifier: 'reminder-a-daily-780', counterId: 'a', title: 'Water', weekday: null, hour: 13, minute: 0 },
        { identifier: 'reminder-b-2-1080', counterId: 'b', title: 'Steps', weekday: 2, hour: 18, minute: 0 },
        { identifier: 'reminder-b-6-1080', counterId: 'b', title: 'Steps', weekday: 6, hour: 18, minute: 0 },
    ]);
});
