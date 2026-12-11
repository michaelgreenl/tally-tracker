import type { Request } from 'express';

// The access token of a request. Native apps send a Bearer token, and browsers send the cookie. The Bearer token wins.
export const readAccessToken = (req: Request): string | undefined =>
    req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : req.cookies?.access_token;
