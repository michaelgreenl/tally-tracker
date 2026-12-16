import { Counter, CounterShare, HexColor, ResetIntervalType, User } from './index';

export type ClientUser = Omit<
    User,
    | 'password'
    | 'usernameKey'
    | 'googleSubject'
    | 'appleSubject'
    | 'appleRefreshToken'
    | 'appleCredentialUpdatedAt'
    | 'createdAt'
    | 'updatedAt'
    | 'emailVerifiedAt'
    | 'sessionVersion'
    | 'premiumExpiresAt'
    | 'billingCheckedAt'
    | 'billingSandbox'
> & {
    emailVerified: boolean;
};

export type ClientCounter = Omit<
    Counter,
    | 'createdAt'
    | 'updatedAt'
    | 'color'
    | 'count'
    | 'increment'
    | 'goal'
    | 'resetInterval'
    | 'resetZone'
    | 'resetWeekday'
    | 'resetMonthDay'
    | 'resetMinute'
    | 'periodStart'
> & {
    count: number;
    increment: number;
    color: HexColor | null;
    // Counters saved on a device before these settings existed have no values.
    goal?: number | null;
    resetInterval?: ResetIntervalType | null;
    resetZone?: string | null;
    resetWeekday?: number | null;
    resetMonthDay?: number | null;
    resetMinute?: number | null;
    // ISO time. The start of the period that count belongs to.
    periodStart?: string | null;
    // ISO times from the server. A counter that only this device has does not have them.
    createdAt?: string;
    updatedAt?: string;
    shares?: CounterShare[];
};

export type CounterMember = {
    id: string;
    username: string | null;
    isOwner: boolean;
    lastAction: { amount: number; at: string } | null;
};

// One count change in the history of a counter.
export type ClientCounterChange = {
    id: string;
    amount: number;
    // ISO time. The time of the tap on the device.
    at: string;
    // In a shared counter: the member who made the change. The id is null after the account was deleted.
    userId?: string | null;
    // The change set the count to zero: a member did it, or the reset rule of the counter.
    reset?: 'MANUAL' | 'SCHEDULED';
};
