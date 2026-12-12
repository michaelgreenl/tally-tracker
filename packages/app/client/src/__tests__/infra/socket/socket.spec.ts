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

    it.each(['Expired token', 'Try again'])(
        'checks the session after the refusal "%s", then connects again one time',
        async (message) => {
            let checked!: () => void;
            checkAuth.mockImplementationOnce(
                () => new Promise<undefined>((resolve) => (checked = () => resolve(undefined))),
            );
            await refuse(message);
            const beforeCheck = socket.connect.mock.calls.length;
            checked();
            await refuse(message);

            expect([beforeCheck, socket.connect.mock.calls.length]).toEqual([0, 1]);
        },
    );

    it('does not check the session after other refusals', async () => {
        await refuse('Invalid token');

        expect(checkAuth).not.toHaveBeenCalled();
    });
});
