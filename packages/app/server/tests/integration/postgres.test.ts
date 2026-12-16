import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import bcrypt from 'bcrypt';
import { createServer } from 'node:http';
import { Prisma } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';
import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClientCounter } from '@tally/core';
import { io as createSocket } from 'socket.io-client';
import type { Server } from 'socket.io';
import type { AddressInfo } from 'node:net';

import { digestEmailOtp } from '../../src/services/email-otp.service.js';
import * as userRepository from '../../src/db/repositories/user.repository.js';
import { MAX_HISTORY_CHANGES } from '../../src/db/repositories/counter.repository.js';
import jwtUtil from '../../src/util/jwt.util.js';
import { refreshTokenRowId } from '../../src/util/refresh-token.util.js';
import { cleanup } from '../../src/db/cron.js';

let app: Express;
let prisma: PrismaClient;
let io: Server;
let socketUrl: string;

beforeAll(async () => {
    const [{ default: loadedApp }, { default: loadedPrisma }] = await Promise.all([
        import('../../src/app.js'),
        import('../../src/db/prisma.js'),
    ]);

    app = loadedApp;
    prisma = loadedPrisma;
    const { default: initializeIO } = await import('../../src/socket/index.js');
    const server = createServer(app);
    io = initializeIO(server);
    app.set('io', io);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    socketUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
    await new Promise<void>((resolve) => io.close(() => resolve()));
});

async function sharingAccount(tier: 'BASIC' | 'PREMIUM') {
    const email = `sharing.${randomUUID()}@example.com`;
    const password = 'Integration-password1';
    await request(app).post('/users').send({ email, password }).expect(201);
    const login = await request(app).post('/users/login').send({ email, password }).expect(200);
    const { user, accessToken } = login.body.data;
    await prisma.user.update({ where: { id: user.id }, data: { tier, emailVerifiedAt: new Date() } });
    return { id: user.id as string, email, password, authorization: `Bearer ${accessToken}` };
}

describe('PostgreSQL integration', () => {
    it('requires fresh email verification for checkout and sharing, but not personal counters', async () => {
        const account = await sharingAccount('PREMIUM');
        const owner = await sharingAccount('PREMIUM');
        await prisma.user.update({ where: { id: account.id }, data: { emailVerifiedAt: null } });
        const invitation = await prisma.counter.create({
            data: { title: 'Invitation', userId: owner.id, type: 'SHARED', inviteCode: randomUUID() },
        });
        const counterId = randomUUID();
        await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ id: counterId, title: 'Personal' })
            .expect(201);
        await request(app)
            .put(`/counters/increment/${counterId}`)
            .set('Authorization', account.authorization)
            .send({ amount: 1 })
            .expect(200);

        const share = () =>
            request(app).post(`/counters/${counterId}/share`).set('Authorization', account.authorization);
        const join = () =>
            request(app)
                .post('/counters/join')
                .set('Authorization', account.authorization)
                .send({ inviteCode: invitation.inviteCode });
        const eligibility = () => request(app).get('/billing/eligibility').set('Authorization', account.authorization);
        await share().expect(403);
        await join().expect(403);
        await eligibility().expect(403);
        expect((await prisma.counter.findUniqueOrThrow({ where: { id: counterId } })).inviteCode).toBeNull();
        expect(await prisma.counterShare.count({ where: { userId: account.id } })).toBe(0);

        await expect
            .poll(() => prisma.emailOtp.count({ where: { userId: account.id, purpose: 'EMAIL_VERIFICATION' } }))
            .toBe(1);
        await prisma.emailOtp.update({
            where: { userId_purpose: { userId: account.id, purpose: 'EMAIL_VERIFICATION' } },
            data: {
                digest: digestEmailOtp(account.id, 'EMAIL_VERIFICATION', '123456'),
                expiresAt: new Date(Date.now() + 60_000),
            },
        });
        await request(app).post('/users/verify-email').send({ email: account.email, code: '123456' }).expect(200);
        // The same access token now works: the decision comes from the database, not a stale token claim.
        await share().expect(200);
        await join().expect(201);
        const eligible = await eligibility().expect(200);
        expect(eligible.body.data.userId).toBe(account.id);
    });

    it.each(['Abcdef12', `A1${'a'.repeat(100)}`, `Ab1${'é'.repeat(100)}`])(
        'registers and verifies the complete password: %s',
        async (password) => {
            const email = `password-length.${randomUUID()}@example.com`;
            await request(app).post('/users').send({ email, password }).expect(201);
            await request(app).post('/users/login').send({ email, password }).expect(200);
            await request(app)
                .post('/users/login')
                .send({ email, password: `${password}x` })
                .expect(401);
        },
    );

    it('sends a member no email address of the owner', async () => {
        const owner = await sharingAccount('PREMIUM');
        const member = await sharingAccount('BASIC');
        const counter = await prisma.counter.create({
            data: { title: 'Shared counter', userId: owner.id, type: 'SHARED', inviteCode: randomUUID() },
        });
        await request(app)
            .post('/counters/join')
            .set('Authorization', member.authorization)
            .send({ inviteCode: counter.inviteCode })
            .expect(201);
        const counters = await request(app).get('/counters').set('Authorization', member.authorization).expect(200);
        expect(counters.body.data.counters).toHaveLength(1);
        expect(JSON.stringify(counters.body)).not.toContain(owner.email);
    });

    it.each(['leave', 'remove'])('notifies other devices when shared membership ends (%s)', async (action) => {
        const owner = await sharingAccount('PREMIUM');
        const member = await sharingAccount('BASIC');
        const counter = await prisma.counter.create({
            data: { title: 'Shared counter', userId: owner.id, type: 'SHARED', inviteCode: randomUUID() },
        });
        const join = (inviteCode = counter.inviteCode) =>
            request(app)
                .post('/counters/join')
                .set('Authorization', member.authorization)
                .send({ inviteCode })
                .expect(201);
        const joined = await join();
        expect(joined.body.data.counter.shares).toEqual([
            expect.objectContaining({ userId: member.id, status: 'ACCEPTED' }),
        ]);
        const sockets = [owner, member].map((account) =>
            createSocket(socketUrl, {
                auth: { token: account.authorization.slice(7) },
                transports: ['websocket'],
                autoConnect: false,
            }),
        );
        try {
            const ready = sockets.map((socket) => {
                const arrived = vi.fn();
                socket.once('session-ready', arrived);
                socket.connect();
                return arrived;
            });
            await vi.waitFor(() => ready.forEach((arrived) => expect(arrived).toHaveBeenCalled()));
            const left = sockets.map((socket) => {
                const arrived = vi.fn();
                socket.once('counters-changed', arrived);
                return arrived;
            });
            await (
                action === 'leave'
                    ? request(app)
                          .put(`/counters/remove-shared/${counter.id}`)
                          .set('Authorization', member.authorization)
                    : request(app)
                          .delete(`/counters/${counter.id}/members/${member.id}`)
                          .set('Authorization', owner.authorization)
            ).expect(200);
            await vi.waitFor(() => left.forEach((arrived) => expect(arrived).toHaveBeenCalled()));
            const afterLeave = await request(app)
                .get('/counters')
                .set('Authorization', member.authorization)
                .expect(200);
            expect(afterLeave.body.data.counters).toEqual([]);
            await request(app)
                .put(`/counters/increment/${counter.id}`)
                .set('Authorization', member.authorization)
                .send({ amount: 1 })
                .expect(404);
            expect(await prisma.counter.findUnique({ where: { id: counter.id } })).toMatchObject({ userId: owner.id });
            if (action === 'remove') {
                // The removal replaced the link, so the old link no longer joins.
                await request(app)
                    .post('/counters/join')
                    .set('Authorization', member.authorization)
                    .send({ inviteCode: counter.inviteCode })
                    .expect(404);
            }
            const { inviteCode } = await prisma.counter.findUniqueOrThrow({ where: { id: counter.id } });

            const rejoined = sockets.map((socket) => {
                const arrived = vi.fn();
                socket.once('counters-changed', arrived);
                return arrived;
            });
            // A member who left joins again with the same link. A removed member needs the new link.
            await join(action === 'leave' ? counter.inviteCode : inviteCode);
            await vi.waitFor(() => rejoined.forEach((arrived) => expect(arrived).toHaveBeenCalled()));
            await request(app).delete(`/counters/${counter.id}`).set('Authorization', member.authorization).expect(404);
            const deleted = sockets.map((socket) => {
                const arrived = vi.fn();
                socket.once('counters-changed', arrived);
                return arrived;
            });
            await request(app).delete(`/counters/${counter.id}`).set('Authorization', owner.authorization).expect(200);
            await vi.waitFor(() => deleted.forEach((arrived) => expect(arrived).toHaveBeenCalled()));
            for (const account of [owner, member]) {
                const snapshot = await request(app)
                    .get('/counters')
                    .set('Authorization', account.authorization)
                    .expect(200);
                expect(snapshot.body.data.counters).toEqual([]);
            }
            expect(await prisma.counterShare.count({ where: { counterId: counter.id } })).toBe(0);
            await request(app)
                .post('/counters/join')
                .set('Authorization', member.authorization)
                .send({ inviteCode: counter.inviteCode })
                .expect(404);
        } finally {
            sockets.forEach((socket) => socket.disconnect());
        }
    });

    it.each([false, true])('enforces the Basic join limit under concurrency (idempotency key: %s)', async (keyed) => {
        const owner = await sharingAccount('PREMIUM');
        const member = await sharingAccount('BASIC');
        const counters = await Promise.all(
            [0, 1].map(() =>
                prisma.counter.create({
                    data: { title: 'Shared counter', userId: owner.id, type: 'SHARED', inviteCode: randomUUID() },
                }),
            ),
        );
        let release!: () => void;
        let locked!: () => void;
        const barrier = new Promise<void>((resolve) => {
            release = resolve;
        });
        const ready = new Promise<void>((resolve) => {
            locked = resolve;
        });
        // Hold writes, not reads: both old requests can pass the quota before either inserts.
        const lock = prisma.$transaction(async (tx) => {
            await tx.$executeRaw`LOCK TABLE counter_shares IN SHARE MODE`;
            locked();
            await barrier;
        });
        await Promise.race([ready, lock]);
        const joining = counters.map((counter) => {
            const attempt = request(app).post('/counters/join').set('Authorization', member.authorization);
            if (keyed) attempt.set('X-Idempotency-Key', randomUUID());
            return attempt.send({ inviteCode: counter.inviteCode }).then((response) => response);
        });
        try {
            await vi.waitFor(async () => {
                const waiting = await prisma.$queryRaw<Array<{ count: number }>>`
                    SELECT count(*)::int AS count FROM pg_stat_activity
                    WHERE datname = current_database() AND wait_event_type = 'Lock'
                `;
                expect(waiting[0].count).toBe(2);
            });
        } finally {
            release();
            await Promise.allSettled([lock, ...joining]);
        }
        await lock;
        const responses = await Promise.all(joining);
        expect(responses.map((response) => response.status).sort()).toEqual([201, 403]);
        expect(await prisma.counterShare.count({ where: { userId: member.id, status: 'ACCEPTED' } })).toBe(1);
    });

    it('does not repeat an offline increment after maintenance ages its receipt', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Offline counter' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const key = randomUUID();
        const increment = () =>
            request(app)
                .put(`/counters/increment/${counterId}`)
                .set('Authorization', account.authorization)
                .set('X-Idempotency-Key', key)
                .send({ amount: 1 })
                .expect(200);
        await increment();
        await prisma.idempotencyLog.update({ where: { key }, data: { createdAt: new Date('2020-01-01') } });
        await cleanup();
        await increment();
        expect((await prisma.counter.findUniqueOrThrow({ where: { id: counterId } })).count.toNumber()).toBe(1);
    });

    it('records each count change once, at its tap time and never in the future', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'History' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const tap = (body: { amount: number; at: string }, key = randomUUID()) =>
            request(app)
                .put(`/counters/increment/${counterId}`)
                .set('Authorization', account.authorization)
                .set('X-Idempotency-Key', key)
                .send(body)
                .expect(200);
        const offlineTap = { amount: 2, at: '2026-01-05T08:30:00.000Z' };
        const retryKey = randomUUID();
        await tap(offlineTap, retryKey);
        await tap(offlineTap, retryKey);
        await tap({ amount: -0.5, at: '2999-01-01T00:00:00.000Z' });

        const changes = await prisma.counterChange.findMany({ where: { counterId }, orderBy: { id: 'asc' } });
        expect(changes.map((change) => [change.userId, change.amount.toNumber()])).toEqual([
            [account.id, 2],
            [account.id, -0.5],
        ]);
        expect(changes[0].at.toISOString()).toBe(offlineTap.at);
        expect(changes[1].at.getTime()).toBeLessThanOrEqual(Date.now());
    });

    it('keeps the taps of one minute as one change, and removes a change with a sum of zero', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Minutes' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const tap = (amount: number, at: string) =>
            request(app)
                .put(`/counters/increment/${counterId}`)
                .set('Authorization', account.authorization)
                .send({ amount, at })
                .expect(200);
        const rows = async () =>
            (await prisma.counterChange.findMany({ where: { counterId }, orderBy: { at: 'asc' } })).map((change) => [
                change.at.toISOString(),
                change.amount.toNumber(),
            ]);

        await tap(1, '2026-01-05T08:30:05.000Z');
        await tap(2, '2026-01-05T08:30:40.000Z');
        await tap(1, '2026-01-05T08:31:00.000Z');
        expect(await rows()).toEqual([
            ['2026-01-05T08:30:05.000Z', 3],
            ['2026-01-05T08:31:00.000Z', 1],
        ]);

        await tap(-3, '2026-01-05T08:30:59.000Z');
        expect(await rows()).toEqual([['2026-01-05T08:31:00.000Z', 1]]);
    });

    it('keeps a shared counter change after its member deletes their account', async () => {
        const owner = await sharingAccount('PREMIUM');
        const member = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', owner.authorization)
            .send({ title: 'Shared history' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const shared = await request(app)
            .post(`/counters/${counterId}/share`)
            .set('Authorization', owner.authorization)
            .expect(200);
        await request(app)
            .post('/counters/join')
            .set('Authorization', member.authorization)
            .send({ inviteCode: shared.body.data.counter.inviteCode })
            .expect(201);
        await request(app)
            .put(`/counters/increment/${counterId}`)
            .set('Authorization', member.authorization)
            .send({ amount: 3 })
            .expect(200);

        await request(app).delete('/users').set('Authorization', member.authorization).expect(200);

        const changes = await prisma.counterChange.findMany({ where: { counterId } });
        expect(changes.map((change) => [change.userId, change.amount.toNumber()])).toEqual([[null, 3]]);
    });

    it('sends the changes of a time range and the count before it, to members only', async () => {
        const account = await sharingAccount('PREMIUM');
        const outsider = await sharingAccount('PREMIUM');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Books' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        for (const tap of [
            { amount: 2, at: '2026-01-05T08:30:00.000Z' },
            { amount: 3, at: '2026-01-20T08:30:00.000Z' },
            { amount: 1, at: '2026-02-03T08:30:00.000Z' },
        ]) {
            await request(app)
                .put(`/counters/increment/${counterId}`)
                .set('Authorization', account.authorization)
                .send(tap)
                .expect(200);
        }
        const read = (authorization: string, from: string, to: string) =>
            request(app).get(`/counters/${counterId}/changes`).set('Authorization', authorization).query({ from, to });

        const january = await read(account.authorization, '2026-01-10T00:00:00.000Z', '2026-02-01T00:00:00.000Z');

        expect(january.body.data).toEqual({
            changes: [{ id: expect.any(String), amount: 3, at: '2026-01-20T08:30:00.000Z' }],
            countBefore: 2,
        });
        await read(outsider.authorization, '2026-01-10T00:00:00.000Z', '2026-02-01T00:00:00.000Z').expect(404);
        await read(account.authorization, '2026-01-10T00:00:00.000Z', '2026-09-01T00:00:00.000Z').expect(422);
    });

    it('sends the History from before the month before the current month to Premium accounts only', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Old history' })
            .expect(201);
        const now = new Date();
        const month = (offset: number) =>
            new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1)).toISOString();
        const read = (from: string, to: string) =>
            request(app)
                .get(`/counters/${created.body.data.counter.id}/changes`)
                .set('Authorization', account.authorization)
                .query({ from, to });

        await read(month(-1), month(0)).expect(200);
        await read(month(-4), month(-3)).expect(403);
        await prisma.user.update({ where: { id: account.id }, data: { tier: 'PREMIUM' } });
        await read(month(-4), month(-3)).expect(200);
    });

    it('stops a count at its limit instead of failing the tap', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Large', count: 999_999_999 })
            .expect(201);

        const tapped = await request(app)
            .put(`/counters/increment/${created.body.data.counter.id}`)
            .set('Authorization', account.authorization)
            .send({ amount: 5 })
            .expect(200);
        expect(tapped.body.data.counter.count).toBe(999_999_999.999999);
    });

    it('starts a new History row for a minute whose sum would pass the count limit', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Swing', count: -999_999_999 })
            .expect(201);
        // Both taps are in one minute.
        const at = new Date(new Date().setUTCSeconds(0, 0)).toISOString();
        const tap = (amount: number) =>
            request(app)
                .put(`/counters/increment/${created.body.data.counter.id}`)
                .set('Authorization', account.authorization)
                .send({ amount, at });

        await tap(999_999_999).expect(200);
        await tap(5).expect(200);
    });

    it('sends a History range with more changes than one answer in parts', async () => {
        const account = await sharingAccount('PREMIUM');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Large history' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        await prisma.$executeRaw`
            INSERT INTO counter_changes (counter_id, amount, at)
            SELECT ${counterId}, 1, timestamp '2026-01-05 00:00:00' + g * interval '1 second'
            FROM generate_series(1, ${MAX_HISTORY_CHANGES + 1}::int) AS g`;
        const read = (query: Record<string, string>) =>
            request(app)
                .get(`/counters/${counterId}/changes`)
                .set('Authorization', account.authorization)
                .query({ to: '2026-02-01T00:00:00.000Z', ...query })
                .expect(200);

        const first = await read({ from: '2026-01-01T00:00:00.000Z' });
        const last = first.body.data.changes[MAX_HISTORY_CHANGES - 1];
        const rest = await read({ from: last.at, after: last.id });

        expect(first.body.data.more).toBe(true);
        expect(rest.body.data.changes).toHaveLength(1);
        expect(rest.body.data.more).toBeUndefined();
    });

    it('keeps the count of a counter whose reset rule went away apart from its earlier changes', async () => {
        const account = await sharingAccount('BASIC');
        const authorization = account.authorization;
        const created = await request(app)
            .post('/counters')
            .set('Authorization', authorization)
            .send({ title: 'Water', resetInterval: 'DAILY', resetZone: 'America/Chicago' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        // 36 hours ago is in a period that ended.
        const before = new Date(Date.now() - 36 * 3_600_000);
        for (const tap of [{ amount: 5, at: before.toISOString() }, { amount: 2 }]) {
            await request(app).put(`/counters/increment/${counterId}`).set('Authorization', authorization).send(tap);
        }
        await request(app)
            .put(`/counters/update/${counterId}`)
            .set('Authorization', authorization)
            .send({ resetInterval: null, resetZone: null })
            .expect(200);

        const history = await request(app)
            .get(`/counters/${counterId}/changes`)
            .set('Authorization', authorization)
            .query({ from: new Date(before.getTime() - 3_600_000).toISOString(), to: new Date().toISOString() });
        expect(history.body.data.countBefore).toBe(0);

        const old = await prisma.counterChange.findFirstOrThrow({ where: { counterId, amount: 5 } });
        const edited = await request(app)
            .put(`/counters/${counterId}/changes`)
            .set('Authorization', authorization)
            .send({ remove: [String(old.id)] })
            .expect(200);
        expect(edited.body.data.counter.count).toBe(2);
    });

    it('edits the history of a counter that resets, and counts only the changes of the current period', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Water', resetInterval: 'DAILY', resetZone: 'America/Chicago' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        // 36 hours ago is in a period that ended.
        const before = new Date(Date.now() - 36 * 3_600_000).toISOString();
        for (const tap of [{ amount: 2 }, { amount: 5, at: before }]) {
            await request(app)
                .put(`/counters/increment/${counterId}`)
                .set('Authorization', account.authorization)
                .send(tap)
                .expect(200);
        }
        // Without the row of the reset that ended the old period.
        const taps = { counterId, reset: false };
        const [today, old] = await prisma.counterChange.findMany({ where: taps, orderBy: { id: 'asc' } });
        const edit = (body: object) =>
            request(app)
                .put(`/counters/${counterId}/changes`)
                .set('Authorization', account.authorization)
                .send(body)
                .expect(200);

        // A change that leaves the current period leaves the count. A deleted old change does not.
        const moved = await edit({ remove: [String(old.id)], move: [{ ids: [String(today.id)], at: before }] });
        expect(moved.body.data.counter.count).toBe(0);

        // A new change counts only at a time in the current period. A time in the future becomes the time now.
        const added = await edit({
            add: [
                { amount: 4, at: '2999-01-01T00:00:00.000Z' },
                { amount: 7, at: before },
            ],
        });
        expect(added.body.data.counter.count).toBe(4);

        const changes = await prisma.counterChange.findMany({ where: taps, orderBy: { amount: 'asc' } });
        expect(changes.map((change) => [change.amount.toNumber(), change.at.toISOString() === before])).toEqual([
            [2, true],
            [4, false],
            [7, true],
        ]);
    });

    it('lets a member edit only their own changes of a shared counter, and the owner each change', async () => {
        const owner = await sharingAccount('PREMIUM');
        const member = await sharingAccount('BASIC');
        const outsider = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', owner.authorization)
            .send({ title: 'Shared history' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const shared = await request(app)
            .post(`/counters/${counterId}/share`)
            .set('Authorization', owner.authorization)
            .expect(200);
        await request(app)
            .post('/counters/join')
            .set('Authorization', member.authorization)
            .send({ inviteCode: shared.body.data.counter.inviteCode })
            .expect(201);
        for (const amount of [3, 4]) {
            await request(app)
                .put(`/counters/increment/${counterId}`)
                .set('Authorization', owner.authorization)
                // Two taps in one minute are one change.
                .send({ amount, at: `2026-01-0${amount}T08:00:00.000Z` })
                .expect(200);
        }
        const [first] = await prisma.counterChange.findMany({ where: { counterId }, orderBy: { id: 'asc' } });
        const edit = (authorization: string, edits: object) =>
            request(app).put(`/counters/${counterId}/changes`).set('Authorization', authorization).send(edits);
        const remove = (authorization: string, id: bigint) => edit(authorization, { remove: [String(id)] });

        await remove(outsider.authorization, first.id).expect(404);
        await remove(member.authorization, first.id).expect(403);
        expect(await prisma.counterChange.count({ where: { counterId } })).toBe(2);

        // A counter with no reset has each change in its count, also a change at a time long ago.
        const add = [
            { amount: 10, at: '2026-01-05T08:30:00.000Z' },
            { amount: 20, at: '2026-01-06T08:30:00.000Z' },
        ];
        expect((await edit(member.authorization, { add }).expect(200)).body.data.counter.count).toBe(37);

        // The changes of a shared counter show who made them.
        await prisma.user.update({ where: { id: member.id }, data: { username: 'Ana' } });
        const history = await request(app)
            .get(`/counters/${counterId}/changes`)
            .query({ from: '2026-01-01T00:00:00.000Z', to: '2026-01-31T00:00:00.000Z' })
            .set('Authorization', owner.authorization)
            .expect(200);
        const { usernames } = history.body.data;
        const made = history.body.data.changes.map((change: { userId: string }) => [
            change.userId,
            usernames[change.userId],
        ]);
        expect(made).toEqual([
            [owner.id, null],
            [owner.id, null],
            [member.id, 'Ana'],
            [member.id, 'Ana'],
        ]);

        const [ten, twenty] = await prisma.counterChange.findMany({
            where: { counterId, userId: member.id },
            orderBy: { at: 'asc' },
        });
        expect((await remove(member.authorization, ten.id).expect(200)).body.data.counter.count).toBe(27);
        expect((await remove(owner.authorization, twenty.id).expect(200)).body.data.counter.count).toBe(7);
    });

    it('does not expose a credential or tier update through an ordinary session', async () => {
        const account = await sharingAccount('BASIC');
        const select = { email: true, password: true, emailVerifiedAt: true, tier: true } as const;
        const before = await prisma.user.findUniqueOrThrow({ where: { id: account.id }, select });

        await request(app)
            .put('/users')
            .set('Authorization', account.authorization)
            .send({ email: 'changed@example.com', password: 'Changed-password1', tier: 'PREMIUM' })
            .expect(404);

        expect(await prisma.user.findUniqueOrThrow({ where: { id: account.id }, select })).toEqual(before);
    });

    it.each([
        { transport: 'websocket', allDevices: false },
        { transport: 'polling', allDevices: false },
        { transport: 'websocket', allDevices: true },
        { transport: 'polling', allDevices: true },
    ])(
        'revokes only the chosen sessions over $transport (all devices: $allDevices)',
        async ({ transport, allDevices }) => {
            const account = await sharingAccount('BASIC');
            const other = await sharingAccount('BASIC');
            const remembered = await request(app)
                .post('/users/login')
                .send({ email: account.email, password: account.password, rememberMe: true })
                .expect(200);
            const socket = createSocket(socketUrl, {
                auth: { token: account.authorization.slice(7) },
                transports: [transport],
                autoConnect: false,
            });
            const secondSocket = createSocket(socketUrl, {
                auth: { token: remembered.body.data.accessToken },
                transports: [transport],
                autoConnect: false,
            });
            try {
                const connected = Promise.all(
                    [socket, secondSocket].map(
                        (client) =>
                            new Promise<void>((resolve, reject) => {
                                client.once('session-ready', resolve);
                                client.once('connect_error', reject);
                            }),
                    ),
                );
                socket.connect();
                secondSocket.connect();
                await connected;
                await request(app)
                    .post('/users/logout')
                    .set('Authorization', account.authorization)
                    .send({ allDevices })
                    .expect(200);
                await request(app).get('/users/check-auth').set('Authorization', account.authorization).expect(401);
                await request(app)
                    .get('/users/check-auth')
                    .set('Authorization', `Bearer ${remembered.body.data.accessToken}`)
                    .expect(allDevices ? 401 : 200);
                await request(app)
                    .post('/users/refresh')
                    .send({ refreshToken: remembered.body.data.refreshToken })
                    .expect(allDevices ? 401 : 200);
                await vi.waitFor(() => expect(socket.connected).toBe(false));
                await vi.waitFor(() => expect(secondSocket.connected).toBe(!allDevices));
                const stillSignedIn = await request(app)
                    .get('/users/check-auth')
                    .set('Authorization', other.authorization)
                    .expect(200);
                expect(stillSignedIn.body.data.user.id).toBe(other.id);
            } finally {
                socket.disconnect();
                secondSocket.disconnect();
            }
        },
    );

    it('clears the previous remembered account when another browser account logs in without Remember me', async () => {
        const a = await sharingAccount('BASIC');
        const b = await sharingAccount('BASIC');
        const browser = request.agent(app);
        await browser.post('/users/login').send({ email: a.email, password: a.password, rememberMe: true }).expect(200);
        await browser
            .post('/users/login')
            .send({ email: b.email, password: b.password, rememberMe: false })
            .expect(200);
        await browser.post('/users/refresh').send({}).expect(401);
        const current = await browser.get('/users/check-auth').expect(200);
        expect(current.body.data.user.id).toBe(b.id);
    });

    it('never admits a socket whose handshake finished before logout but whose room admission finishes afterward', async () => {
        const account = await sharingAccount('BASIC');
        const originalLock = userRepository.withLockedUser;
        let release!: () => void;
        let entered!: () => void;
        const arrived = new Promise<void>((resolve) => {
            entered = resolve;
        });
        const barrier = new Promise<void>((resolve) => {
            release = resolve;
        });
        const lock = vi.spyOn(userRepository, 'withLockedUser').mockImplementationOnce(async (id, action) => {
            entered();
            await barrier;
            return originalLock(id, action);
        });
        const socket = createSocket(socketUrl, {
            auth: { token: account.authorization.slice(7) },
            transports: ['websocket'],
            autoConnect: false,
        });
        const ready = vi.fn();
        socket.on('session-ready', ready);
        const disconnected = new Promise<void>((resolve) => socket.once('disconnect', () => resolve()));
        try {
            socket.connect();
            await arrived;
            lock.mockRestore();
            await request(app).post('/users/logout').set('Authorization', account.authorization).expect(200);
            release();
            await disconnected;
            expect(ready).not.toHaveBeenCalled();
            expect(await io.in(account.id).fetchSockets()).toHaveLength(0);
        } finally {
            lock.mockRestore();
            release();
            socket.disconnect();
        }
    });

    it('replays only the direct refresh successor briefly and ends the session on a later reuse', async () => {
        const account = await sharingAccount('BASIC');
        const login = await request(app)
            .post('/users/login')
            .send({ email: account.email, password: account.password, rememberMe: true })
            .expect(200);
        const original = login.body.data.refreshToken;
        const sessionId = (jwtUtil.verify(login.body.data.accessToken) as { sessionId: string }).sessionId;
        const refresh = (token: string) => request(app).post('/users/refresh').send({ refreshToken: token });
        const expired = await prisma.refreshToken.create({ data: { userId: account.id, expiresAt: new Date(0) } });
        await refresh(expired.id).expect(401);
        const [first, retry] = await Promise.all([refresh(original).expect(200), refresh(original).expect(200)]);
        expect(retry.body.data.refreshToken).toBe(first.body.data.refreshToken);
        expect(
            await prisma.refreshToken.count({
                where: { sessionId, rotatedAt: null, expiresAt: { gt: new Date() } },
            }),
        ).toBe(1);
        await prisma.refreshToken.update({
            where: { id: refreshTokenRowId(original) },
            data: { rotatedAt: new Date(Date.now() - 31_000) },
        });
        await refresh(original).expect(401);
        await refresh(first.body.data.refreshToken).expect(401);
        await request(app)
            .get('/users/check-auth')
            .set('Authorization', `Bearer ${first.body.data.accessToken}`)
            .expect(401);
        expect(await prisma.refreshToken.count({ where: { sessionId } })).toBe(0);
        await request(app).get('/users/check-auth').set('Authorization', account.authorization).expect(200);
    });

    it('keeps only a digest of a refresh token, and does not accept the digest as a token', async () => {
        const account = await sharingAccount('BASIC');
        const login = await request(app)
            .post('/users/login')
            .send({ email: account.email, password: account.password, rememberMe: true })
            .expect(200);
        const sessionId = (jwtUtil.verify(login.body.data.accessToken) as { sessionId: string }).sessionId;
        const row = await prisma.refreshToken.findFirstOrThrow({ where: { sessionId } });
        const refresh = (token: string) => request(app).post('/users/refresh').set('Cookie', `refresh_token=${token}`);

        expect(row.id).not.toBe(login.body.data.refreshToken);
        await refresh(row.id).expect(401);
        await refresh(login.body.data.refreshToken).expect(200);
    });

    it('refreshes a token from before the database kept only digests', async () => {
        const account = await sharingAccount('BASIC');
        const old = await prisma.refreshToken.create({
            data: { userId: account.id, expiresAt: new Date(Date.now() + 60_000) },
        });
        const refresh = (refreshToken: string) => request(app).post('/users/refresh').send({ refreshToken });

        const first = await refresh(old.id).expect(200);

        await refresh(first.body.data.refreshToken).expect(200);
    });

    it('does not issue a refresh credential when logout wins the user lock', async () => {
        const account = await sharingAccount('BASIC');
        const login = await request(app)
            .post('/users/login')
            .send({ email: account.email, password: account.password, rememberMe: true })
            .expect(200);
        const originalLock = userRepository.withLockedUser;
        let release!: () => void;
        let entered!: () => void;
        const arrived = new Promise<void>((resolve) => {
            entered = resolve;
        });
        const barrier = new Promise<void>((resolve) => {
            release = resolve;
        });
        const lock = vi.spyOn(userRepository, 'withLockedUser').mockImplementationOnce(async (id, action) => {
            entered();
            await barrier;
            return originalLock(id, action);
        });
        const refreshing = request(app)
            .post('/users/refresh')
            .send({ refreshToken: login.body.data.refreshToken })
            .then((response) => response);
        try {
            await arrived;
            lock.mockRestore();
            await request(app)
                .post('/users/logout')
                .set('Authorization', `Bearer ${login.body.data.accessToken}`)
                .expect(200);
            release();
            expect((await refreshing).status).toBe(401);
            await request(app).get('/users/check-auth').set('Authorization', account.authorization).expect(200);
        } finally {
            lock.mockRestore();
            release();
            await refreshing;
        }
    });

    it('rejects stale browser account identity without changing data or cookies', async () => {
        const a = await sharingAccount('BASIC');
        const b = await sharingAccount('BASIC');
        const cookie = `access_token=${b.authorization.slice(7)}`;
        const mismatch = await request(app)
            .post('/counters')
            .set('Cookie', cookie)
            .set('X-Account-Id', a.id)
            .send({ title: 'Wrong account' })
            .expect(401);
        expect(mismatch.headers['set-cookie']).toBeUndefined();
        const logout = await request(app)
            .post('/users/logout')
            .set('Cookie', cookie)
            .set('X-Account-Id', a.id)
            .expect(401);
        expect(logout.headers['set-cookie']).toBeUndefined();
        expect(await prisma.counter.count({ where: { userId: b.id } })).toBe(0);
        await request(app).get('/users/check-auth').set('Authorization', b.authorization).expect(200);
        const native = await request(app)
            .get('/users/check-auth')
            .set('Cookie', cookie)
            .set('Authorization', a.authorization)
            .set('X-Account-Id', a.id)
            .expect(200);
        expect(native.body.data.user.id).toBe(a.id);
    });

    it('disconnects an authenticated socket when its access token expires', async () => {
        const account = await sharingAccount('BASIC');
        const { sessionId } = jwtUtil.verify(account.authorization.slice(7)) as { sessionId: string };
        const token = jwtUtil.sign({ id: account.id, email: account.email, sessionVersion: 0, sessionId }, '2s');
        const socket = createSocket(socketUrl, { auth: { token }, transports: ['websocket'], autoConnect: false });
        try {
            const connected = new Promise<void>((resolve) => socket.once('session-ready', resolve));
            socket.connect();
            await connected;
            await vi.waitFor(() => expect(socket.connected).toBe(false), { timeout: 3000 });
        } finally {
            socket.disconnect();
        }
    });

    it('saves the validated metric on create and update, including idempotent retries', async () => {
        const account = await sharingAccount('BASIC');
        const key = randomUUID();
        const create = (metric: string) =>
            request(app)
                .post('/counters')
                .set('Authorization', account.authorization)
                .set('X-Idempotency-Key', key)
                .send({ title: 'Water', metric });
        const created = await create(' '.repeat(81) + 'oz ').expect(201);
        const id = created.body.data.counter.id;
        const readMetric = () => prisma.counter.findUniqueOrThrow({ where: { id }, select: { metric: true } });
        expect(await readMetric()).toEqual({ metric: 'oz' });

        await create('oz').expect(201);
        expect(await prisma.counter.count({ where: { userId: account.id } })).toBe(1);
        await request(app)
            .put(`/counters/update/${id}`)
            .set('Authorization', account.authorization)
            .send({ metric: ' '.repeat(81) + 'ml ' })
            .expect(200);
        expect(await readMetric()).toEqual({ metric: 'ml' });
    });

    it('saves a goal on create, changes it, and removes it', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Water', goal: 4 })
            .expect(201);
        expect(created.body.data.counter.goal).toBe(4);
        const setGoal = (goal: number | null) =>
            request(app)
                .put(`/counters/update/${created.body.data.counter.id}`)
                .set('Authorization', account.authorization)
                .send({ goal })
                .expect(200);
        expect((await setGoal(2.5)).body.data.counter.goal).toBe(2.5);
        await setGoal(null);
        const fetched = await request(app).get('/counters').set('Authorization', account.authorization).expect(200);
        expect(fetched.body.data.counters[0].goal).toBeNull();
    });

    it('keeps the count when a reset rule starts, resets it when the period ends, and counts each new tap', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Water' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const tap = (body: { amount: number; at?: string }) =>
            request(app)
                .put(`/counters/increment/${counterId}`)
                .set('Authorization', account.authorization)
                .send(body)
                .expect(200);
        const setRule = (resetInterval: string | null, resetZone: string | null) =>
            request(app)
                .put(`/counters/update/${counterId}`)
                .set('Authorization', account.authorization)
                .send({ resetInterval, resetZone })
                .expect(200);
        const read = async () =>
            (await request(app).get('/counters').set('Authorization', account.authorization).expect(200)).body.data
                .counters[0];

        await tap({ amount: 3 });
        expect((await setRule('DAILY', 'America/Chicago')).body.data.counter.count).toBe(3);

        // Move the saved period into the past. This has the same effect as a day that ended.
        const yesterday = new Date(Date.now() - 36 * 3_600_000);
        await prisma.counter.update({ where: { id: counterId }, data: { periodStart: yesterday } });
        expect((await read()).count).toBe(0);

        // Two taps arrive together after the reset. A tap made before the reset syncs late.
        await Promise.all([tap({ amount: 1 }), tap({ amount: 1 }), tap({ amount: 5, at: yesterday.toISOString() })]);
        expect((await read()).count).toBe(2);
        const recorded = await prisma.counterChange.aggregate({
            where: { counterId, reset: false },
            _sum: { amount: true },
        });
        expect(recorded._sum.amount?.toNumber()).toBe(10);

        expect((await setRule(null, null)).body.data.counter).toMatchObject({ count: 2, resetInterval: null });
    });

    it('records a manual reset, which also clears the changes that come before it later', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Water' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const at = (time: string) => `2026-01-05T${time}.000Z`;
        const send = async (path: string, body: object) =>
            (
                await request(app)
                    .put(`/counters/${path}`)
                    .set('Authorization', account.authorization)
                    .send(body)
                    .expect(200)
            ).body.data.counter.count;
        const tap = (amount: number, time: string) => send(`increment/${counterId}`, { amount, at: at(time) });
        const read = async () =>
            (
                await request(app)
                    .get(`/counters/${counterId}/changes`)
                    .set('Authorization', account.authorization)
                    .query({ from: at('00:00:00'), to: at('23:00:00') })
                    .expect(200)
            ).body.data;

        await prisma.user.update({ where: { id: account.id }, data: { tier: 'PREMIUM' } });
        await tap(4, '08:30:00');
        await tap(2, '08:40:00');
        // The device that resets did not get the second tap.
        expect(await send(`increment/${counterId}`, { amount: -4, at: at('09:00:10'), reset: true })).toBe(0);
        // A tap in the minute of the reset, and a tap from before the reset that syncs late.
        expect(await tap(1, '09:00:30')).toBe(1);
        expect(await tap(3, '08:45:00')).toBe(1);
        expect(await send(`${counterId}/changes`, { add: [{ amount: 5, at: at('08:50:00') }] })).toBe(1);

        const { changes, countBefore } = await read();
        expect(changes.map(({ amount, reset }: { amount: number; reset?: string }) => [amount, reset])).toEqual([
            [4, undefined],
            [2, undefined],
            [3, undefined],
            [5, undefined],
            [-14, 'MANUAL'],
            [1, undefined],
        ]);
        expect(countBefore).toBe(0);

        // Without the reset, the count has all changes again.
        expect(await send(`${counterId}/changes`, { remove: [changes[4].id] })).toBe(15);
    });

    it('records the reset of each period that ended with a count', async () => {
        const { authorization } = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', authorization)
            .send({ title: 'Water', resetInterval: 'DAILY', resetZone: 'UTC' })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const today = new Date(new Date().setUTCHours(0, 0, 0, 0)).getTime();
        const day = (days: number, hours = 0) => new Date(today + days * 86_400_000 + hours * 3_600_000).toISOString();
        const tap = async (amount: number, at: string) =>
            (
                await request(app)
                    .put(`/counters/increment/${counterId}`)
                    .set('Authorization', authorization)
                    .send({ amount, at })
                    .expect(200)
            ).body.data.counter.count;
        const resets = async () =>
            (
                await request(app)
                    .get(`/counters/${counterId}/changes`)
                    .set('Authorization', authorization)
                    .query({ from: day(-4), to: day(1) })
                    .expect(200)
            ).body.data.changes
                .filter(({ reset }: { reset?: string }) => reset === 'SCHEDULED')
                .map(({ amount, at }: { amount: number; at: string }) => [amount, at]);
        // The count is from three days ago, and nothing changed it since.
        await prisma.counter.update({ where: { id: counterId }, data: { count: 6, periodStart: day(-3) } });

        expect(await resets()).toEqual([[-6, day(-2)]]);

        // Taps of a device that was offline. The day between them had no taps.
        await tap(1, day(-3, 10));
        await tap(2, day(-1, 10));
        expect(await tap(5, day(0))).toBe(5);

        expect(await resets()).toEqual([
            [-7, day(-2)],
            [-2, day(0)],
        ]);
    });

    it('stops a decrease from an older app at zero on a counter that resets', async () => {
        const account = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Water', resetInterval: 'DAILY', resetZone: 'UTC' })
            .expect(201);
        const tap = (amount: number, at?: string) =>
            request(app)
                .put(`/counters/increment/${created.body.data.counter.id}`)
                .set('Authorization', account.authorization)
                .send({ amount, at });

        // Version 1.1.0 sends no version. After a reset, its Reset sends the count of the day before.
        expect((await tap(-37).expect(200)).body.data.counter.count).toBe(0);
        // A tap that 1.1.0 queued has no tap time, also when 1.2.0 sends it after the update.
        expect((await tap(-37).set('X-App-Version', '1.2.0').expect(200)).body.data.counter.count).toBe(0);
        // An app that applies resets can take the count below zero.
        const now = new Date().toISOString();
        expect((await tap(-2, now).set('X-App-Version', '1.2.0').expect(200)).body.data.counter.count).toBe(-2);
    });

    it('starts a rule that changed on a device offline at the time of the change', async () => {
        const account = await sharingAccount('BASIC');
        const authorization = account.authorization;
        const created = await request(app)
            .post('/counters')
            .set('Authorization', authorization)
            .send({ title: 'Water', resetInterval: 'DAILY', resetZone: 'UTC' })
            .expect(201);
        const counter = created.body.data.counter;
        // The device has a count of 8 from the day before. It did not sync on that day.
        const dayBefore = Date.parse(counter.periodStart) - 86_400_000;
        await prisma.counter.update({
            where: { id: counter.id },
            data: { count: 8, periodStart: new Date(dayBefore) },
        });
        const time = (hours: number) => new Date(dayBefore + hours * 3_600_000).toISOString();

        await request(app)
            .put(`/counters/update/${counter.id}`)
            .set('Authorization', authorization)
            .send({ resetInterval: null, resetZone: null, at: time(10) })
            .expect(200);
        const tapped = await request(app)
            .put(`/counters/increment/${counter.id}`)
            .set('Authorization', authorization)
            .send({ amount: 1, at: time(11) })
            .expect(200);

        expect(tapped.body.data.counter.count).toBe(9);
    });

    it('starts a weekly period on the chosen day, and on Monday when no day is sent', async () => {
        const account = await sharingAccount('BASIC');
        const midnight = new Date().setUTCHours(0, 0, 0, 0);
        const today = new Date(midnight).getUTCDay() + 1;
        const daysSince = (weekday: number) => (today - weekday + 7) % 7;
        const start = (weekday: number) => new Date(midnight - daysSince(weekday) * 86_400_000).toISOString();
        const tomorrow = (today % 7) + 1;
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Runs', resetInterval: 'WEEKLY', resetZone: 'UTC', resetWeekday: tomorrow })
            .expect(201);
        expect(created.body.data.counter).toMatchObject({ resetWeekday: tomorrow, periodStart: start(tomorrow) });

        const updated = await request(app)
            .put(`/counters/update/${created.body.data.counter.id}`)
            .set('Authorization', account.authorization)
            .send({ resetInterval: 'WEEKLY', resetZone: 'UTC' })
            .expect(200);
        expect(updated.body.data.counter).toMatchObject({ resetWeekday: 2, periodStart: start(2) });
    });

    it('starts a period at the chosen time', async () => {
        const account = await sharingAccount('BASIC');
        // The reset time is the current minute, so the period of today started at the start of this minute.
        const minuteStart = new Date().setUTCSeconds(0, 0);
        const resetMinute = Math.floor((minuteStart % 86_400_000) / 60_000);
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Runs', resetInterval: 'DAILY', resetZone: 'UTC', resetMinute })
            .expect(201);
        expect(created.body.data.counter).toMatchObject({
            resetMinute,
            periodStart: new Date(minuteStart).toISOString(),
        });
    });

    it('starts the period at the rule start again when a rule change is undone', async () => {
        const account = await sharingAccount('BASIC');
        const now = Date.now();
        const dayStart = (daysAgo: number) => {
            const day = new Date(now - daysAgo * 86_400_000);
            return Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
        };
        // A week that started at midnight UTC two days ago. Weekdays go from 1 (Sunday) to 7.
        const weekly = {
            resetInterval: 'WEEKLY',
            resetZone: 'UTC',
            resetWeekday: new Date(dayStart(2)).getUTCDay() + 1,
            resetMinute: 0,
        };
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Reps', ...weekly })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const tap = (amount: number, at: number) =>
            request(app)
                .put(`/counters/increment/${counterId}`)
                .set('Authorization', account.authorization)
                .send({ amount, at: new Date(at).toISOString() })
                .expect(200);
        const setRule = (rule: object) =>
            request(app)
                .put(`/counters/update/${counterId}`)
                .set('Authorization', account.authorization)
                .send(rule)
                .expect(200);
        await tap(5, dayStart(2) + 3_600_000);
        await tap(3, dayStart(1) + 3_600_000);
        await tap(2, now);
        await setRule({ resetInterval: 'DAILY', resetZone: 'UTC', resetMinute: 0 });
        await setRule(weekly);
        const first = await prisma.counterChange.findFirstOrThrow({ where: { counterId, amount: 5 } });

        const edited = await request(app)
            .put(`/counters/${counterId}/changes`)
            .set('Authorization', account.authorization)
            .send({ remove: [String(first.id)] })
            .expect(200);
        expect(edited.body.data.counter.count).toBe(5);
    });

    it('keeps the count right in History after a change to a longer period', async () => {
        const account = await sharingAccount('BASIC');
        // The daily period starts at the current minute, so a tap 30 minutes ago is in the period before.
        const minuteStart = new Date().setUTCSeconds(0, 0);
        const resetMinute = Math.floor((minuteStart % 86_400_000) / 60_000);
        const created = await request(app)
            .post('/counters')
            .set('Authorization', account.authorization)
            .send({ title: 'Runs', resetInterval: 'DAILY', resetZone: 'UTC', resetMinute })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const tap = (amount: number, at: number) =>
            request(app)
                .put(`/counters/increment/${counterId}`)
                .set('Authorization', account.authorization)
                .send({ amount, at: new Date(at).toISOString() })
                .expect(200);
        await tap(5, minuteStart - 30 * 60_000);
        await tap(3, minuteStart);
        // The month started before the earlier tap, which the count of 3 does not have.
        await request(app)
            .put(`/counters/update/${counterId}`)
            .set('Authorization', account.authorization)
            .send({ resetInterval: 'MONTHLY', resetZone: 'UTC', resetMonthDay: 1, resetMinute: 0 })
            .expect(200);
        const earlier = await prisma.counterChange.findFirstOrThrow({ where: { counterId, amount: 5 } });

        const edited = await request(app)
            .put(`/counters/${counterId}/changes`)
            .set('Authorization', account.authorization)
            .send({ remove: [String(earlier.id)] })
            .expect(200);
        expect(edited.body.data.counter.count).toBe(3);
    });

    it('records the app version that a device session reports', async () => {
        const email = `version.${randomUUID()}@example.com`;
        const password = 'Integration-password1';
        await request(app).post('/users').send({ email, password }).expect(201);
        const login = await request(app)
            .post('/users/login')
            .set('X-App-Version', '1.2.0')
            .send({ email, password, rememberMe: true })
            .expect(200);
        const { accessToken, refreshToken } = login.body.data;
        const versionOf = async (token: string) =>
            (await prisma.refreshToken.findUniqueOrThrow({ where: { id: refreshTokenRowId(token) } })).appVersion;
        expect(await versionOf(refreshToken)).toBe('1.2.0');

        // An updated app reports its new version when it starts.
        await request(app)
            .get('/users/check-auth')
            .set('Authorization', `Bearer ${accessToken}`)
            .set('X-App-Version', '1.3.0')
            .expect(200);
        expect(await versionOf(refreshToken)).toBe('1.3.0');

        // A refresh without the header keeps the last version.
        const refreshed = await request(app).post('/users/refresh').send({ refreshToken }).expect(200);
        expect(await versionOf(refreshed.body.data.refreshToken)).toBe('1.3.0');
    });

    it('persists decimal settings and keeps concurrent shared taps exact and idempotent', async () => {
        const owner = await sharingAccount('PREMIUM');
        const member = await sharingAccount('BASIC');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', owner.authorization)
            .send({ title: 'Water', metric: '16oz water bottle', increment: 0.1, count: 0.1 })
            .expect(201);
        const counterId = created.body.data.counter.id;
        expect(created.body.data.counter).toMatchObject({ metric: '16oz water bottle', increment: 0.1, count: 0.1 });
        const shared = await request(app)
            .post(`/counters/${counterId}/share`)
            .set('Authorization', owner.authorization)
            .expect(200);
        const joined = await request(app)
            .post('/counters/join')
            .set('Authorization', member.authorization)
            .send({ inviteCode: shared.body.data.counter.inviteCode })
            .expect(201);
        expect(joined.body.data.counter).toMatchObject({ metric: '16oz water bottle', increment: 0.1, count: 0.1 });

        const memberSocket = createSocket(socketUrl, {
            auth: { token: member.authorization.replace('Bearer ', '') },
            transports: ['websocket'],
            autoConnect: false,
        });
        try {
            await new Promise<void>((resolve, reject) => {
                memberSocket.once('session-ready', resolve);
                memberSocket.once('connect_error', reject);
                memberSocket.connect();
            });
            let received: ClientCounter | undefined;
            memberSocket.once('counter-update', (counter: ClientCounter) => {
                received = counter;
            });
            await request(app)
                .put(`/counters/update/${counterId}`)
                .set('Authorization', owner.authorization)
                .send({ title: 'Water bottles', increment: 0.25, metric: 'Bottle' })
                .expect(200);
            await vi.waitFor(() =>
                expect(received).toMatchObject({
                    id: counterId,
                    title: 'Water bottles',
                    increment: 0.25,
                    metric: 'Bottle',
                    count: 0.1,
                }),
            );
        } finally {
            memberSocket.disconnect();
        }
        const key = randomUUID();
        const tap = (authorization: string, id: string, amount: number) =>
            request(app)
                .put(`/counters/increment/${counterId}`)
                .set('Authorization', authorization)
                .set('X-Idempotency-Key', id)
                .send({ amount })
                .expect(200);
        await Promise.all([tap(owner.authorization, key, 0.1), tap(member.authorization, randomUUID(), 0.1)]);
        await tap(owner.authorization, key, 0.1);
        let fetched = await request(app).get('/counters').set('Authorization', member.authorization).expect(200);
        expect(fetched.body.data.counters[0]).toMatchObject({ count: 0.3, increment: 0.25, metric: 'Bottle' });
        await tap(member.authorization, randomUUID(), -0.25);
        await request(app)
            .put(`/counters/update/${counterId}`)
            .set('Authorization', owner.authorization)
            .send({ metric: null })
            .expect(200);
        fetched = await request(app).get('/counters').set('Authorization', owner.authorization).expect(200);
        expect(fetched.body.data.counters[0]).toMatchObject({ count: 0.05, increment: 0.25, metric: null });
    });
    it('denies sharing to basic owners and unrelated premium users without changing the counter', async () => {
        const owner = await sharingAccount('BASIC');
        const outsider = await sharingAccount('PREMIUM');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', owner.authorization)
            .send({ title: 'Private counter', count: 7 })
            .expect(201);
        const counter = created.body.data.counter;

        await request(app).post(`/counters/${counter.id}/share`).expect(401);
        await request(app).post(`/counters/${counter.id}/share`).set('Authorization', owner.authorization).expect(403);
        await request(app)
            .post(`/counters/${counter.id}/share`)
            .set('Authorization', outsider.authorization)
            .expect(404);
        expect(await prisma.counter.findUnique({ where: { id: counter.id } })).toMatchObject({
            type: 'PERSONAL',
            inviteCode: null,
            count: new Prisma.Decimal(7),
        });
    });

    it('reuses one invite for concurrent share requests and preserves count updates after sharing', async () => {
        const owner = await sharingAccount('PREMIUM');
        const member = await sharingAccount('PREMIUM');
        const created = await request(app)
            .post('/counters')
            .set('Authorization', owner.authorization)
            .send({ title: 'Share an existing counter', count: 7 })
            .expect(201);
        const counterId = created.body.data.counter.id;
        const share = () => request(app).post(`/counters/${counterId}/share`).set('Authorization', owner.authorization);

        const [first, second] = await Promise.all([share().expect(200), share().expect(200)]);
        const inviteCode = first.body.data.counter.inviteCode;
        expect(inviteCode).toMatch(/^[0-9a-f-]{36}$/);
        expect(second.body.data.counter.inviteCode).toBe(inviteCode);
        await request(app)
            .post('/counters/join')
            .set('Authorization', member.authorization)
            .send({ inviteCode })
            .expect(201);

        // An owner can still have a PERSONAL snapshot when another device starts sharing.
        await Promise.all(
            [owner, member].map(({ authorization }) =>
                request(app)
                    .put(`/counters/increment/${counterId}`)
                    .set('Authorization', authorization)
                    .send({ amount: 1 })
                    .expect(200),
            ),
        );
        const forwarded = await request(app)
            .post(`/counters/${counterId}/share`)
            .set('Authorization', member.authorization)
            .expect(200);
        expect(forwarded.body.data.counter.inviteCode).toBe(inviteCode);
        expect(await prisma.counter.findUnique({ where: { id: counterId } })).toMatchObject({
            count: new Prisma.Decimal(9),
            type: 'SHARED',
            inviteCode,
        });
    });

    it('lets Basic participants forward an established invite, but not outsiders or former participants', async () => {
        const owner = await sharingAccount('BASIC');
        const member = await sharingAccount('BASIC');
        const outsider = await sharingAccount('PREMIUM');
        const counter = await prisma.counter.create({
            data: { title: 'Established counter', userId: owner.id, type: 'SHARED', inviteCode: randomUUID() },
        });
        const share = (authorization: string) =>
            request(app).post(`/counters/${counter.id}/share`).set('Authorization', authorization);
        await share(owner.authorization).expect(403);
        await request(app)
            .post('/counters/join')
            .set('Authorization', member.authorization)
            .send({ inviteCode: counter.inviteCode })
            .expect(201);
        // Forwarding an established link has no new tier or email-verification requirement.
        await prisma.user.updateMany({ where: { id: { in: [owner.id, member.id] } }, data: { emailVerifiedAt: null } });
        for (const account of [owner, member]) {
            const forwarded = await share(account.authorization).expect(200);
            expect(forwarded.body.data.counter.inviteCode).toBe(counter.inviteCode);
        }
        await share(outsider.authorization).expect(404);
        await request(app)
            .put(`/counters/remove-shared/${counter.id}`)
            .set('Authorization', member.authorization)
            .expect(200);
        await share(member.authorization).expect(404);
        await share(owner.authorization).expect(403);
    });

    it('keeps joined counters usable after Premium expires and limits only new joins', async () => {
        const owner = await sharingAccount('PREMIUM');
        const member = await sharingAccount('PREMIUM');
        const counters = await Promise.all(
            [1, 2, 3].map((number) =>
                prisma.counter.create({
                    data: { title: `Counter ${number}`, userId: owner.id, type: 'SHARED', inviteCode: randomUUID() },
                }),
            ),
        );
        const join = (inviteCode: string) =>
            request(app).post('/counters/join').set('Authorization', member.authorization).send({ inviteCode });
        for (const counter of counters.slice(0, 2)) await join(counter.inviteCode!).expect(201);
        await prisma.user.update({
            where: { id: member.id },
            data: { premiumExpiresAt: new Date(Date.now() - 60_000) },
        });
        await join(counters[2].inviteCode!).expect(403);
        for (const counter of counters.slice(0, 2)) {
            await join(counter.inviteCode!).expect(200);
            await request(app)
                .put(`/counters/increment/${counter.id}`)
                .set('Authorization', member.authorization)
                .send({ amount: 1 })
                .expect(200);
        }
        const snapshot = await request(app).get('/counters').set('Authorization', member.authorization).expect(200);
        expect(snapshot.body.data.counters.map((counter: ClientCounter) => [counter.id, counter.count]).sort()).toEqual(
            counters
                .slice(0, 2)
                .map((counter) => [counter.id, 1])
                .sort(),
        );
    });

    it('normalizes mixed-case email registration and login while rejecting a case-insensitive duplicate', async () => {
        const email = `Mixed.${randomUUID()}@Example.COM`;
        const password = 'Integration-password1';

        const registration = await request(app).post('/users').send({ email, password });
        expect(registration.status).toBe(201);
        expect(registration.body.data.user.email).toBe(email.toLowerCase());

        const login = await request(app).post('/users/login').send({ email: email.toUpperCase(), password });
        expect(login.status).toBe(200);
        expect(login.body.data.user.email).toBe(email.toLowerCase());

        const duplicate = await request(app).post('/users').send({ email: email.toUpperCase(), password });
        expect(duplicate.status).toBe(422);
        expect(await prisma.user.count({ where: { email: email.toLowerCase() } })).toBe(1);
    });

    it('moves a bcrypt password to scrypt at the next sign-in', async () => {
        const email = `bcrypt.${randomUUID()}@example.com`;
        const password = 'Integration-password1';
        await prisma.user.create({ data: { email, password: await bcrypt.hash(password, 4) } });

        await request(app).post('/users/login').send({ email, password }).expect(200);

        expect((await prisma.user.findUniqueOrThrow({ where: { email } })).password).toMatch(/^scrypt-v1\$/);
        await request(app).post('/users/login').send({ email, password }).expect(200);
    });

    it('consumes email codes and invalidates sessions after a password reset', async () => {
        const email = `email-auth.${randomUUID()}@example.com`;
        const password = 'Integration-password1';
        const newPassword = `New-password1${'é'.repeat(100)}`;
        const verificationCode = '123456';
        const resetCode = '654321';

        const registration = await request(app).post('/users').send({ email, password });
        expect(registration.status).toBe(201);

        const user = await prisma.user.findUniqueOrThrow({ where: { email } });
        await expect
            .poll(() => prisma.emailOtp.count({ where: { userId: user.id, purpose: 'EMAIL_VERIFICATION' } }))
            .toBe(1);
        await prisma.emailOtp.upsert({
            where: { userId_purpose: { userId: user.id, purpose: 'EMAIL_VERIFICATION' } },
            create: {
                userId: user.id,
                purpose: 'EMAIL_VERIFICATION',
                digest: digestEmailOtp(user.id, 'EMAIL_VERIFICATION', verificationCode),
                expiresAt: new Date(Date.now() + 60_000),
            },
            update: {
                digest: digestEmailOtp(user.id, 'EMAIL_VERIFICATION', verificationCode),
                expiresAt: new Date(Date.now() + 60_000),
                consumedAt: null,
                attempts: 0,
            },
        });

        const verification = await request(app).post('/users/verify-email').send({
            email,
            code: verificationCode,
        });
        expect(verification.status).toBe(200);

        const verifiedUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        const verificationToken = await prisma.emailOtp.findUniqueOrThrow({
            where: { userId_purpose: { userId: user.id, purpose: 'EMAIL_VERIFICATION' } },
        });
        expect(verifiedUser.emailVerifiedAt).toBeInstanceOf(Date);
        expect(verificationToken.consumedAt).toBeInstanceOf(Date);

        const replay = await request(app).post('/users/verify-email').send({ email, code: verificationCode });
        expect(replay.status).toBe(422);

        const login = await request(app).post('/users/login').send({ email, password, rememberMe: true });
        expect(login.status).toBe(200);
        const { accessToken, refreshToken } = login.body.data;

        await prisma.emailOtp.create({
            data: {
                userId: user.id,
                purpose: 'PASSWORD_RESET',
                digest: digestEmailOtp(user.id, 'PASSWORD_RESET', resetCode),
                expiresAt: new Date(Date.now() + 60_000),
            },
        });

        await request(app).post('/users/reset-password/verify').send({ email, code: resetCode }).expect(200);
        const checkedCode = await prisma.emailOtp.findUniqueOrThrow({
            where: { userId_purpose: { userId: user.id, purpose: 'PASSWORD_RESET' } },
        });
        expect(checkedCode.consumedAt).toBeNull();

        const reset = await request(app).post('/users/reset-password').send({
            email,
            code: resetCode,
            password: newPassword,
        });
        expect(reset.status).toBe(200);

        await request(app).post('/users/reset-password/verify').send({ email, code: resetCode }).expect(422);
        await request(app)
            .post('/users/reset-password')
            .send({ email, code: resetCode, password: 'Another-password1' })
            .expect(422);

        const oldAccess = await request(app).get('/counters').set('Authorization', `Bearer ${accessToken}`);
        const oldRefresh = await request(app).post('/users/refresh').send({ refreshToken });
        expect(oldAccess.status).toBe(401);
        expect(oldRefresh.status).toBe(401);

        const updatedUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        expect(updatedUser.sessionVersion).toBe(1);
        expect(await prisma.refreshToken.count({ where: { userId: user.id } })).toBe(0);

        const newLogin = await request(app).post('/users/login').send({ email, password: newPassword });
        expect(newLogin.status).toBe(200);
        await request(app)
            .post('/users/login')
            .send({ email, password: `${newPassword}x` })
            .expect(401);
    });

    it('rejects the current password without consuming a valid reset code', async () => {
        const email = `password-reuse.${randomUUID()}@example.com`;
        const password = 'Integration-password1';
        const newPassword = 'New-integration-password1';
        const resetCode = '654321';

        const registration = await request(app).post('/users').send({ email, password });
        expect(registration.status).toBe(201);

        const user = await prisma.user.findUniqueOrThrow({ where: { email } });
        await prisma.emailOtp.create({
            data: {
                userId: user.id,
                purpose: 'PASSWORD_RESET',
                digest: digestEmailOtp(user.id, 'PASSWORD_RESET', resetCode),
                expiresAt: new Date(Date.now() + 60_000),
            },
        });

        const reused = await request(app).post('/users/reset-password').send({ email, code: resetCode, password });
        expect(reused.status).toBe(422);

        const reset = await request(app)
            .post('/users/reset-password')
            .send({ email, code: resetCode, password: newPassword });
        expect(reset.status).toBe(200);

        const oldLogin = await request(app).post('/users/login').send({ email, password });
        const newLogin = await request(app).post('/users/login').send({ email, password: newPassword });
        expect(oldLogin.status).toBe(401);
        expect(newLogin.status).toBe(200);
    });

    it('shares reset-code attempt limits between verification and saving, and rejects expired codes', async () => {
        const email = `reset-attempts.${randomUUID()}@example.com`;
        const password = 'Integration-password1';
        const code = '123456';
        await request(app).post('/users').send({ email, password }).expect(201);
        const user = await prisma.user.findUniqueOrThrow({ where: { email } });
        const where = { userId_purpose: { userId: user.id, purpose: 'PASSWORD_RESET' as const } };
        await prisma.emailOtp.create({
            data: {
                userId: user.id,
                purpose: 'PASSWORD_RESET',
                digest: digestEmailOtp(user.id, 'PASSWORD_RESET', code),
                expiresAt: new Date(Date.now() - 1_000),
            },
        });
        await request(app).post('/users/reset-password/verify').send({ email, code }).expect(422);
        await prisma.emailOtp.update({ where, data: { expiresAt: new Date(Date.now() + 60_000) } });
        for (let attempt = 0; attempt < 5; attempt += 1) {
            await request(app)
                .post(attempt % 2 === 0 ? '/users/reset-password/verify' : '/users/reset-password')
                .send({ email, code: '000000', password: 'New-password123' })
                .expect(422);
        }
        await request(app).post('/users/reset-password/verify').send({ email, code }).expect(422);
        await request(app).post('/users/reset-password').send({ email, code, password: 'New-password123' }).expect(422);
        expect((await prisma.emailOtp.findUniqueOrThrow({ where })).attempts).toBe(5);
        await request(app).post('/users/login').send({ email, password }).expect(200);
    });

    it('locks an email code after five incorrect attempts', async () => {
        const email = `email-attempts.${randomUUID()}@example.com`;
        const password = 'Integration-password1';
        const code = '123456';

        const registration = await request(app).post('/users').send({ email, password });
        expect(registration.status).toBe(201);

        const user = await prisma.user.findUniqueOrThrow({ where: { email } });
        await expect
            .poll(() => prisma.emailOtp.count({ where: { userId: user.id, purpose: 'EMAIL_VERIFICATION' } }))
            .toBe(1);
        await prisma.emailOtp.update({
            where: { userId_purpose: { userId: user.id, purpose: 'EMAIL_VERIFICATION' } },
            data: {
                digest: digestEmailOtp(user.id, 'EMAIL_VERIFICATION', code),
                expiresAt: new Date(Date.now() + 60_000),
                consumedAt: null,
                attempts: 0,
            },
        });

        for (let attempt = 0; attempt < 5; attempt += 1) {
            const invalid = await request(app).post('/users/verify-email').send({ email, code: '000000' });
            expect(invalid.status).toBe(422);
        }

        const locked = await request(app).post('/users/verify-email').send({ email, code });
        expect(locked.status).toBe(422);

        const [updatedUser, otp] = await Promise.all([
            prisma.user.findUniqueOrThrow({ where: { id: user.id } }),
            prisma.emailOtp.findUniqueOrThrow({
                where: { userId_purpose: { userId: user.id, purpose: 'EMAIL_VERIFICATION' } },
            }),
        ]);
        expect(updatedUser.emailVerifiedAt).toBeNull();
        expect(otp.attempts).toBe(5);
    });

    it('replays an idempotent personal-counter create and cascades account cleanup', async () => {
        const suffix = randomUUID();
        const email = `remember.${suffix}@example.com`;
        const password = 'Integration-password1';
        const counterId = randomUUID();
        const idempotencyKey = `create-personal-${suffix}`;
        const agent = request.agent(app);

        const registration = await agent.post('/users').send({ email, password });
        expect(registration.status).toBe(201);

        const login = await agent.post('/users/login').send({ email, password, rememberMe: true });
        expect(login.status).toBe(200);
        expect(login.body.data.refreshToken).toEqual(expect.any(String));

        const { accessToken, refreshToken, user } = login.body.data;
        const createCounter = () =>
            agent
                .post('/counters')
                .set('Authorization', `Bearer ${accessToken}`)
                .set('X-Idempotency-Key', idempotencyKey)
                .send({ id: counterId, title: 'Idempotent personal counter' });

        const firstCreate = await createCounter();
        const replayedCreate = await createCounter();

        expect(firstCreate.status).toBe(201);
        expect(replayedCreate.status).toBe(201);

        const [counterCount, idempotencyLogs] = await Promise.all([
            prisma.counter.count({ where: { id: counterId, userId: user.id } }),
            prisma.idempotencyLog.findMany({ where: { key: idempotencyKey } }),
        ]);
        expect(counterCount).toBe(1);
        expect(idempotencyLogs).toHaveLength(1);
        expect(idempotencyLogs[0]).toEqual(
            expect.objectContaining({
                key: idempotencyKey,
                userId: user.id,
                status: 'COMPLETED',
                responseStatus: 201,
                responseBody: null,
            }),
        );

        const bearerGet = await request(app).get('/counters').set('Authorization', `Bearer ${accessToken}`);
        expect(bearerGet.status).toBe(200);
        expect(bearerGet.body.data.counters).toHaveLength(1);
        expect(bearerGet.body.data.counters[0]).toEqual(expect.objectContaining({ id: counterId, userId: user.id }));

        expect(
            await prisma.refreshToken.count({ where: { id: refreshTokenRowId(refreshToken), userId: user.id } }),
        ).toBe(1);

        const deletion = await request(app).delete('/users').set('Authorization', `Bearer ${accessToken}`);
        expect(deletion.status).toBe(200);
        expect(deletion.body).toEqual({ success: true });

        const [usersAfterDelete, countersAfterDelete, tokensAfterDelete, logsAfterDelete] = await Promise.all([
            prisma.user.count({ where: { id: user.id } }),
            prisma.counter.count({ where: { userId: user.id } }),
            prisma.refreshToken.count({ where: { userId: user.id } }),
            prisma.idempotencyLog.count({ where: { userId: user.id } }),
        ]);
        expect({
            users: usersAfterDelete,
            counters: countersAfterDelete,
            refreshTokens: tokensAfterDelete,
            idempotencyLogs: logsAfterDelete,
        }).toEqual({ users: 0, counters: 0, refreshTokens: 0, idempotencyLogs: 0 });
    });

    it('persists shared-counter membership and excludes a removed share from subsequent reads', async () => {
        const suffix = randomUUID();
        const password = 'Integration-password1';
        const ownerEmail = `owner.${suffix}@example.com`;
        const memberEmail = `member.${suffix}@example.com`;
        const counterId = randomUUID();
        const ownerAgent = request.agent(app);
        const memberAgent = request.agent(app);

        const ownerRegistration = await ownerAgent.post('/users').send({ email: ownerEmail, password });
        const memberRegistration = await memberAgent.post('/users').send({ email: memberEmail, password });
        expect(ownerRegistration.status).toBe(201);
        expect(memberRegistration.status).toBe(201);

        const ownerLogin = await ownerAgent.post('/users/login').send({ email: ownerEmail, password });
        const memberLogin = await memberAgent.post('/users/login').send({ email: memberEmail, password });
        expect(ownerLogin.status).toBe(200);
        expect(memberLogin.status).toBe(200);

        const owner = ownerLogin.body.data.user;
        const member = memberLogin.body.data.user;
        const ownerAccessToken = ownerLogin.body.data.accessToken;
        const memberAccessToken = memberLogin.body.data.accessToken;

        await prisma.user.update({ where: { id: owner.id }, data: { tier: 'PREMIUM', emailVerifiedAt: new Date() } });
        await prisma.user.update({ where: { id: member.id }, data: { emailVerifiedAt: new Date() } });

        const createShared = await ownerAgent
            .post('/counters')
            .set('Authorization', `Bearer ${ownerAccessToken}`)
            .send({
                id: counterId,
                title: 'Real shared counter',
            });
        expect(createShared.status).toBe(201);
        const shared = await ownerAgent
            .post(`/counters/${counterId}/share`)
            .set('Authorization', `Bearer ${ownerAccessToken}`);
        expect(shared.status).toBe(200);
        const inviteCode = shared.body.data.counter.inviteCode;

        const joinShared = await memberAgent
            .post('/counters/join')
            .set('Authorization', `Bearer ${memberAccessToken}`)
            .send({ inviteCode });
        expect(joinShared.status).toBe(201);

        const acceptedShare = await prisma.counterShare.findUnique({
            where: { counterId_userId: { counterId, userId: member.id } },
        });
        expect(acceptedShare).toEqual(expect.objectContaining({ counterId, userId: member.id, status: 'ACCEPTED' }));

        const countersAfterJoin = await memberAgent
            .get('/counters')
            .set('Authorization', `Bearer ${memberAccessToken}`);
        expect(countersAfterJoin.status).toBe(200);
        expect(countersAfterJoin.body.data.counters.map(({ id }: { id: string }) => id)).toContain(counterId);

        const removeShare = await memberAgent
            .put(`/counters/remove-shared/${counterId}`)
            .set('Authorization', `Bearer ${memberAccessToken}`);
        expect(removeShare.status).toBe(200);

        const rejectedShare = await prisma.counterShare.findUnique({
            where: { counterId_userId: { counterId, userId: member.id } },
        });
        expect(rejectedShare?.status).toBe('REJECTED');

        const countersAfterRemoval = await memberAgent
            .get('/counters')
            .set('Authorization', `Bearer ${memberAccessToken}`);
        expect(countersAfterRemoval.status).toBe(200);
        expect(countersAfterRemoval.body.data.counters.map(({ id }: { id: string }) => id)).not.toContain(counterId);
    });
});
