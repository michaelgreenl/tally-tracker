import { hashPassword } from '../../src/util/password.util.js';
import { TEST_USER_ID } from './counter.fixture.js';

import type { User } from '@prisma/client';

const hashedPassword = await hashPassword('password123');

export const buildUser = (overrides: Partial<User> = {}): User => ({
    id: TEST_USER_ID,
    email: 'test@test.com',
    password: hashedPassword,
    username: null,
    usernameKey: null,
    googleSubject: null,
    appleSubject: null,
    appleRefreshToken: null,
    appleCredentialUpdatedAt: null,
    tier: 'BASIC',
    emailVerifiedAt: null,
    sessionVersion: 0,
    premiumExpiresAt: null,
    billingCheckedAt: null,
    billingSandbox: false,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
});
