import { User, Counter, CounterShare, ResetIntervalType } from './generated';
import { HexColor } from './index';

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
    // True when a signed-in device of this member has an app that does not show resets.
    needsUpdate: boolean;
    lastAction: { amount: number; at: string } | null;
};

// One count change in the history of a counter.
export type ClientCounterChange = {
    id: string;
    amount: number;
    // ISO time. The time of the tap on the device.
    at: string;
};
