import { AppState, Platform } from 'react-native';
import { io } from 'socket.io-client';

import { API_URL } from '../http/api';
import { AuthService } from '../../services/auth/auth.service';
import { getSessionScope } from '../../services/session/session-scope';

const socket = io(API_URL || undefined, {
    autoConnect: false,
    // Metro owns WebSocket upgrades; dev web uses the same-origin HTTP proxy.
    transports: Platform.OS === 'web' && __DEV__ ? ['polling'] : ['websocket', 'polling'],
    // Native sockets use tokens, not a browser origin. iOS otherwise supplies the API's origin.
    extraHeaders: Platform.OS === 'web' ? undefined : { Origin: '' },
    withCredentials: true,
    auth: async (callback) => {
        const scope = getSessionScope();
        const token = Platform.OS === 'web' ? null : await AuthService.getAccessToken();
        if (scope !== getSessionScope()) return;
        callback({ userId: scope.userId, ...(token ? { token } : {}) });
    },
});

export const connectSocket = () => {
    if (!socket.connected && !socket.active) {
        const scope = getSessionScope();
        scope.signal.addEventListener('abort', disconnectSocket, { once: true });
        socket.once('disconnect', () => scope.signal.removeEventListener('abort', disconnectSocket));
        socket.connect();
    }
};

export const disconnectSocket = () => {
    if (socket.connected || socket.active) socket.disconnect();
};

export const updatePresence = (state = AppState.currentState) => {
    // Do not queue an old foreground state while disconnected.
    if (socket.connected) socket.emit('presence', state === 'active');
};

socket.on('session-ready', () => updatePresence());

export const subscribeToPresence = (listener: () => void, onDisconnect: () => void) => {
    socket.on('presence-changed', listener);
    socket.on('counters-changed', listener);
    socket.on('session-ready', listener);
    socket.on('disconnect', onDisconnect);
    return () => {
        socket.off('presence-changed', listener);
        socket.off('counters-changed', listener);
        socket.off('session-ready', listener);
        socket.off('disconnect', onDisconnect);
    };
};

// While the server cannot answer, the app tries again after growing delays, until a connection works or the session
// changes.
const RETRY_DELAYS = [5_000, 15_000, 60_000];
let retries = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
const retryLater = (retry: () => void) => {
    const scope = getSessionScope();
    clearTimeout(retryTimer);
    retryTimer = setTimeout(
        () => {
            if (scope === getSessionScope()) retry();
        },
        RETRY_DELAYS[Math.min(retries++, RETRY_DELAYS.length - 1)],
    );
};

const reconnect = () => {
    const scope = getSessionScope();
    if (!scope.userId) return;
    // Expiry requires fresh credentials; revocation ends the local session instead.
    void AuthService.checkAuth()
        .then(() => {
            if (scope === getSessionScope()) connectSocket();
        })
        // During a server outage the refresh fails. A refused refresh ends the session, which stops the retries.
        .catch(() => retryLater(reconnect));
};

socket.on('disconnect', (reason) => {
    if (reason === 'io server disconnect') reconnect();
});

// After a refusal, the socket stops. After 'Expired token', a session check refreshes the token, then the app connects
// again. It does this one time until a connection works. After 'Try again', the server could not check the session, so
// the app connects again later. Other refusals end there.
let retried = false;
socket.on('connect', () => {
    retried = false;
    retries = 0;
    clearTimeout(retryTimer);
});
socket.on('connect_error', (error) => {
    if (error.message === 'Try again') {
        retryLater(connectSocket);
        return;
    }
    if (error.message !== 'Expired token' || retried) return;
    retried = true;
    reconnect();
});

// The listener gets the changed counter for 'counter-update', and nothing for 'counters-changed'.
export const subscribeToCounterUpdates = (listener: (counter?: { id: string }) => void, onConnect: () => void) => {
    socket.on('counter-update', listener);
    socket.on('counters-changed', listener);
    socket.on('session-ready', onConnect);
    return () => {
        socket.off('counter-update', listener);
        socket.off('counters-changed', listener);
        socket.off('session-ready', onConnect);
    };
};
