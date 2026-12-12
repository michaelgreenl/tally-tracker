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

    it('refreshes an expired token and connects again one time', async () => {
        await refuse('Expired token');
        await refuse('Expired token');

        expect(socket.connect).toHaveBeenCalledTimes(1);
    });

    it('does not check the session after other refusals', async () => {
        await refuse('Invalid token');

        expect(checkAuth).not.toHaveBeenCalled();
    });
});
