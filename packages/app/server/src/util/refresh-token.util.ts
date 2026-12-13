import { createHash, createHmac, randomBytes } from 'node:crypto';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// The database keeps the SHA-256 digest of a refresh token as the row ID, so a copy of the table gives no session.
// shortcut: a token from before this change is a UUID and is its own row ID. Remove this branch, the UUID form in
// user.schema.ts, and the ID default in token.prisma 30 days after the deploy, when each such token has expired.
export const refreshTokenRowId = (token: string) =>
    UUID.test(token) ? token : createHash('sha256').update(token).digest('hex');

export const newRefreshToken = () => randomBytes(32).toString('base64url');

// The token that replaces `token` at a refresh. It comes from `token` and the server secret, so a repeated request
// gets the same token, and the database needs no copy of it.
export const nextRefreshToken = (token: string) =>
    createHmac('sha256', process.env.JWT_SECRET as string)
        .update(`refresh-token:${token}`)
        .digest('base64url');
