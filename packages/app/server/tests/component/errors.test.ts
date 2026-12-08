import { REQUEST_FAILED_MESSAGE } from '@tally/core';
import { expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';

it.each([
    ['malformed JSON', 'application/json', 'parser-secret', 400],
    ['oversized JSON', 'application/json', JSON.stringify({ value: 'x'.repeat(102_400) }), 413],
    ['unsupported charset', 'application/json; charset=unsupported', '{}', 415],
] as const)('returns a safe client error for %s', async (_name, contentType, body, status) => {
    const response = await request(app).post('/users/login').set('Content-Type', contentType).send(body);

    expect(response.status).toBe(status);
    expect(response.body).toEqual({ success: false, message: REQUEST_FAILED_MESSAGE });
});

it('publishes the minimum app version from the environment', async () => {
    vi.stubEnv('MIN_APP_VERSION', '1.2.0');
    const response = await request(app).get('/health/app');
    vi.unstubAllEnvs();

    expect(response.body.data).toEqual({ minimumVersion: '1.2.0' });
});
