import {
    OK,
    CREATED,
    BAD_REQUEST,
    FORBIDDEN,
    NOT_FOUND,
    CONFLICT,
    JOIN_NEEDS_UPDATE_MESSAGE,
    RESET_BLOCKED,
    supportsResets,
    updateNeededMessage,
} from '@tally/core';
import * as counterRepository from '../../db/repositories/counter.repository.js';
import * as userRepository from '../../db/repositories/user.repository.js';
import { runIdempotentMutation } from '../../services/idempotency.service.js';
import { getOnlineParticipants } from '../../socket/presence.js';
import { appVersionOf } from '../../util/app-version.util.js';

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
            return { status: BAD_REQUEST, body: { success: false, message: 'Invalid userId' } };
        }

        const counter = await counterRepository.post(
            { id, userId, title, count, color, metric, increment, goal, ...resetRule },
            tx,
        );

        if (!counter) {
            return { status: NOT_FOUND, body: { success: false, message: 'Counter not found' } };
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
        if (!userId) return { status: BAD_REQUEST, body: { success: false, message: 'Invalid userId' } };

        const input = { counterId: req.params.counterId as string, userId };
        const existing = await counterRepository.getByIdOrShare(input, tx);
        if (!existing) return { status: NOT_FOUND, body: { success: false, message: 'Counter not found' } };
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
                    message: 'Verify your email to continue.',
                },
            };
        }
        const user = await userRepository.getUserTierById(userId, tx);
        if (!user) return { status: NOT_FOUND, body: { success: false, message: 'User not found' } };
        if (user.tier !== 'PREMIUM') {
            return { status: FORBIDDEN, body: { success: false, message: 'Sharing requires premium access.' } };
        }

        const counter = await counterRepository.share(input, tx);
        if (!counter) return { status: NOT_FOUND, body: { success: false, message: 'Counter not found' } };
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
                    message: 'Invalid userId or counterId',
                },
            };
        }

        participants = await counterRepository.getParticipants(counterId, tx);
        const deleted = await counterRepository.remove({ counterId, userId }, tx);

        if (!deleted) {
            return { status: NOT_FOUND, body: { success: false, message: 'Counter not found' } };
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
        return res.status(BAD_REQUEST).json({ success: false, message: 'Invalid userId' });
    }

    const counters = await counterRepository.getAllByUser(userId);

    if (!counters) {
        return res.status(NOT_FOUND).json({ success: false, message: 'Counters not found' });
    }

    res.json({ success: true, data: { counters } });
};

export const presence = async (req: Request, res: Response<ApiResponse<string[]>>) => {
    const online = await getOnlineParticipants(req.app.get('io'), req.user!.id);
    res.json({ success: true, data: online });
};

export const members = async (req: Request, res: Response<ApiResponse<CounterMember[]>>) => {
    const members = await counterRepository.getMembers(req.params.counterId as string, req.user!.id);
    if (!members) return res.status(NOT_FOUND).json({ success: false, message: 'Counter not found' });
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
            return { status: BAD_REQUEST, body: { success: false, message: 'Invalid userId' } };
        }

        if (resetRule.resetInterval) {
            // Members with an older app would see the reset with no explanation.
            const blockers = await counterRepository.resetBlockers({ counterId, userId }, tx);
            if (blockers.length) {
                const others = blockers.filter((member) => member.id !== userId).map((member) => member.username);
                return {
                    status: CONFLICT,
                    body: { success: false, code: RESET_BLOCKED, message: updateNeededMessage(others) },
                };
            }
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
            return { status: NOT_FOUND, body: { success: false, message: 'Counter not found' } };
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
                    message: 'Invalid userId',
                },
            };
        }

        const counter = await counterRepository.increment(
            { counterId, userId, amount, at: at ? new Date(at) : undefined },
            tx,
        );

        if (!counter) {
            return { status: NOT_FOUND, body: { success: false, message: 'Counter not found' } };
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

export const changes = async (req: Request, res: Response<CounterChangesResponse>) => {
    const { from, to } = req.query as { from: string; to: string };
    const history = await counterRepository.getChanges({
        counterId: req.params.counterId as string,
        userId: req.user!.id,
        from: new Date(from),
        to: new Date(to),
    });
    if (!history) return res.status(NOT_FOUND).json({ success: false, message: 'Counter not found' });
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

        if (!counter) {
            return { status: NOT_FOUND, body: { success: false, message: 'Counter not found' } };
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
            return { status: BAD_REQUEST, body: { success: false, message: 'Invalid userId or inviteCode' } };
        }

        // Serialize this account's quota check and membership write, including requests without retry keys.
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`;
        const counter = await counterRepository.join(inviteCode, tx);

        if (!counter || counter.type !== 'SHARED') {
            return { status: NOT_FOUND, body: { success: false, message: 'Invalid or expired invite link' } };
        }

        if (counter.userId === userId) {
            return { status: CONFLICT, body: { success: false, message: 'User owns this counter' } };
        }

        const share = counter.shares.find((item) => item.userId === userId);

        if (share && share.status === ('ACCEPTED' as ShareStatusType)) {
            return { status: OK, body: { success: true, message: 'Already joined', data: { counter } } };
        }

        // An older app shows this message in its join alert.
        if (counter.resetInterval && !supportsResets(appVersionOf(req))) {
            return { status: CONFLICT, body: { success: false, message: JOIN_NEEDS_UPDATE_MESSAGE } };
        }

        const user = await userRepository.getUserTierById(userId, tx);

        if (!user) {
            return { status: NOT_FOUND, body: { success: false, message: 'User not found' } };
        }

        if (user.tier === 'BASIC') {
            const total = await counterRepository.countAcceptedJoinedSharesByUserId(userId, tx);

            if (total > 0) {
                return {
                    status: FORBIDDEN,
                    body: {
                        success: false,
                        message: 'Basic accounts can only join one shared counter.',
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
            return { status: BAD_REQUEST, body: { success: false, message: 'Invalid userId or counterId' } };
        }

        const counter = await counterRepository.getByIdOrShare({ counterId, userId }, tx);

        if (!counter) {
            return { status: NOT_FOUND, body: { success: false, message: 'Counter not found' } };
        }

        const memberId = req.params.memberId ?? userId;
        if (req.params.memberId && counter.userId !== userId) {
            return { status: FORBIDDEN, body: { success: false, message: 'Only the owner can remove participants.' } };
        }

        if (counter.userId === memberId) {
            return { status: CONFLICT, body: { success: false, message: 'User owns this counter' } };
        }

        participants = await counterRepository.getParticipants(counter.id, tx);
        if (!participants.includes(memberId)) {
            return { status: NOT_FOUND, body: { success: false, message: 'Participant not found' } };
        }
        await counterRepository.updateShare(
            {
                counterId: counter.id,
                userId: memberId,
                status: 'REJECTED' as ShareStatusType,
            },
            tx,
        );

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
