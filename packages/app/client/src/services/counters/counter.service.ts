import * as Crypto from 'expo-crypto';

import apiFetch from '../../infra/http/api';
import { assertSession, getSessionScope } from '../session/session-scope';
import type { SessionScope } from '../session/session-scope';
import { CounterStorage } from '../../infra/storage/counter-storage';
import { SyncManager } from '../../infra/sync/sync-manager';
import { SyncQueue } from '../../infra/sync/sync-queue';

import type {
    ApiResponse,
    ClientCounter,
    CounterChangesResponse,
    CounterMember,
    CounterResponse,
    EditCounterChangesRequest,
    JoinCounterRequest,
    UpdateCounterRequest,
} from '@tally/core/client';

const queuedUserId = (scope: SessionScope) => {
    assertSession(scope);
    const userId = scope.userId;
    if (!userId) throw new Error('Cannot queue a mutation without an authenticated user');
    return userId;
};

const command = async (
    input: Omit<Parameters<typeof SyncQueue.add>[0], 'id' | 'queuedByUserId'>,
    scope: SessionScope,
) => {
    await SyncQueue.add({
        ...input,
        id: Crypto.randomUUID(),
        queuedByUserId: queuedUserId(scope),
    });
    void SyncManager.processQueue();
};

// The last History edit that has no answer from the server, and the key of its request.
let unanswered: { request: string; key: string } | null = null;

export const CounterService = {
    getAllLocal: CounterStorage.getAll,
    persist: CounterStorage.save,
    getOrder: CounterStorage.getOrder,
    persistOrder: CounterStorage.saveOrder,

    members(counterId: string, sessionScope = getSessionScope()) {
        return apiFetch<ApiResponse<CounterMember[]>>(`/counters/${counterId}/members`, {
            method: 'GET',
            sessionScope,
        });
    },

    removeMember(counterId: string, memberId: string, sessionScope = getSessionScope()) {
        return apiFetch<ApiResponse<null>>(`/counters/${counterId}/members/${memberId}`, {
            method: 'DELETE',
            sessionScope,
        });
    },

    // The count changes of a counter in a time range. The times are epoch milliseconds.
    async changes(counterId: string, from: number, to: number, sessionScope = getSessionScope()) {
        const read = (start: string, after?: string) => {
            const range = new URLSearchParams({ from: start, to: new Date(to).toISOString(), ...(after && { after }) });
            return apiFetch<CounterChangesResponse>(`/counters/${counterId}/changes?${range}`, {
                method: 'GET',
                sessionScope,
            });
        };
        const response = await read(new Date(from).toISOString());
        if (!response.data) return response;
        // One answer has a limit. A range with more changes comes in more answers.
        let { changes, usernames, more } = response.data;
        while (more) {
            const last = changes[changes.length - 1];
            const part = (await read(last.at, last.id)).data;
            changes = [...changes, ...(part?.changes ?? [])];
            usernames = usernames && { ...usernames, ...part?.usernames };
            more = part?.more;
        }
        return { ...response, data: { ...response.data, changes, usernames, more } };
    },

    // The history of a counter is on the server only, so an edit does not wait in the sync queue.
    // An edit that got no answer goes again with the same key. Then the server does not add its actions a second time.
    async editChanges(counterId: string, edits: EditCounterChangesRequest, sessionScope = getSessionScope()) {
        const request = JSON.stringify([sessionScope.userId, counterId, edits]);
        if (unanswered?.request !== request) unanswered = { request, key: Crypto.randomUUID() };
        const { key } = unanswered;
        const response = await apiFetch<CounterResponse, EditCounterChangesRequest>(`/counters/${counterId}/changes`, {
            method: 'PUT',
            body: edits,
            headers: { 'X-Idempotency-Key': key },
            sessionScope,
        });
        if (unanswered?.key === key) unanswered = null;
        return response;
    },

    presence(sessionScope = getSessionScope()) {
        return apiFetch<ApiResponse<string[]>>('/counters/presence', { method: 'GET', sessionScope });
    },

    async fetchRemote(sessionScope = getSessionScope()) {
        const response = await apiFetch<CounterResponse>('/counters', { method: 'GET', sessionScope });
        return response.success ? response.data?.counters || [] : null;
    },

    create(counter: ClientCounter, scope = getSessionScope()) {
        return command(
            {
                type: 'CREATE',
                entityId: counter.id,
                payload: {
                    id: counter.id,
                    title: counter.title,
                    color: counter.color,
                    count: counter.count,
                    metric: counter.metric,
                    increment: counter.increment,
                    ...(counter.goal != null && { goal: counter.goal }),
                    ...(counter.resetInterval && {
                        resetInterval: counter.resetInterval,
                        resetZone: counter.resetZone,
                        resetWeekday: counter.resetWeekday ?? null,
                        resetMonthDay: counter.resetMonthDay ?? null,
                        resetMinute: counter.resetMinute ?? null,
                    }),
                },
            },
            scope,
        );
    },

    update(counterId: string, payload: UpdateCounterRequest, scope = getSessionScope()) {
        return command({ type: 'UPDATE', entityId: counterId, payload }, scope);
    },

    increment(counter: ClientCounter, amount: number, scope = getSessionScope(), at = new Date(), reset?: true) {
        return command(
            {
                type: 'INCREMENT',
                entityId: counter.id,
                // The queue can hold a tap for days. The server records it at the tap time.
                payload: { amount, at: at.toISOString(), reset },
            },
            scope,
        );
    },

    async delete(counter: ClientCounter, scope = getSessionScope()) {
        const userId = queuedUserId(scope);
        await SyncQueue.add({
            id: Crypto.randomUUID(),
            queuedByUserId: userId,
            type: counter.userId === userId ? 'DELETE' : 'REMOVE',
            entityId: counter.id,
            payload: {},
        });
        void SyncManager.processQueue();
    },

    async share(counterId: string, scope = getSessionScope()) {
        const userId = queuedUserId(scope);
        await SyncManager.processQueue();
        const pending = await SyncQueue.get();
        if (pending.some((item) => item.entityId === counterId && item.queuedByUserId === userId)) {
            throw new Error('counter has changes in the queue');
        }
        return apiFetch<CounterResponse>(`/counters/${counterId}/share`, { method: 'POST', sessionScope: scope });
    },

    join(inviteCode: string, scope = getSessionScope()) {
        return apiFetch<CounterResponse, JoinCounterRequest>('/counters/join', {
            method: 'POST',
            body: { inviteCode },
            sessionScope: scope,
        });
    },

    async consolidate(counters: ClientCounter[], scope = getSessionScope()) {
        for (const counter of counters) await this.create(counter, scope);
    },
};
