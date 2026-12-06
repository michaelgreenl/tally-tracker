import { HexColor } from './index';
import { ResetIntervalType, ShareStatusType } from './generated/index.ts';

export interface AccessTokenPayload {
    id: string;
    email: string;
    sessionVersion: number;
    sessionId: string;
}

// ***** Express *****
declare global {
    namespace Express {
        interface Request {
            user?: AccessTokenPayload & { emailVerifiedAt: Date | null };
        }
    }
}

// ***** User Requests *****
export interface AuthRequest {
    email: string;
    password: string;
    rememberMe?: boolean;
}

export interface GoogleLoginRequest {
    idToken: string;
    password?: string;
    rememberMe?: boolean;
}

export interface AppleLoginRequest {
    authorizationCode: string;
    nonce: string;
    rememberMe?: boolean;
}

export interface RefreshRequest {
    refreshToken?: string;
}

export interface LogoutRequest extends RefreshRequest {
    allDevices?: boolean;
}

export interface EmailAddressRequest {
    email: string;
}

export interface EmailOtpRequest extends EmailAddressRequest {
    code: string;
}

export interface PasswordResetRequest extends EmailOtpRequest {
    password: string;
}

// ***** Counter Requests *****
export interface CreateCounterRequest {
    id?: string;
    title: string;
    count?: number;
    color?: HexColor;
    metric?: string | null;
    increment?: number;
    goal?: number | null;
    resetInterval?: ResetIntervalType | null;
    resetZone?: string | null;
    resetWeekday?: number | null;
    resetMonthDay?: number | null;
    resetMinute?: number | null;
}

export interface UpdateCounterRequest {
    title?: string;
    color?: HexColor;
    metric?: string | null;
    increment?: number;
    goal?: number | null;
    // Send the interval and the zone together. The zone is an IANA name, for example America/Chicago.
    resetInterval?: ResetIntervalType | null;
    resetZone?: string | null;
    // ISO time at which the user changed the reset rule. A device can send the change much later.
    at?: string;
    // The day that starts a weekly period: 1 is Sunday and 7 is Saturday.
    resetWeekday?: number | null;
    // The day of the month that starts a monthly period, 1 to 31. A shorter month uses its last day.
    resetMonthDay?: number | null;
    // The time of day of the reset, in minutes after midnight.
    resetMinute?: number | null;
}

export interface IncrementCounterRequest {
    amount: number;
    // The time of the tap on the device. An offline tap keeps this time when it syncs later.
    at?: string;
}

// The changes that one save of a history day makes. The server makes all of them, or none.
export interface EditCounterChangesRequest {
    // The ids of the changes to delete.
    remove?: string[];
    // Changes that get a new time.
    move?: { ids: string[]; at: string }[];
    // New changes at a time in the past.
    add?: { amount: number; at: string }[];
}

export interface JoinCounterRequest {
    inviteCode: string;
}

export interface UpdateShareRequest {
    counterId: string;
    status?: ShareStatusType;
}
