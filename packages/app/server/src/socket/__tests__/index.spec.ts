import { createServer } from 'http';
import jsonwebtoken from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { io as createClient } from 'socket.io-client';

import initializeIO from '../index.js';
import * as userRepository from '../../db/repositories/user.repository.js';

import type { AddressInfo } from 'net';
import type { Server as HttpServer } from 'http';
import type { Server as SocketServer, Socket as ServerSocket } from 'socket.io';
import type { Socket as ClientSocket } from 'socket.io-client';

vi.mock('../../db/repositories/user.repository', () => ({
    getUserAuthById: vi.fn(async (id: string) => ({ id, email: `${id}@example.com`, sessionVersion: 0 })),
    withLockedUser: vi.fn(async (id: string, action: (user: { id: string; sessionVersion: number }) => Promise<void>) =>
        action({ id, sessionVersion: 0 }),
    ),
}));

const AUDIENCE = 'reaction-client';
const ISSUER = 'reaction-api';
const TEST_JWT_SECRET = 'vitest-only-jwt-secret';
const TEST_OTHER_USER_ID = 'user-456';
const TEST_USER_ID = 'user-123';
const WRONG_JWT_SECRET = 'wrong-vitest-jwt-secret';

type ClientOptions = NonNullable<Parameters<typeof createClient>[1]>;

type ConnectedClient = {
    client: ClientSocket;
    serverSocket: ServerSocket;
};

let httpServer: HttpServer;
let io: SocketServer;
let serverUrl: string;
let clients: ClientSocket[] = [];

const startSocketServer = async () => {
    httpServer = createServer();
    io = initializeIO(httpServer);

    await new Promise<void>((resolve, reject) => {
        const onError = (error: Error) => {
            httpServer.off('listening', onListening);
            reject(error);
        };

        const onListening = () => {
            httpServer.off('error', onError);
            resolve();
        };

        httpServer.once('error', onError);
        httpServer.once('listening', onListening);
        httpServer.listen(0, '127.0.0.1');
    });

    const address = httpServer.address() as AddressInfo;
    serverUrl = `http://127.0.0.1:${address.port}`;
};

const closeSocketServer = async () => {
    clients.forEach((client) => client.disconnect());
    clients = [];

    await new Promise<void>((resolve) => {
        io.close(() => resolve());
    });

    if (!httpServer.listening) return;

    await new Promise<void>((resolve, reject) => {
        httpServer.close((error) => {
            if (error) reject(error);
            else resolve();
        });
    });
};

const signAccessToken = (payload: Record<string, unknown>, secret = TEST_JWT_SECRET) =>
    jsonwebtoken.sign({ sessionId: 'session-123', ...payload }, secret, {
        audience: AUDIENCE,
        expiresIn: '45m',
        issuer: ISSUER,
    });

const createDisconnectedClient = (options: ClientOptions = {}) => {
    const client = createClient(serverUrl, {
        ...options,
        autoConnect: false,
        forceNew: true,
        reconnection: false,
        transports: ['websocket'],
    });

    clients.push(client);
    return client;
};

const connectSuccessfully = (options: ClientOptions = {}) => {
    const client = createDisconnectedClient(options);

    return new Promise<ConnectedClient>((resolve, reject) => {
        let clientConnected = false;
        let serverSocket: ServerSocket | undefined;

        const cleanup = () => {
            client.off('connect', onClientConnect);
            client.off('connect_error', onClientConnectError);
            io.off('connection', onServerConnection);
        };

        const resolveWhenConnected = () => {
            if (!clientConnected || !serverSocket) return;

            const connectedServerSocket = serverSocket;
            cleanup();
            resolve({ client, serverSocket: connectedServerSocket });
        };

        const onClientConnect = () => {
            clientConnected = true;
            resolveWhenConnected();
        };

        const onClientConnectError = (error: Error) => {
            cleanup();
            reject(error);
        };

        const onServerConnection = (socket: ServerSocket) => {
            serverSocket = socket;
            resolveWhenConnected();
        };

        client.once('connect', onClientConnect);
        client.once('connect_error', onClientConnectError);
        io.once('connection', onServerConnection);
        client.connect();
    });
};

const connectExpectingError = (options: ClientOptions = {}) => {
    const client = createDisconnectedClient(options);

    return new Promise<Error>((resolve, reject) => {
        const cleanup = () => {
            client.off('connect', onConnect);
            client.off('connect_error', onConnectError);
        };

        const onConnect = () => {
            cleanup();
            reject(new Error('Client connected unexpectedly'));
        };

        const onConnectError = (error: Error) => {
            cleanup();
            resolve(error);
        };

        client.once('connect', onConnect);
        client.once('connect_error', onConnectError);
        client.connect();
    });
};

describe('Socket server authentication', () => {
    beforeEach(async () => {
        await startSocketServer();
    });

    afterEach(async () => {
        await closeSocketServer();
    });

    it('rejects unauthenticated clients', async () => {
        const error = await connectExpectingError();

        expect(error.message).toBe('Not authenticated');
    });

    it('keeps authenticated cookie and native clients in their own user rooms', async () => {
        const cookieToken = signAccessToken({ id: TEST_USER_ID, sessionVersion: 0 });
        const nativeToken = signAccessToken({ id: TEST_OTHER_USER_ID, sessionVersion: 0 });
        const cookieConnection = await connectSuccessfully({
            extraHeaders: { Cookie: `access_token=${cookieToken}` },
        });
        const nativeConnection = await connectSuccessfully({
            auth: { token: nativeToken },
        });

        expect(io.sockets.adapter.rooms.get(TEST_USER_ID)).toEqual(new Set([cookieConnection.serverSocket.id]));
        expect(io.sockets.adapter.rooms.get(TEST_OTHER_USER_ID)).toEqual(new Set([nativeConnection.serverSocket.id]));
    });

    it('does not let an authenticated client request another user room', async () => {
        const token = signAccessToken({ id: TEST_USER_ID, sessionVersion: 0 });
        const { client, serverSocket } = await connectSuccessfully({ auth: { token } });
        const joinRoomReceived = new Promise<string>((resolve) => {
            serverSocket.once('join-room', (roomId: string) => resolve(roomId));
        });

        client.emit('join-room', TEST_OTHER_USER_ID);
        await expect(joinRoomReceived).resolves.toBe(TEST_OTHER_USER_ID);

        expect(serverSocket.rooms).toEqual(new Set([serverSocket.id, TEST_USER_ID]));
        expect(io.sockets.adapter.rooms.get(TEST_OTHER_USER_ID)?.has(serverSocket.id) ?? false).toBe(false);
    });

    it('accepts a Bearer authorization header', async () => {
        const token = signAccessToken({ id: TEST_USER_ID, sessionVersion: 0 });
        const connection = await connectSuccessfully({
            extraHeaders: { Authorization: `Bearer ${token}` },
        });

        expect(io.sockets.adapter.rooms.get(TEST_USER_ID)).toEqual(new Set([connection.serverSocket.id]));
    });

    it('tells an expired token apart, so the app can refresh it and connect again', async () => {
        const token = jsonwebtoken.sign(
            { id: TEST_USER_ID, sessionVersion: 0, sessionId: 'session-123', exp: Math.floor(Date.now() / 1000) - 60 },
            TEST_JWT_SECRET,
            { audience: AUDIENCE, issuer: ISSUER },
        );
        const error = await connectExpectingError({ auth: { token } });

        expect(error.message).toBe('Expired token');
    });

    it('answers a browser that has only its refresh cookie as an expired token', async () => {
        // The browser dropped the expired access cookie. The app refreshes the token and connects again.
        const error = await connectExpectingError({ extraHeaders: { Cookie: 'refresh_token=refresh-123' } });

        expect(error.message).toBe('Expired token');
    });

    it('asks the app to try again when the session check fails', async () => {
        vi.mocked(userRepository.getUserAuthById).mockRejectedValueOnce(new Error('Connection timeout'));
        const token = signAccessToken({ id: TEST_USER_ID, sessionVersion: 0 });
        const error = await connectExpectingError({ auth: { token } });

        expect(error.message).toBe('Try again');
    });

    it('rejects a token with a bad signature', async () => {
        const token = signAccessToken({ id: TEST_USER_ID, sessionVersion: 0 }, WRONG_JWT_SECRET);
        const error = await connectExpectingError({ auth: { token } });

        expect(error.message).toBe('Invalid token');
    });

    it.each([
        { case: 'missing', payload: { sessionVersion: 0 } },
        { case: 'non-string', payload: { id: 123, sessionVersion: 0 } },
    ])('rejects a token with a $case user id', async ({ payload }) => {
        const token = signAccessToken(payload);
        const error = await connectExpectingError({ auth: { token } });

        expect(error.message).toBe('Invalid token');
    });
});
