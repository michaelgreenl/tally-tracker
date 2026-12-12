import { randomUUID } from 'node:crypto';
import request from 'supertest';
import rateLimit from 'express-rate-limit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../../src/app.js';
import prisma from '../../src/db/prisma.js';
import { loginRateLimitStore } from '../../src/db/login-rate-limit.store.js';
import { sendEmailOtp } from '../../src/services/email.service.js';

vi.mock('../../src/services/email.service.js', () => ({ sendEmailOtp: vi.fn().mockResolvedValue(undefined) }));

afterEach(() => {
    vi.unstubAllEnvs();
});

it('limits the History saves of one account', { timeout: 30_000 }, async () => {
    const email = `history.${randomUUID()}@example.com`;
    const password = 'New-password123';
    await request(app).post('/users').send({ email, password }).expect(201);
    const login = await request(app).post('/users/login').send({ email, password }).expect(200);
    vi.stubEnv('NODE_ENV', 'production');
    const save = () =>
        request(app)
            .put(`/counters/${randomUUID()}/changes`)
            .set('Authorization', `Bearer ${login.body.data.accessToken}`)
            .send({ add: 'none' });

    for (let attempt = 1; attempt <= 100; attempt++) await save().expect(422);
    await save().expect(429);
});

it('gives each signed-in account its own general limit on a shared network', { timeout: 30_000 }, async () => {
    const authorizations: string[] = [];
    for (const name of ['first', 'second']) {
        const registration = await request(app)
            .post('/users')
            .send({ email: `network.${name}.${randomUUID()}@example.com`, password: 'New-password123' })
            .expect(201);
        authorizations.push(`Bearer ${registration.body.data.accessToken}`);
    }
    vi.stubEnv('NODE_ENV', 'production');
    const remaining = async (authorization: string) => {
        const response = await request(app)
            .get('/counters')
            .set('X-Forwarded-For', '198.51.100.60')
            .set('Authorization', authorization)
            .expect(200);
        return response.headers['ratelimit-remaining'];
    };
    const first = await remaining(authorizations[0]);
    expect(await remaining(authorizations[1])).toBe(first);
});

// Allow the real password checks to finish when hashing runs on one worker.
describe('Production login limits', { timeout: 30_000 }, () => {
    it('shares an account limit across casing and IPs, counts success, and permits login after expiry', async () => {
        const email = `limits.${randomUUID()}@example.com`;
        const password = 'New-password123';
        await request(app).post('/users').send({ email, password }).expect(201);
        vi.stubEnv('NODE_ENV', 'production');
        for (let attempt = 1; attempt <= 9; attempt++) {
            await request(app)
                .post('/users/login')
                .set('X-Forwarded-For', `198.51.100.${attempt}`)
                .send({ email: attempt % 2 ? ` ${email.toUpperCase()} ` : email, password: 'Wrong-password1' })
                .expect(401);
        }
        await request(app)
            .post('/users/login')
            .set('X-Forwarded-For', '198.51.100.10')
            .send({ email, password })
            .expect(200);
        expect((await prisma.loginRateLimit.aggregate({ _max: { hits: true } }))._max.hits).toBe(10);
        const blocked = await request(app)
            .post('/users/login')
            .set('X-Forwarded-For', '198.51.100.12')
            .send({ email, password })
            .expect(429);
        expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
        expect(blocked.headers['set-cookie']).toBeUndefined();

        await prisma.loginRateLimit.updateMany({ data: { resetAt: new Date('2020-01-01') } });
        await request(app)
            .post('/users/login')
            .set('X-Forwarded-For', '198.51.100.13')
            .send({ email, password })
            .expect(200);
        const active = await prisma.loginRateLimit.findMany({ where: { resetAt: { gt: new Date() } } });
        expect(active.map((row) => row.hits)).toEqual([1, 1]);
    });

    it('limits one IP across different accounts under concurrent login attempts', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        const responses = await Promise.all(
            Array.from({ length: 31 }, (_, attempt) =>
                request(app)
                    .post('/users/login')
                    .set('X-Forwarded-For', '203.0.113.1')
                    .send({ email: `unknown-${attempt}@example.com`, password: 'Wrong-password1' }),
            ),
        );
        expect(responses.map((response) => response.status).sort()).toEqual([...Array(30).fill(401), 429]);
        // The limit counts the client IP that the proxy sends. A request from another IP is not limited.
        await request(app)
            .post('/users/login')
            .set('X-Forwarded-For', '203.0.113.9')
            .send({ email: 'unknown-other@example.com', password: 'Wrong-password1' })
            .expect(401);
    });

    it('sends at most 3 reset codes to one address from any IP, and answers each request the same way', async () => {
        const email = `codes.${randomUUID()}@example.com`;
        const resetCodes = () =>
            vi.mocked(sendEmailOtp).mock.calls.filter(([to, , purpose]) => to === email && purpose === 'PASSWORD_RESET')
                .length;
        await request(app).post('/users').send({ email, password: 'New-password123' }).expect(201);
        vi.stubEnv('NODE_ENV', 'production');
        vi.stubEnv('EMAIL_OTP_SECRET', 'email-otp-test-secret');
        const responses = [];
        for (let attempt = 1; attempt <= 4; attempt++) {
            responses.push(
                await request(app)
                    .post('/users/reset-password/request')
                    .set('X-Forwarded-For', `198.51.100.${20 + attempt}`)
                    .send({ email: attempt % 2 ? email.toUpperCase() : email })
                    .expect(200),
            );
        }
        // The same answer each time, so a flood shows no account.
        expect(new Set(responses.map((response) => JSON.stringify(response.body))).size).toBe(1);
        await expect.poll(resetCodes).toBe(3);
        await new Promise((resolve) => setTimeout(resolve, 300));
        expect(resetCodes()).toBe(3);
    });

    it('keeps the code limits of email checks and password resets apart', async () => {
        const email = `kinds.${randomUUID()}@example.com`;
        await request(app).post('/users').send({ email, password: 'New-password123' }).expect(201);
        vi.stubEnv('NODE_ENV', 'production');
        vi.stubEnv('EMAIL_OTP_SECRET', 'email-otp-test-secret');
        for (let attempt = 1; attempt <= 3; attempt++) {
            await request(app)
                .post('/users/verify-email/request')
                .set('X-Forwarded-For', `198.51.100.${40 + attempt}`)
                .send({ email })
                .expect(200);
        }
        await request(app)
            .post('/users/reset-password/request')
            .set('X-Forwarded-For', '198.51.100.44')
            .send({ email })
            .expect(200);

        await expect
            .poll(() =>
                vi
                    .mocked(sendEmailOtp)
                    .mock.calls.some(([to, , purpose]) => to === email && purpose === 'PASSWORD_RESET'),
            )
            .toBe(true);
    });

    it('limits password resets from one IP with the login limit', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        const responses = await Promise.all(
            Array.from({ length: 31 }, () =>
                request(app)
                    .post('/users/reset-password')
                    .set('X-Forwarded-For', '203.0.113.2')
                    .send({
                        email: `unknown-${randomUUID()}@example.com`,
                        code: '000000',
                        password: 'New-password123',
                    }),
            ),
        );
        expect(responses.map((response) => response.status).sort()).toEqual([...Array(30).fill(422), 429]);
    });

    it('lets one network send 30 sign-up and code requests in 15 minutes', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        const responses = await Promise.all(
            Array.from({ length: 31 }, () =>
                request(app)
                    .post('/users/reset-password/request')
                    .set('X-Forwarded-For', '203.0.113.3')
                    .send({ email: `unknown-${randomUUID()}@example.com` }),
            ),
        );
        expect(responses.map((response) => response.status).sort()).toEqual([...Array(30).fill(200), 429]);
    });

    it('shares atomic counts across separate store instances', async () => {
        const stores = [loginRateLimitStore('shared-test'), loginRateLimitStore('shared-test')];
        for (const store of stores) rateLimit({ store, windowMs: 60_000 });
        const counts = await Promise.all(
            Array.from({ length: 20 }, (_, index) => stores[index % 2].increment('same-client')),
        );
        expect(counts.map((result) => result.totalHits).sort((a, b) => a - b)).toEqual(
            Array.from({ length: 20 }, (_, index) => index + 1),
        );
        const restarted = loginRateLimitStore('shared-test');
        rateLimit({ store: restarted, windowMs: 60_000 });
        expect((await restarted.increment('same-client')).totalHits).toBe(21);
    });
});
