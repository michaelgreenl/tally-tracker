import { randomUUID } from 'crypto';

import type { CounterShare, RefreshToken } from '@prisma/client';
import type { CounterTypeType as CounterType } from '@tally/core';

type CounterFixture = {
    id: string;
    title: string;
    count: number;
    metric: string | null;
    increment: number;
    goal: number | null;
    resetInterval: 'DAILY' | 'WEEKLY' | 'MONTHLY' | null;
    resetZone: string | null;
    resetWeekday: number | null;
    resetMonthDay: number | null;
    resetMinute: number | null;
    periodStart: string | null;
    color: string | null;
    type: CounterType;
    inviteCode: string | null;
    userId: string;
    createdAt: Date;
    updatedAt: Date;
    shares: CounterShare[];
    owner: {
        id: string;
        email: string;
    };
};

export const TEST_COUNTER_ID = randomUUID();
export const TEST_USER_ID = randomUUID();
export const TEST_OTHER_USER_ID = randomUUID();
const TEST_SHARE_ID = randomUUID();
export const TEST_REFRESH_TOKEN_ID = randomUUID();

export const buildCounter = (overrides: Partial<CounterFixture> = {}): CounterFixture => ({
    id: TEST_COUNTER_ID,
    title: 'Test Counter',
    count: 0,
    metric: null,
    increment: 1,
    goal: null,
    resetInterval: null,
    resetZone: null,
    resetWeekday: null,
    resetMonthDay: null,
    resetMinute: null,
    periodStart: null,
    color: null,
    type: 'PERSONAL' as CounterType,
    inviteCode: null,
    userId: TEST_USER_ID,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    shares: [] as CounterShare[],
    owner: { id: TEST_USER_ID, email: 'test@test.com' },
    ...overrides,
});

export const buildShare = (overrides: Partial<CounterShare> = {}): CounterShare => ({
    id: TEST_SHARE_ID,
    status: 'ACCEPTED',
    counterId: TEST_COUNTER_ID,
    userId: TEST_OTHER_USER_ID,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
});

export const buildRefreshToken = (overrides: Partial<RefreshToken> = {}): RefreshToken => ({
    id: TEST_REFRESH_TOKEN_ID,
    sessionId: randomUUID(),
    appVersion: null,
    userId: TEST_USER_ID,
    rotatedAt: null,
    replacementId: null,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    createdAt: new Date('2026-01-01'),
    ...overrides,
});
