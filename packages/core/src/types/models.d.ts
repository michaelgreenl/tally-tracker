import { User, Counter, CounterShare } from './generated';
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

export type ClientCounter = Omit<Counter, 'createdAt' | 'updatedAt' | 'color' | 'count' | 'increment' | 'goal'> & {
    count: number;
    increment: number;
    color: HexColor | null;
    // Counters saved on a device before this setting existed have no value.
    goal?: number | null;
    shares?: CounterShare[];
};

export type CounterMember = {
    id: string;
    username: string | null;
    isOwner: boolean;
    lastAction: { amount: number; at: string } | null;
};
