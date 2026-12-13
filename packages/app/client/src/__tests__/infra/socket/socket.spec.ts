import { beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, socket, checkAuth, scope } = vi.hoisted(() => {
    const handlers = new Map<string, (error: Error) => void>();
    return {
        handlers,
        socket: {
            connected: false,
            active: false,
            on: (event: string, handler: (error: Error) => void) => handlers.set(event, handler),
            once: () => undefined,
            connect: vi.fn(),
        },
        checkAuth: vi.fn(async () => undefined),
        scope: { userId: 'user-1', signal: new AbortController().signal },
    };
});

vi.mock('react-native', () => ({ AppState: {}, Platform: { OS: 'ios' } }));
vi.mock('socket.io-client', () => ({ io: () => socket }));
vi.mock('../../../infra/http/api', () => ({ API_URL: '' }));
vi.mock('../../../services/auth/auth.service', () => ({ AuthService: { checkAuth } }));
vi.mock('../../../services/session/session-scope', () => ({ getSessionScope: () => scope }));

// The server refuses the handshake, and the socket does not try again by itself.
const refuse = async (message: string) => {
    handlers.get('connect_error')!(new Error(message));
    await new Promise((resolve) => setTimeout(resolve));
};

describe('socket handshake refusals', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.resetAllMocks();
        handlers.clear();
        await import('../../../infra/socket/socket');
    });

    it('refreshes an expired token, then connects again one time', async () => {
        let checked!: () => void;
        checkAuth.mockImplementationOnce(
            () => new Promise<undefined>((resolve) => (checked = () => resolve(undefined))),
        );
        await refuse('Expired token');
        const beforeCheck = socket.connect.mock.calls.length;
        checked();
        await new Promise((resolve) => setTimeout(resolve));
        const afterCheck = socket.connect.mock.calls.length;
        // The server refuses the second handshake too.
        await refuse('Expired token');

        expect([beforeCheck, afterCheck, socket.connect.mock.calls.length]).toEqual([0, 1, 1]);
    });

    it('connects again after growing delays while the server cannot check the session', async () => {
        vi.useFakeTimers();
        // The session check fails too while the database is down.
        checkAuth.mockRejectedValue(new Error('Server error'));
        try {
            const connects: number[] = [];
            for (const delay of [5_000, 15_000, 60_000, 60_000]) {
                handlers.get('connect_error')!(new Error('Try again'));
                await vi.advanceTimersByTimeAsync(delay - 1);
                connects.push(socket.connect.mock.calls.length);
                await vi.advanceTimersByTimeAsync(1);
                connects.push(socket.connect.mock.calls.length);
            }

            expect(connects).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
        } finally {
            vi.useRealTimers();
        }
    });

    it('checks the session again after growing delays while the check fails', async () => {
        vi.useFakeTimers();
        // The token expired during a database outage. The refresh fails two times, then the database is back.
        checkAuth.mockRejectedValueOnce(new Error('Server error')).mockRejectedValueOnce(new Error('Server error'));
        try {
            handlers.get('connect_error')!(new Error('Expired token'));
            await vi.advanceTimersByTimeAsync(5_000 + 15_000);
            await vi.advanceTimersByTimeAsync(0);

            expect(socket.connect).toHaveBeenCalledTimes(1);
        } finally {
            vi.useRealTimers();
        }
    });

    it('does not check the session after other refusals', async () => {
        await refuse('Invalid token');

        expect(checkAuth).not.toHaveBeenCalled();
    });
});
