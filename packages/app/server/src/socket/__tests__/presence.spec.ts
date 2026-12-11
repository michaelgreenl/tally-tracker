import { afterEach, expect, it, vi } from 'vitest';
import { schedulePresence } from '../presence.js';

import type { Server } from 'socket.io';

vi.mock('../../db/repositories/counter.repository.js', () => ({
    getSharedParticipantIds: vi.fn(async (userId: string) => [userId, 'member']),
}));

afterEach(() => vi.useRealTimers());

it('sends one presence notice for each user in 2 seconds, however many changes arrive', async () => {
    vi.useFakeTimers();
    const emit = vi.fn();
    const io = { to: vi.fn(() => ({ emit })) } as unknown as Server;

    for (let change = 0; change < 50; change++) schedulePresence(io, 'user-a');
    schedulePresence(io, 'user-b');
    await vi.advanceTimersByTimeAsync(1_999);
    expect(emit).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(emit).toHaveBeenCalledTimes(2);

    schedulePresence(io, 'user-a');
    await vi.advanceTimersByTimeAsync(2_000);
    expect(emit).toHaveBeenCalledTimes(3);
});
