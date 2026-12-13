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
        vi.clearAllMocks();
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

    it('keeps connecting again after a delay while the server cannot check the session', async () => {
        vi.useFakeTimers();
        try {
            const refuseBusy = () => handlers.get('connect_error')!(new Error('Try again'));
            refuseBusy();
            // The database can still be down, so the app does not try again at once.
            await vi.advanceTimersByTimeAsync(1_000);
            const early = socket.connect.mock.calls.length;
            await vi.advanceTimersByTimeAsync(59_000);
            // The database is still down, so the next handshake gets the same answer.
            refuseBusy();
            await vi.advanceTimersByTimeAsync(60_000);

            expect([early, socket.connect.mock.calls.length]).toEqual([0, 2]);
        } finally {
            vi.useRealTimers();
        }
    });

    it('does not check the session after other refusals', async () => {
        await refuse('Invalid token');

        expect(checkAuth).not.toHaveBeenCalled();
    });
});
