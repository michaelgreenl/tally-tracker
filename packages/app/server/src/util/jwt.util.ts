import jwt from 'jsonwebtoken';

import type { StringValue } from 'ms';

const { JWT_SECRET } = process.env;

// The claims that each access token has.
type AccessToken = { id: string; sessionVersion: number; sessionId: string; exp: number };

export default {
    // expiresIn defaults to 45m (when refresh tokens are in play).
    // Pass '1d' for browser sessions without remember me.
    sign: (payload = {}, expiresIn: StringValue = '45m') =>
        jwt.sign(payload, JWT_SECRET as string, {
            expiresIn,
            issuer: 'reaction-api',
            audience: 'reaction-client',
        }),
    // Checks the signature, the expiry, and the claims of an access token. It throws for a token that fails a check.
    verify: (token: string) => {
        const decoded = jwt.verify(token, JWT_SECRET as string, {
            issuer: 'reaction-api',
            audience: 'reaction-client',
        });
        if (
            typeof decoded === 'string' ||
            typeof decoded.id !== 'string' ||
            !decoded.id ||
            typeof decoded.sessionVersion !== 'number' ||
            typeof decoded.sessionId !== 'string' ||
            typeof decoded.exp !== 'number'
        ) {
            throw new Error('Invalid token payload');
        }
        return decoded as AccessToken;
    },
};
