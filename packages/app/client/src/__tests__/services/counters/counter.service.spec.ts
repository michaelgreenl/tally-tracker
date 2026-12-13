import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CounterService } from '../../../services/counters/counter.service';
import apiFetch from '../../../infra/http/api';
import { changeSession } from '../../../services/session/session-scope';

import type { ClientCounter, HexColor } from '@tally/core/client';

beforeEach(() => changeSession('user-1'));

const { addCommand, processQueue, getQueue, randomUUID } = vi.hoisted(() => ({
    addCommand: vi.fn(),
    processQueue: vi.fn(),
    getQueue: vi.fn(),
    randomUUID: vi.fn(),
}));

vi.mock('expo-crypto', () => ({ randomUUID }));
vi.mock('../../../infra/http/api', () => ({ default: vi.fn() }));
vi.mock('../../../services/auth/auth.service', () => ({
    AuthService: { getCachedUser: () => Promise.resolve({ id: 'user-1' }) },
}));
vi.mock('../../../infra/storage/counter-storage', () => ({ CounterStorage: {} }));
vi.mock('../../../infra/sync/sync-manager', () => ({ SyncManager: { processQueue } }));
vi.mock('../../../infra/sync/sync-queue', () => ({ SyncQueue: { add: addCommand, get: getQueue } }));

const counter = (type: ClientCounter['type']): ClientCounter => ({
    id: 'counter-1',
    title: 'Counter',
    color: '#000000' as HexColor,
    count: 4,
    metric: null,
    increment: 1,
    inviteCode: type === 'SHARED' ? 'invite-1' : null,
    userId: 'user-1',
    type,
});

describe('CounterService.increment', () => {
    beforeEach(() => {
        addCommand.mockReset();
        addCommand.mockResolvedValue(undefined);
        processQueue.mockReset();
        randomUUID.mockReturnValue('command-1');
    });

    it.each([
        { type: 'PERSONAL' as const, command: 'INCREMENT', payload: { amount: 1, at: '2026-01-05T08:30:00.000Z' } },
        { type: 'SHARED' as const, command: 'INCREMENT', payload: { amount: 1, at: '2026-01-05T08:30:00.000Z' } },
    ])('queues the $command contract for a $type counter', async ({ type, command, payload }) => {
        await CounterService.increment(counter(type), 1, undefined, new Date(payload.at));

        expect(addCommand).toHaveBeenCalledWith({
            id: 'command-1',
            queuedByUserId: 'user-1',
            type: command,
            entityId: 'counter-1',
            payload,
        });
        expect(processQueue).toHaveBeenCalledOnce();
    });
});

describe('CounterService.share', () => {
    beforeEach(() => vi.resetAllMocks());

    it('does not issue an invite while this counter has pending changes', async () => {
        getQueue.mockResolvedValue([{ entityId: 'counter-1', queuedByUserId: 'user-1' }]);

        await expect(CounterService.share('counter-1')).rejects.toThrow('counter has changes in the queue');
        expect(apiFetch).not.toHaveBeenCalled();
    });

    it('waits for the sync pass before requesting the server-issued link', async () => {
        let finishSync!: () => void;
        processQueue.mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    finishSync = resolve;
                }),
        );
        getQueue.mockResolvedValue([]);
        const response = { success: true, data: { counter: counter('SHARED') } };
        vi.mocked(apiFetch).mockResolvedValue(response);

        const sharing = CounterService.share('counter-1');
        await vi.waitFor(() => expect(finishSync).toBeTypeOf('function'));
        expect(apiFetch).not.toHaveBeenCalled();
        finishSync();

        await expect(sharing).resolves.toEqual(response);
        expect(apiFetch).toHaveBeenCalledWith('/counters/counter-1/share', expect.objectContaining({ method: 'POST' }));
    });
});

describe('CounterService.editChanges', () => {
    beforeEach(() => vi.resetAllMocks());

    it('sends an edit that got no answer again with the same key, and the next edit with a new key', async () => {
        const edits = { add: [{ amount: 1, at: '2026-01-05T08:30:00.000Z' }] };
        randomUUID.mockReturnValueOnce('key-1').mockReturnValueOnce('key-2');
        vi.mocked(apiFetch).mockRejectedValueOnce(new Error('Network timeout')).mockResolvedValue({ success: true });

        await CounterService.editChanges('counter-1', edits).catch(() => undefined);
        await CounterService.editChanges('counter-1', edits);
        await CounterService.editChanges('counter-1', edits);

        const keys = vi
            .mocked(apiFetch)
            .mock.calls.map(([, options]) => (options?.headers as Record<string, string>)['X-Idempotency-Key']);
        expect(keys).toEqual(['key-1', 'key-1', 'key-2']);
    });
});

describe('CounterService.changes', () => {
    it('reads a range with more changes than one answer in parts', async () => {
        const first = { id: '1', amount: 1, at: '2026-01-05T00:00:01.000Z', userId: 'ana' };
        const second = { id: '2', amount: 1, at: '2026-01-05T00:00:02.000Z', userId: 'ben' };
        vi.mocked(apiFetch)
            .mockReset()
            .mockResolvedValueOnce({
                success: true,
                data: { changes: [first], usernames: { ana: 'Ana' }, countBefore: 0, more: true },
            })
            .mockResolvedValueOnce({
                success: true,
                data: { changes: [second], usernames: { ben: 'Ben' }, countBefore: 1 },
            });

        const response = await CounterService.changes('counter-1', Date.UTC(2026, 0, 1), Date.UTC(2026, 1, 1));

        expect(response.data).toEqual({
            changes: [first, second],
            usernames: { ana: 'Ana', ben: 'Ben' },
            countBefore: 0,
        });
        const next = new URLSearchParams(String(vi.mocked(apiFetch).mock.calls[1][0]).split('?')[1]);
        expect([next.get('from'), next.get('after')]).toEqual([first.at, first.id]);
    });
});
