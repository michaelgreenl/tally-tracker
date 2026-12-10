import type { Server } from 'socket.io';
import { getSharedParticipantIds } from '../db/repositories/counter.repository.js';

export const getOnlineParticipants = async (io: Server, userId: string) => {
    const participants = await getSharedParticipantIds(userId);
    const sockets = await io.in(participants).fetchSockets();
    return [...new Set(sockets.filter((socket) => socket.data.active).map((socket) => socket.data.userId as string))];
};

export const notifyPresence = async (io: Server, userId: string) => {
    const participants = await getSharedParticipantIds(userId);
    // Send no identity data. Each recipient reads its current authorized participant list.
    io.to(participants).emit('presence-changed');
};

const waiting = new Set<string>();

// The presence changes of a user reach the members of their counters at most once every 2 seconds,
// however many sockets the user opens. Each notice makes every member's app read the presence list.
export const schedulePresence = (io: Server, userId: string) => {
    if (waiting.has(userId)) return;
    waiting.add(userId);
    setTimeout(() => {
        waiting.delete(userId);
        void notifyPresence(io, userId).catch(() => undefined);
    }, 2_000).unref();
};
