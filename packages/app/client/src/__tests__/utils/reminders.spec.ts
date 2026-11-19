import { expect, it } from 'vitest';

import { reminderRequests } from '../../utils/reminders';

import type { ClientCounter } from '@tally/core/client';

const counter = (id: string, title: string) => ({ id, title }) as ClientCounter;

it('uses one daily request for every day and one request for each chosen weekday', () => {
    const requests = reminderRequests([counter('a', 'Water'), counter('b', 'Steps'), counter('c', 'Books')], {
        a: { hour: 9, minute: 30, weekdays: [1, 2, 3, 4, 5, 6, 7] },
        b: { hour: 18, minute: 0, weekdays: [6, 2] },
        // A deleted counter keeps its saved reminder, but gets no request.
        deleted: { hour: 7, minute: 0, weekdays: [1] },
    });
    expect(requests).toEqual([
        { identifier: 'reminder-a-daily', counterId: 'a', title: 'Water', weekday: null, hour: 9, minute: 30 },
        { identifier: 'reminder-b-2', counterId: 'b', title: 'Steps', weekday: 2, hour: 18, minute: 0 },
        { identifier: 'reminder-b-6', counterId: 'b', title: 'Steps', weekday: 6, hour: 18, minute: 0 },
    ]);
});
