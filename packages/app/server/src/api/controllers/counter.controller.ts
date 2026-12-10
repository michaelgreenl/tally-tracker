import {
    OK,
    CREATED,
    BAD_REQUEST,
    FORBIDDEN,
    NOT_FOUND,
    CONFLICT,
    UNPROCESSABLE_ENTITY,
    REQUEST_FAILED_MESSAGE,
} from '@tally/core';
import * as counterRepository from '../../db/repositories/counter.repository.js';
import * as userRepository from '../../db/repositories/user.repository.js';
import { runIdempotentMutation } from '../../services/idempotency.service.js';
import { knowsResets } from '../../util/app-version.util.js';
import { getOnlineParticipants } from '../../socket/presence.js';

import type { Request, Response } from 'express';
import type { ShareStatusType } from '@tally/core';
import type { CounterResponse, CounterChangesResponse, ApiResponse, CounterMember } from '@tally/core';
import type {
    CreateCounterRequest,
    UpdateCounterRequest,
    IncrementCounterRequest,
    EditCounterChangesRequest,
    JoinCounterRequest,
    UpdateShareRequest,
} from '@tally/core';

const sendMutationResponse = (res: Response, { status, body }: { status: number; body?: unknown }) => {
    if (body === undefined) {
        return res.status(status).send();
    }

    return res.status(status).json(body);
};

export const post = async (
    req: Request<Record<string, never>, CounterResponse, CreateCounterRequest>,
    res: Response<CounterResponse>,
) => {
    const result = await runIdempotentMutation<CounterResponse>(req, async (tx) => {
        const userId = req.user?.id;
        const { id, title, count, color, metric, increment, goal, ...resetRule } = req.body;

        if (!userId) {
            return { status: BAD_REQUEST, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        const counter = await counterRepository.post(
            { id, userId, title, count, color, metric, increment, goal, ...resetRule },
            tx,
        );

        if (!counter) {
            return { status: NOT_FOUND, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        return {
            status: CREATED,
            body: {
                success: true,
                message: 'Counter created successfully',
                data: { counter },
            },
        };
    });

    const counter = result.body?.data?.counter;
    if (!result.replayed && counter) {
        req.app.get('io').to(counter.userId).emit('counter-update', counter);
    }
    return sendMutationResponse(res, result);
};

export const share = async (req: Request, res: Response<CounterResponse>) => {
    const result = await runIdempotentMutation<CounterResponse>(req, async (tx) => {
        const userId = req.user?.id;
        if (!userId) return { status: BAD_REQUEST, body: { success: false, message: REQUEST_FAILED_MESSAGE } };

        const input = { counterId: req.params.counterId as string, userId };
        const existing = await counterRepository.getByIdOrShare(input, tx);
        if (!existing) return { status: NOT_FOUND, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        const participants = await counterRepository.getParticipants(existing.id, tx);
        if (existing.inviteCode && participants.length > 1) {
            return { status: OK, body: { success: true, data: { counter: existing } } };
        }
        if (!req.user?.emailVerifiedAt) {
            return {
                status: FORBIDDEN,
                body: {
                    success: false,
                    code: 'EMAIL_VERIFICATION_REQUIRED',
                    message: 'Verify your email first',
                },
            };
        }
        const user = await userRepository.getUserTierById(userId, tx);
        if (!user) return { status: NOT_FOUND, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        if (user.tier !== 'PREMIUM') {
            return { status: FORBIDDEN, body: { success: false, message: 'Sharing needs Premium' } };
        }

        const counter = await counterRepository.share(input, tx);
        if (!counter) return { status: NOT_FOUND, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        return { status: OK, body: { success: true, data: { counter } } };
    });
    if (!result.replayed && result.body?.data?.counter) {
        req.app.get('io').to(result.body.data.counter.userId).emit('counters-changed');
    }
    return sendMutationResponse(res, result);
};

export const remove = async (req: Request, res: Response<CounterResponse>) => {
    let participants: string[] = [];
    const result = await runIdempotentMutation<CounterResponse>(req, async (tx) => {
        const userId = req.user?.id;
        const counterId = req.params.counterId as string;

        if (!userId || !counterId) {
            return {
                status: BAD_REQUEST,
                body: {
                    success: false,
                    message: REQUEST_FAILED_MESSAGE,
                },
            };
        }

        participants = await counterRepository.getParticipants(counterId, tx);
        const deleted = await counterRepository.remove({ counterId, userId }, tx);

        if (!deleted) {
            return { status: NOT_FOUND, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        return { status: OK, body: { success: true } };
    });

    if (!result.replayed && result.status === OK) {
        participants.forEach((id) => req.app.get('io').to(id).emit('counters-changed'));
    }
    return sendMutationResponse(res, result);
};

export const getAllByUser = async (req: Request, res: Response<CounterResponse>) => {
    const userId = req.user?.id;

    if (!userId) {
        return res.status(BAD_REQUEST).json({ success: false, message: REQUEST_FAILED_MESSAGE });
    }

    const counters = await counterRepository.getAllByUser(userId);

    if (!counters) {
        return res.status(NOT_FOUND).json({ success: false, message: REQUEST_FAILED_MESSAGE });
    }

    res.json({ success: true, data: { counters } });
};

export const presence = async (req: Request, res: Response<ApiResponse<string[]>>) => {
    const online = await getOnlineParticipants(req.app.get('io'), req.user!.id);
    res.json({ success: true, data: online });
};

export const members = async (req: Request, res: Response<ApiResponse<CounterMember[]>>) => {
    const members = await counterRepository.getMembers(req.params.counterId as string, req.user!.id);
    if (!members) return res.status(NOT_FOUND).json({ success: false, message: REQUEST_FAILED_MESSAGE });
    res.json({ success: true, data: members });
};

export const put = async (
    req: Request<{ counterId: string }, CounterResponse, UpdateCounterRequest>,
    res: Response<CounterResponse>,
) => {
    let participants: string[] = [];
    const result = await runIdempotentMutation<CounterResponse>(req, async (tx) => {
        const userId = req.user?.id;
        const counterId = req.params.counterId as string;
        const { title, color, metric, increment, goal, ...resetRule } = req.body;

        if (!userId) {
            return { status: BAD_REQUEST, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        const counter = await counterRepository.put(
            {
                counterId,
                userId,
                data: { title, color, metric, increment, goal, ...resetRule },
            },
            tx,
        );

        if (!counter) {
            return { status: NOT_FOUND, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        participants = await counterRepository.getParticipants(counterId, tx);
        return {
            status: OK,
            body: {
                success: true,
                message: 'Counter updated successfully',
                data: { counter },
            },
        };
    });

    const updatedCounter = result.body?.data?.counter;
    if (!result.replayed && updatedCounter) {
        const io = req.app.get('io');
        participants.forEach((participantId) => io.to(participantId).emit('counter-update', updatedCounter));
    }
    return sendMutationResponse(res, result);
};

export const increment = async (
    req: Request<{ counterId: string }, CounterResponse, IncrementCounterRequest>,
    res: Response<CounterResponse>,
) => {
    let participants: string[] = [];
    let counterToBroadcast: unknown;

    const result = await runIdempotentMutation<CounterResponse>(req, async (tx) => {
        const userId = req.user?.id;
        const counterId = req.params.counterId as string;
        const { amount, at } = req.body;

        if (!userId) {
            return {
                status: BAD_REQUEST,
                body: {
                    success: false,
                    message: REQUEST_FAILED_MESSAGE,
                },
            };
        }

        const counter = await counterRepository.increment(
            { counterId, userId, amount, at: at ? new Date(at) : undefined, knowsResets: knowsResets(req) },
            tx,
        );

        if (!counter) {
            return { status: NOT_FOUND, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        if (counter.type === 'SHARED' && amount !== 0) {
            await tx.counterActivity.upsert({
                where: { counterId_userId: { counterId, userId } },
                create: { counterId, userId, amount },
                update: { amount, at: new Date() },
            });
        }
        participants = await counterRepository.getParticipants(counterId, tx);
        counterToBroadcast = counter;

        return {
            status: OK,
            body: {
                success: true,
                message: 'Counter incremented successfully',
                data: { counter },
            },
        };
    });

    if (!result.replayed && counterToBroadcast) {
        const io = req.app.get('io');

        participants.forEach((participantId) => {
            io.to(participantId).emit('counter-update', counterToBroadcast);
        });
    }

    return sendMutationResponse(res, result);
};

// The earliest time of the History that a Basic account gets: the month before the current
// month. A month can need the period before it, which is one month at most. A request has no
// time zone, so the limit has space for each zone: 12 hours behind UTC to 14 hours ahead.
const basicHistoryStart = (now = Date.now()) => {
    const latest = new Date(now - 12 * 3_600_000);
    return Date.UTC(latest.getUTCFullYear(), latest.getUTCMonth() - 2, 1) - 14 * 3_600_000;
};

export const changes = async (req: Request, res: Response<CounterChangesResponse>) => {
    const { from, to } = req.query as { from: string; to: string };
    if (new Date(from).getTime() < basicHistoryStart()) {
        const user = await userRepository.getUserTierById(req.user!.id);
        if (user?.tier !== 'PREMIUM') {
            return res.status(FORBIDDEN).json({ success: false, message: 'See full history with Premium' });
        }
    }
    const history = await counterRepository.getChanges({
        counterId: req.params.counterId as string,
        userId: req.user!.id,
        from: new Date(from),
        to: new Date(to),
    });
    if (!history) return res.status(NOT_FOUND).json({ success: false, message: REQUEST_FAILED_MESSAGE });
    if (history === 'too-large') {
        return res.status(UNPROCESSABLE_ENTITY).json({ success: false, message: REQUEST_FAILED_MESSAGE });
    }
    res.json({ success: true, data: history });
};

export const editChanges = async (
    req: Request<{ counterId: string }, CounterResponse, EditCounterChangesRequest>,
    res: Response<CounterResponse>,
) => {
    let participants: string[] = [];
    const result = await runIdempotentMutation<CounterResponse>(req, async (tx) => {
        const counterId = req.params.counterId as string;
        const { remove = [], move = [], add = [] } = req.body;

        const counter = await counterRepository.editChanges(
            {
                counterId,
                userId: req.user!.id,
                remove: remove.map(BigInt),
                move: move.map(({ ids, at }) => ({ ids: ids.map(BigInt), at: new Date(at) })),
                add: add.map(({ amount, at }) => ({ amount, at: new Date(at) })),
            },
            tx,
        );

        if (!counter || counter === 'forbidden') {
            const status = counter ? FORBIDDEN : NOT_FOUND;
            return { status, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        participants = await counterRepository.getParticipants(counterId, tx);
        return { status: OK, body: { success: true, data: { counter } } };
    });

    const counter = result.body?.data?.counter;
    if (!result.replayed && counter) {
        const io = req.app.get('io');
        participants.forEach((participantId) => io.to(participantId).emit('counter-update', counter));
    }
    return sendMutationResponse(res, result);
};

export const join = async (
    req: Request<Record<string, never>, CounterResponse, JoinCounterRequest>,
    res: Response<CounterResponse>,
) => {
    let participants: string[] = [];
    const result = await runIdempotentMutation<CounterResponse>(req, async (tx) => {
        const userId = req.user?.id;
        const { inviteCode } = req.body;

        if (!userId || !inviteCode) {
            return { status: BAD_REQUEST, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        // Serialize this account's quota check and membership write, including requests without retry keys.
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`;
        const counter = await counterRepository.join(inviteCode, tx);

        if (!counter || counter.type !== 'SHARED') {
            return { status: NOT_FOUND, body: { success: false, message: 'This link does not work' } };
        }

        if (counter.userId === userId) {
            return { status: CONFLICT, body: { success: false, message: 'You own this counter' } };
        }

        const share = counter.shares.find((item) => item.userId === userId);

        if (share && share.status === ('ACCEPTED' as ShareStatusType)) {
            return { status: OK, body: { success: true, message: 'Already joined', data: { counter } } };
        }

        const user = await userRepository.getUserTierById(userId, tx);

        if (!user) {
            return { status: NOT_FOUND, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        if (user.tier === 'BASIC') {
            const total = await counterRepository.countAcceptedJoinedSharesByUserId(userId, tx);

            if (total > 0) {
                return {
                    status: FORBIDDEN,
                    body: {
                        success: false,
                        message: 'Join more with Premium',
                    },
                };
            }
        }

        const shareUpdates = {
            counterId: counter.id,
            userId,
            status: 'ACCEPTED' as ShareStatusType,
        };

        const membership = !share
            ? await counterRepository.createShare(shareUpdates, tx)
            : await counterRepository.updateShare(shareUpdates, tx);
        participants = await counterRepository.getParticipants(counter.id, tx);

        return {
            status: CREATED,
            body: {
                success: true,
                message: 'Shared counter successfully joined',
                data: {
                    counter: {
                        ...counter,
                        shares: [...counter.shares.filter((item) => item.userId !== userId), membership],
                    },
                },
            },
        };
    });

    if (!result.replayed && result.status === CREATED) {
        participants.forEach((id) => req.app.get('io').to(id).emit('counters-changed'));
    }
    return sendMutationResponse(res, result);
};

export const removeShare = async (
    req: Request<{ counterId: string; memberId?: string }, CounterResponse, UpdateShareRequest>,
    res: Response,
) => {
    let participants: string[] = [];
    const result = await runIdempotentMutation(req, async (tx) => {
        const userId = req.user?.id;
        const counterId = req.params.counterId as string;

        if (!userId || !counterId) {
            return { status: BAD_REQUEST, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        const counter = await counterRepository.getByIdOrShare({ counterId, userId }, tx);

        if (!counter) {
            return { status: NOT_FOUND, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        const memberId = req.params.memberId ?? userId;
        if (req.params.memberId && counter.userId !== userId) {
            return { status: FORBIDDEN, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }

        if (counter.userId === memberId) {
            return { status: CONFLICT, body: { success: false, message: 'You own this counter' } };
        }

        participants = await counterRepository.getParticipants(counter.id, tx);
        if (!participants.includes(memberId)) {
            return { status: NOT_FOUND, body: { success: false, message: REQUEST_FAILED_MESSAGE } };
        }
        await counterRepository.updateShare(
            {
                counterId: counter.id,
                userId: memberId,
                status: 'REJECTED' as ShareStatusType,
            },
            tx,
        );
        // A removed member still has the link, so the owner's removal replaces it.
        if (req.params.memberId) await counterRepository.resetInvite(counter.id, tx);

        return {
            status: OK,
            body: {
                success: true,
                message: 'Shared counter successfully removed',
            },
        };
    });

    if (!result.replayed && result.status === OK) {
        participants.forEach((id) => req.app.get('io').to(id).emit('counters-changed'));
    }
    return sendMutationResponse(res, result);
};
