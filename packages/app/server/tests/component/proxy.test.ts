import request from 'supertest';
import { expect, it } from 'vitest';

import app from '../../src/app.js';

// Cloudflare adds the client address. Render's proxy adds the Cloudflare address after it.
it('counts a request for the address that Cloudflare adds, not for a proxy or a header of the client', async () => {
    const remaining = async (forwarded: string) =>
        Number((await request(app).get('/health').set('X-Forwarded-For', forwarded)).headers['ratelimit-remaining']);

    const first = await remaining('198.51.100.1, 203.0.113.9, 173.245.48.5');
    const second = await remaining('198.51.100.2, 203.0.113.9, 173.245.48.6');

    expect(second).toBe(first - 1);
});
